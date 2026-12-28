import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld, type LevelDef } from '../level/arena';
import { floorLevel } from '../level/floor';
import { SIDE_DIR } from '../level/kit';
import { floorSpecFor, readRunPlan } from '../game/runPlan';
import { jumpById, jumpFloorOptions } from '../game/jumps';
import { lavaAt, lavaWaypoint } from '../level/lava';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from './gear';
import type { SimEvent } from './types';

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = tuning.debug.enemiesEnabled;
afterEach(() => {
  tuning.debug.enemiesEnabled = kept;
});

/** A jump's floor spec, as FloorRules makes it. */
function jumpSpec(id: string) {
  const j = jumpById(id)!;
  const plan = readRunPlan(jumpFloorOptions(j));
  if (j.run.type) plan.type = j.run.type;
  return { ...floorSpecFor(plan, j.floor), ...(j.start ? { start: j.start } : {}) };
}

/** Floors of a run of three with D6's strips, seeds from 1. */
function stripFloors(n: number): LevelDef[] {
  const out: LevelDef[] = [];
  for (let seed = 1; out.length < n && seed < 200; seed++) {
    try {
      const lv = floorLevel({ seed, pieces: 18, floor: 2, floors: 3 });
      if (lv.dungeon!.lava.length >= 2) out.push(lv);
    } catch {
      // A seed with no floor of that size.
    }
  }
  return out;
}

/** The party in the lava room: the hero at (x1, z1), standing still, the henchman at (x0, z0). */
function inRoom(level: LevelDef, from: { x: number; z: number }, to: { x: number; z: number }) {
  tuning.debug.enemiesEnabled = false;
  const world = buildWorld(level);
  const host = new HostSession(world, () => {}, true);
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const me = host.sim.players[0];
  const h = host.addHenchman(me)!;
  const y = level.dungeon!.lava[0].y;
  Object.assign(me, { x: to.x, z: to.z, y, grounded: true });
  Object.assign(h, { x: from.x, z: from.z, y, grounded: true });
  return { host, me, h, lava: level.dungeon!.lava };
}

describe('henchmen and lava (Michael, 7 Dec: "They should actively avoid it")', () => {
  it('follows its hero across a strip room by the walkways, never setting foot in lava', () => {
    const floors = stripFloors(6);
    expect(floors.length).toBeGreaterThanOrEqual(4);
    for (const level of floors) {
      const lava = level.dungeon!.lava;
      const room = level.dungeon!.pieces[lava[0].piece].inner;
      // The strips stack along the room's longer run: the hero past the last, the henchman before the first.
      const alongZ = room.maxZ - room.minZ >= room.maxX - room.minX;
      const midA = alongZ ? (room.minX + room.maxX) / 2 : (room.minZ + room.maxZ) / 2;
      const at = (run: number) => (alongZ ? { x: midA, z: run } : { x: run, z: midA });
      const lo = alongZ ? room.minZ : room.minX;
      const hi = alongZ ? room.maxZ : room.maxX;
      const { host, me, h } = inRoom(level, at(lo + 1.2), at(hi - 1.2));
      const events: SimEvent[] = [];
      let stepped = 0;
      for (let i = 0; i < 60 * 30; i++) {
        events.push(...host.tick());
        if (lavaAt(lava, h.x, h.y, h.z) && h.grounded) stepped++;
      }
      const seed = level.dungeon!.def.spec.seed;
      expect(stepped, `seed ${seed}`).toBe(0);
      expect(events.some((e) => e.kind === 'heroHurt' && e.playerId === h.id), `seed ${seed}`).toBe(false);
      expect(Math.hypot(h.x - me.x, h.z - me.z), `seed ${seed}: reached its hero`).toBeLessThan(tuning.hirelings.followDistance + 2.5);
    }
  });

  it('walks out of lava it was knocked into, and burns while it is there', () => {
    const level = stripFloors(1)[0];
    const s = level.dungeon!.lava[0];
    const mid = { x: (s.minX + s.maxX) / 2, z: (s.minZ + s.maxZ) / 2 };
    const room = level.dungeon!.pieces[s.piece].inner;
    const { host, h } = inRoom(level, mid, { x: (room.minX + room.maxX) / 2, z: (room.minZ + room.maxZ) / 2 });
    const events: SimEvent[] = [];
    for (let i = 0; i < 60; i++) events.push(...host.tick());
    expect(events.some((e) => e.kind === 'heroHurt' && e.playerId === h.id)).toBe(true);
    expect(lavaAt(level.dungeon!.lava, h.x, h.y, h.z)).toBeNull();
  });

  it('walks out of a strip along a wall the room’s way, not toward the stone past the wall (the ember-lake demo, 19 Dec)', () => {
    const level = floorLevel(jumpSpec('ember-lake'));
    const lake = level.dungeon!.emberLake!;
    const room = level.dungeon!.pieces[lake.piece].inner;
    // Where the bow's backflip put it: in the strip along the north wall, the wall nearer than the room's stone.
    const at = { x: 5.2, z: room.maxZ - 0.4 };
    expect(lavaAt(lake.lava, at.x, lake.lava[0].y, at.z)).not.toBeNull();
    const middle = { x: (room.minX + room.maxX) / 2, z: (room.minZ + room.maxZ) / 2 };
    const { host, h } = inRoom(level, at, middle);
    let inLava = 0;
    for (let i = 0; i < 60 * 3; i++) {
      host.tick();
      if (lavaAt(lake.lava, h.x, h.y, h.z) && h.grounded) inLava++;
    }
    // Out in about a second (it was four, sliding along the wall, and the burn took it down).
    expect(inLava).toBeLessThan(75);
    expect(lavaAt(lake.lava, h.x, h.y, h.z)).toBeNull();
    expect(h.mode).not.toBe('down');
  });

  it('keeps to the ember lake’s causeway, following its hero from a doorway to the middle and back', () => {
    const level = floorLevel(jumpSpec('ember-lake'));
    const lake = level.dungeon!.emberLake!;
    const room = level.dungeon!.pieces[lake.piece];
    const middle = { x: (room.inner.minX + room.inner.maxX) / 2, z: (room.inner.minZ + room.inner.maxZ) / 2 };
    expect(lavaAt(lake.lava, middle.x, room.y, middle.z)).toBeNull();
    for (const d of room.doors.filter((dr) => dr.open)) {
      // A step inside the doorway.
      const o = SIDE_DIR[d.side];
      const door = { x: d.x - o.x * 1.2, z: d.z - o.z * 1.2 };
      for (const [from, to] of [
        [door, middle],
        [middle, door],
      ]) {
        const { host, me, h } = inRoom(level, from, to);
        const events: SimEvent[] = [];
        let stepped = 0;
        for (let i = 0; i < 60 * 20; i++) {
          events.push(...host.tick());
          if (lavaAt(lake.lava, h.x, h.y, h.z) && h.grounded) stepped++;
        }
        expect(stepped).toBe(0);
        expect(events.some((e) => e.kind === 'heroHurt' && e.playerId === h.id)).toBe(false);
        expect(Math.hypot(h.x - me.x, h.z - me.z)).toBeLessThan(tuning.hirelings.followDistance + 2.5);
      }
    }
  });

  it('holds at the lake’s edge when its hero hops to an island it cannot reach on foot', () => {
    const level = floorLevel(jumpSpec('ember-lake'));
    const lake = level.dungeon!.emberLake!;
    const room = level.dungeon!.pieces[lake.piece];
    const middle = { x: (room.inner.minX + room.inner.maxX) / 2, z: (room.inner.minZ + room.inner.maxZ) / 2 };
    expect(lake.islands.length).toBeGreaterThan(0);
    for (const isle of lake.islands) {
      const on = { x: (isle.minX + isle.maxX) / 2, z: (isle.minZ + isle.maxZ) / 2 };
      const { host, h } = inRoom(level, middle, on);
      const events: SimEvent[] = [];
      for (let i = 0; i < 60 * 10; i++) events.push(...host.tick());
      expect(events.some((e) => e.kind === 'heroHurt' && e.playerId === h.id)).toBe(false);
    }
  });

  it('gives no waypoint when the way is clear, and a corner off the lava when it is not', () => {
    const strip = { minX: 0, maxX: 10, minZ: 4, maxZ: 5.6 };
    const inner = { minX: -1, maxX: 14, minZ: 0, maxZ: 10 };
    expect(lavaWaypoint([strip], inner, { x: 2, z: 1 }, { x: 8, z: 2 }, 0.4)).toBeNull();
    const by = lavaWaypoint([strip], inner, { x: 2, z: 1 }, { x: 2, z: 9 }, 0.4)!;
    // The strip touches the west wall's side (-1 is too close): round its east end.
    expect(by.x).toBeGreaterThan(strip.maxX);
  });
});
