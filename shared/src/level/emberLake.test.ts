import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import type { Loadout } from '../sim/coop';
import { emptyMods } from '../sim/gear';
import { stepLava } from '../sim/lava';
import { createPlayer, stepPlayer } from '../sim/player';
import { emptyTalents } from '../sim/talents';
import { idleCommand, type SimState } from '../sim/types';
import { createSimState } from '../sim/world';
import { buildWorld, groundHeight } from './arena';
import type { DungeonType } from './dungeonTypes';
import { EMBER_HOP, type EmberLake } from './emberLake';
import { EMBER_LAKE_TITLE, floorLevel, openMiddle, type PieceInfo, type Rect } from './floor';
import type { FloorSpec } from './generate';
import { lavaAt } from './lava';

// Dungeon scale 4's ember lake (`docs/dungeon-scale.md`, Michael, 4 Dec, A): the Forge-Depths' fight
// room of lava, a causeway from every doorway to its middle, islands a running hop off it.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = { lake: tuning.dungeon.emberLake, god: tuning.debug.godMode };
afterEach(() => {
  tuning.dungeon.emberLake = kept.lake;
  tuning.debug.godMode = kept.god;
});

const spec = (seed: number, type?: DungeonType): FloorSpec => ({ seed, pieces: 24, floor: 1, floors: 3, ...(type ? { type } : {}) });

function lakes(seeds: number) {
  const out: { seed: number; level: ReturnType<typeof floorLevel>; lake: EmberLake; room: PieceInfo }[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const level = floorLevel(spec(seed, 'forgeDepths'));
    const lake = level.dungeon!.emberLake;
    if (lake) out.push({ seed, level, lake, room: level.dungeon!.pieces[lake.piece] });
  }
  return out;
}
const INWARD = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: -1, z: 0 }, w: { x: 1, z: 0 } };
const inside = (d: PieceInfo['doors'][number], by: number) => ({ x: d.x + INWARD[d.side].x * by, z: d.z + INWARD[d.side].z * by });
const nearLava = (lake: EmberLake, x: number, z: number, margin: number) => lake.lava.some((r) => x > r.minX - margin && x < r.maxX + margin && z > r.minZ - margin && z < r.maxZ + margin);
const area = (r: Rect) => (r.maxX - r.minX) * (r.maxZ - r.minZ);

describe('the ember lake (dungeon scale 4)', () => {
  it('fills one Forge fight room on a good share of floors, never another type or with the switch off', () => {
    const found = lakes(60);
    expect(found.length).toBeGreaterThan(30);
    for (const { level, lake, room } of found) {
      expect(room.fight).toBe(true);
      expect(room.kind).not.toBe('boss');
      expect(room.title).toBe(EMBER_LAKE_TITLE);
      // The lake is the floor's lava, all of it in this room, and most of the room's floor.
      expect(level.dungeon!.lava).toBe(lake.lava);
      for (const r of lake.lava) expect(r.piece).toBe(room.id);
      expect(lake.lava.reduce((s, r) => s + area(r), 0)).toBeGreaterThan(0.35 * area(room.inner) - 1e-6);
      expect(lake.islands.length).toBeGreaterThanOrEqual(1);
      expect(lake.islands.length).toBeLessThanOrEqual(4);
    }
    const { seed, lake } = found[0];
    expect(floorLevel(spec(seed, 'forgeDepths')).dungeon!.emberLake).toEqual(lake);
    for (let s = 1; s <= 30; s++) {
      for (const type of ['hauntedCrypt', 'goblinWarrens', undefined] as const) expect(floorLevel(spec(s, type)).dungeon!.emberLake ?? null).toBeNull();
    }
    tuning.dungeon.emberLake = false;
    const off = floorLevel(spec(seed, 'forgeDepths')).dungeon!;
    expect(off.emberLake).toBeNull();
    // Without it the floor has D6's strips, if its seed gives any, and never a lake's worth.
    expect(off.lava.length).toBeLessThan(10);
  });

  it('keeps every doorway, the way to the middle, the islands, spots and props out of the lava', () => {
    for (const { level, lake, room } of lakes(60)) {
      const m = openMiddle(room);
      for (const d of room.doors.filter((dd) => dd.open)) {
        for (let k = 0; k <= 100; k++) expect(nearLava(lake, d.x + ((m.x - d.x) * k) / 100, d.z + ((m.z - d.z) * k) / 100, 1)).toBe(false);
      }
      for (const isl of lake.islands) expect(nearLava(lake, (isl.minX + isl.maxX) / 2, (isl.minZ + isl.maxZ) / 2, 1)).toBe(false);
      for (const s of room.spots) expect(nearLava(lake, s.x, s.z, 0.9)).toBe(false);
      for (const p of level.dungeon!.props.filter((pp) => pp.piece === room.id)) expect(lavaAt(lake.lava, p.x, room.y, p.z)).toBeNull();
      for (const pl of room.pillars) expect(lavaAt(lake.lava, pl.x, room.y, pl.z)).toBeNull();
    }
  });

  it('puts every island within a running hop of stone, across lava', () => {
    for (const { lake, room } of lakes(60)) {
      for (const isl of lake.islands) {
        // The nearest stone that is not the island: lava between, and no wider than a running hop.
        let best = Infinity;
        for (let x = room.inner.minX + 0.125; x < room.inner.maxX; x += 0.25) {
          for (let z = room.inner.minZ + 0.125; z < room.inner.maxZ; z += 0.25) {
            const d = Math.hypot(Math.max(isl.minX - x, 0, x - isl.maxX), Math.max(isl.minZ - z, 0, z - isl.maxZ));
            if (d > 0.01 && !lavaAt(lake.lava, x, room.y, z)) best = Math.min(best, d);
          }
        }
        expect(best).toBeGreaterThan(0.75);
        expect(best).toBeLessThanOrEqual(EMBER_HOP + 0.3);
      }
    }
  });

  it('burns a hero who steps off the causeway, and a hero walking door to door through the middle never burns', () => {
    for (const { level, lake, room } of lakes(60).slice(0, 10)) {
      const world = buildWorld(level);
      const state: SimState = createSimState(level, [], world);
      const hero = createPlayer('p1', 0, 0, 0);
      hero.maxHp = hero.hp = 100;
      state.players.push(hero);
      const doors = room.doors.filter((d) => d.open);
      for (const a of doors) {
        const start = inside(a, 1.2);
        Object.assign(hero, { x: start.x, z: start.z, y: groundHeight(world, start.x, start.z) });
        for (const pt of [openMiddle(room), ...doors.filter((b) => b !== a).map((b) => inside(b, 1.2))].slice(0, 2)) {
          let t = 0;
          while (Math.hypot(pt.x - hero.x, pt.z - hero.z) > 0.5) {
            const dx = pt.x - hero.x;
            const dz = pt.z - hero.z;
            const len = Math.hypot(dx, dz);
            stepPlayer(hero, { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len }, DT, world, state);
            stepLava(state, world, DT);
            if (++t > 60 * 15) throw new Error(`stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`);
          }
        }
      }
      expect(hero.hp).toBe(100);
      // In the widest stretch of the lake, it burns.
      const r = lake.lava.reduce((a, b) => (area(b) > area(a) ? b : a));
      Object.assign(hero, { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, y: room.y, grounded: true });
      for (let t = 0; t < 60; t++) stepLava(state, world, DT);
      expect(hero.hp).toBeLessThan(100);
    }
  });

  it('is cleared by a bot party coming in by a doorway: a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    let cleared = 0;
    for (const { level, room } of lakes(60).slice(0, 4)) {
      const host = new HostSession(buildWorld(level), () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const me = host.sim.players[0];
      for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
      const at = inside(room.doors.find((d) => d.open)!, 2.5);
      for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: room.y });
      for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
      if (host.sim.floor!.cleared.includes(room.id)) cleared++;
      expect(host.sim.floor!.cleared, `room ${room.id}`).toContain(room.id);
    }
    expect(cleared).toBe(4);
  });
});
