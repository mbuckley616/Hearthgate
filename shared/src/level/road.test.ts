import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { portalsFor } from '../game/portal';
import { PROTOCOL_VERSION } from '../net/protocol';
import type { Loadout } from '../sim/coop';
import { emptyMods } from '../sim/gear';
import { buildWorld } from './arena';
import { ambushCount, generateFloor, type FloorSpec } from './generate';
import { buildFloorWorld, levelFromFloor, walkRoute } from './floor';

const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { god: tuning.debug.godMode, gate: tuning.dungeon.gatehouseBudget };
afterEach(() => {
  tuning.debug.godMode = kept.god;
  tuning.dungeon.gatehouseBudget = kept.gate;
});

// The road kit (towns 3): a stretch of road is a seeded chain from the town gate past its ambushes
// to a camp, or to the new town's gatehouse on the road's last stretch.
const road = (seed: number, floor = 1, floors = 2, pieces = 16): FloorSpec => ({ seed, pieces, floor, floors, road: true });

describe('the road kit', () => {
  it('builds the same two stretches from the same spec, as the server and a browser do', () => {
    for (const floor of [1, 2]) {
      const a = generateFloor(road(4242, floor));
      // The browser gets the spec as JSON and builds its own.
      const b = generateFloor(JSON.parse(JSON.stringify(road(4242, floor))) as FloorSpec);
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
      const la = levelFromFloor(a);
      const lb = levelFromFloor(b);
      expect(JSON.stringify(lb.dungeon)).toBe(JSON.stringify(la.dungeon));
    }
  });

  it('runs one chain from the gate through its ambushes to the camp, or to the gatehouse at the end', () => {
    for (let seed = 1; seed <= 120; seed++) {
      for (const pieces of [10, 16, 24]) {
        for (const [floor, floors] of [
          [1, 2],
          [2, 2],
        ]) {
          const def = generateFloor(road(seed, floor, floors, pieces));
          const kinds = def.pieces.map((p) => p.kind);
          expect(kinds[def.entrance]).toBe('roadGate');
          expect(kinds[def.exit]).toBe(floor === floors ? 'gatehouse' : 'rest');
          expect(def.pieces.length).toBe(Math.max(10, pieces));
          // A road, not a maze: each piece leads to the next and nowhere else, and the ground is flat.
          for (let i = 0; i + 1 < def.pieces.length; i++) expect(def.pieces[i].sockets.some((sk) => sk.link === i + 1)).toBe(true);
          expect(def.pieces.every((p) => p.level === 0 && p.sockets.filter((sk) => sk.link >= 0).length <= 2)).toBe(true);
          expect(kinds.every((k) => ['roadGate', 'road', 'roadBend', 'clearing', 'rest', 'gatehouse'].includes(k))).toBe(true);
          expect(kinds.filter((k) => k === 'clearing').length).toBe(ambushCount(def.pieces.length));
          // The ambushes and the gatehouse are fought; nothing else is.
          for (const p of def.pieces) expect(p.fight).toBe(p.kind === 'clearing' || p.kind === 'gatehouse');
          // Never straight out of the gate into a fight.
          expect(kinds[1]).not.toBe('clearing');
        }
      }
    }
  });

  it('is a walkable floor the fight code already plays: a route gate to end, doors shut on each ambush', () => {
    for (const seed of [7, 99, 2026]) {
      const level = levelFromFloor(generateFloor(road(seed, 2, 2)));
      const layout = level.dungeon!;
      const route = walkRoute(layout, layout.def.entrance, layout.def.exit);
      expect(route.length).toBeGreaterThan(2);
      const world = buildFloorWorld(level);
      const ambushes = layout.pieces.filter((p) => p.kind === 'clearing');
      for (const a of ambushes) {
        expect(a.spots.length).toBeGreaterThan(4);
        // Its two ways are what shut when its fight starts: the tree or the cart across the road.
        expect((world.roomColliders?.[a.id]?.length ?? 0) - world.colliders.length).toBeGreaterThanOrEqual(2);
      }
      // Outdoors: none of the dungeon's traps, tombs or set pieces.
      for (const k of ['lava', 'spikes', 'blades', 'crumble', 'sarcophagi', 'daises', 'secrets', 'treasure'] as const) expect(layout[k]).toEqual([]);
      expect(layout.chasm ?? null).toBeNull();
      expect(layout.heights ?? null).toBeNull();
      // The start stands on the road at the gate.
      expect(layout.pieces[layout.def.entrance].spots.length).toBeGreaterThan(0);
    }
  });

  it('a bot party runs both stretches to the end: every ambush cleared, the camp, then the gatehouse ends the run', () => {
    tuning.debug.godMode = true;
    for (const seed of [11, 1077, 31337]) {
      for (const floor of [1, 2]) {
        const level = levelFromFloor(generateFloor(road(seed, floor, 2)));
        const layout = level.dungeon!;
        const world = buildWorld(level);
        const host = new HostSession(world, () => {}, true, () => {});
        host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
        const me = host.sim.players[0];
        for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
        // Along the road in order, the party set down in each fight as the chain reaches it.
        const fights = layout.pieces.filter((p) => p.fight).sort((a, b) => a.id - b.id);
        expect(fights.length).toBe(ambushCount(layout.pieces.length) + (floor === 2 ? 1 : 0));
        for (const room of fights) {
          const at = room.spots[0];
          for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: room.y });
          let most = 0;
          for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) {
            host.tick();
            // The hero walks toward the fight as a player would (Session 460): left standing in a
            // corner, the bow and the staff stay at their leader's side out of reach of a far band.
            if (i % 180 === 0) {
              const live = host.sim.enemies.filter((e) => e.ai !== 'dead');
              const near = live.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
              if (near && Math.hypot(near.x - me.x, near.z - me.z) > 10) Object.assign(me, { x: me.x + (near.x - me.x) * 0.6, z: me.z + (near.z - me.z) * 0.6 });
            }
            most = Math.max(most, host.sim.enemies.filter((e) => e.ai !== 'dead').length);
          }
          // A real fight, not an empty room; the gatehouse's band outnumbers an ambush's first group.
          expect(most, `seed ${seed} room ${room.id}`).toBeGreaterThan(room.kind === 'gatehouse' ? 3 : 0);
          expect(host.sim.floor!.cleared, `seed ${seed} stretch ${floor} room ${room.id} (${room.kind})`).toContain(room.id);
        }
        if (floor === 1) {
          // The camp: its two rings, on and home.
          expect(host.sim.run.phase).toBe('ante');
          const camp = layout.pieces[layout.def.exit];
          for (const p of host.sim.players) Object.assign(p, { x: camp.spots[0].x, z: camp.spots[0].z, y: camp.y });
          for (let i = 0; i < 30; i++) host.tick();
          expect(portalsFor(world, host.sim).map((r) => r.to)).toEqual(['deeper', 'village']);
        } else {
          // The gatehouse's band was the tougher one, and its fall ends the run; the ring home opens after its count.
          expect(host.sim.run.phase).toBe('won');
          for (let i = 0; i < 60 * (tuning.loop.homeRingDelayS + 1); i++) host.tick();
          expect(portalsFor(world, host.sim).map((r) => r.to)).toEqual(['village']);
        }
      }
    }
  });

  it("the gatehouse's band grows with dungeon.gatehouseBudget", () => {
    const firstGroup = (mult: number): number => {
      tuning.dungeon.gatehouseBudget = mult;
      const level = levelFromFloor(generateFloor(road(1077, 2, 2)));
      const layout = level.dungeon!;
      const host = new HostSession(buildWorld(level), () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const gate = layout.pieces[layout.def.exit];
      Object.assign(host.sim.players[0], { x: gate.spots[0].x, z: gate.spots[0].z, y: gate.y });
      for (let i = 0; i < 600 && host.sim.run.phase !== 'wave'; i++) host.tick();
      expect(host.sim.run.phase).toBe('wave');
      return host.sim.enemies.length;
    };
    const plain = firstGroup(1);
    expect(firstGroup(3)).toBeGreaterThan(plain);
  });
});
