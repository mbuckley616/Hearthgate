import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { JUMPS } from '../game/jumps';
import { floorSpecFor, readRunPlan } from '../game/runPlan';
import { PROTOCOL_VERSION } from '../net/protocol';
import { addPlayer, type Loadout } from '../sim/coop';
import { createEnemy, stepEnemies } from '../sim/enemies';
import { emptyMods } from '../sim/gear';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from '../sim/types';
import { createSimState, stepSim, worldNow } from '../sim/world';
import { buildWorld, groundHeight, type World } from './arena';
import { floorLevel, openMiddle, type PieceInfo } from './floor';
import type { FloorSpec } from './generate';
import { GREAT_STAIR_W, heightWaypoint, ledgeAreas, ledgeAt, nearHeights, type HeightRoom } from './heights';
import { rectDistance } from './setPieces';

// The split hall (dungeon scale 6; Michael, 7 Dec, A): a room's back half raised a storey by one great
// stair in its middle, cut into the half so the room's middle stays on the floor. Behind
// `FloorSpec.heights: 'split'` (the jump `split-hall`) until it takes a share of floors.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { god: tuning.debug.godMode, passive: tuning.debug.passiveEnemies };
afterEach(() => {
  tuning.debug.godMode = kept.god;
  tuning.debug.passiveEnemies = kept.passive;
});

const specFor = (seed: number, split = true): FloorSpec => ({
  ...floorSpecFor(readRunPlan({ seed, floors: 3, size: 'medium', difficulty: 1, type: 'hauntedCrypt' }), 1),
  ...(split ? { heights: 'split' as const, start: 'heights' as const } : {}),
});

/** Halls of 23 m, 29 by 35 and 35 by 29, raised on each of the four sides between them. */
const SEEDS = [1001, 1002, 1014, 1051, 1062, 1034];

function hallOf(seed: number): { level: ReturnType<typeof floorLevel>; world: World; h: HeightRoom; room: PieceInfo } {
  const level = floorLevel(specFor(seed));
  const h = level.dungeon!.heights!;
  return { level, world: buildWorld(level), h, room: level.dungeon!.pieces[h.piece] };
}

const toward = (from: { x: number; z: number }, to: { x: number; z: number }): PlayerCommand => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  return { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len };
};

function heroAt(state: SimState, world: World, x: number, z: number): PlayerState {
  const hero = addPlayer(state, world, 'p1', loadout, false);
  Object.assign(hero, { x, z, y: groundHeight(world, x, z), mode: 'move', invulnTime: 0, invulnerable: false });
  return hero;
}

/** The far corner of each wing from the stair, a metre and a half in. */
function wingCorners(h: HeightRoom): { x: number; z: number }[] {
  const st = h.stairs[0];
  return h.ledges.slice(0, 2).map((l) => {
    const xs = [l.minX + 1.5, l.maxX - 1.5];
    const zs = [l.minZ + 1.5, l.maxZ - 1.5];
    let best = { x: xs[0], z: zs[0] };
    for (const x of xs) for (const z of zs) if (Math.hypot(x - st.head.x, z - st.head.z) > Math.hypot(best.x - st.head.x, best.z - st.head.z)) best = { x, z };
    return best;
  });
}

describe('the split hall (dungeon scale 6)', () => {
  it('raises a hall\'s back half in two wings and a strip behind one great stair, its middle left on the floor', () => {
    const sides = new Set<string>();
    for (const seed of SEEDS) {
      const { level, h, room } = hallOf(seed);
      expect(room.fight).toBe(true);
      expect(h.ledges.length).toBe(3);
      expect(h.stairs.length).toBe(1);
      expect(h.pits.length).toBe(0);
      const st = h.stairs[0];
      sides.add(st.up);
      const ns = st.up === 'n' || st.up === 's';
      expect(ns ? st.maxX - st.minX : st.maxZ - st.minZ).toBe(GREAT_STAIR_W);
      expect(st.highY - st.lowY).toBeCloseTo(2.4);
      // One top: every ledge at one height and one area, so a body walks wing to wing over the strip.
      for (const l of h.ledges) expect(l.y).toBe(st.highY);
      expect(new Set(ledgeAreas(h)).size).toBe(1);
      // The middle on the floor, 3 m clear, and nothing standing in the half.
      const m = openMiddle(room);
      expect(ledgeAt(h, m.x, m.z)).toBe(-1);
      expect(nearHeights(h, m.x, m.z, 2.9)).toBe(false);
      for (const p of room.pillars) for (const r of [...h.ledges, ...h.stairs]) expect(rectDistance(r, p.x, p.z)).toBeGreaterThan(p.radius);
      for (const sp of room.spots) expect(nearHeights(h, sp.x, sp.z, 0.9)).toBe(false);
      // Same spec, same hall; without the spec, the seed's own floor around it.
      expect(floorLevel(specFor(seed)).dungeon!.heights).toEqual(h);
      const plain = floorLevel(specFor(seed, false));
      expect(plain.dungeon!.def.pieces).toEqual(level.dungeon!.def.pieces);
    }
    expect(sides.size).toBe(4);
  });

  it('routes a body wing to wing over the top, and between a wing and the floor by the great stair', () => {
    for (const seed of SEEDS) {
      const { h, room } = hallOf(seed);
      const st = h.stairs[0];
      const [a, b] = wingCorners(h);
      const m = openMiddle(room);
      expect(heightWaypoint(h, a, b)).toBeNull();
      expect(heightWaypoint(h, a, m)).toEqual(st.head);
      expect(heightWaypoint(h, m, b)).toEqual(st.foot);
      expect(heightWaypoint(h, st.foot, b)).toEqual(st.head);
    }
  });

  it('lets a hero walk up the stair and from wing to wing along the top without a fall or a jump', () => {
    tuning.debug.passiveEnemies = true;
    for (const seed of SEEDS) {
      const { level, world, h, room } = hallOf(seed);
      const st = h.stairs[0];
      const [a, b] = wingCorners(h);
      const s = createSimState(level, [], world);
      const m = openMiddle(room);
      const hero = heroAt(s, world, m.x, m.z);
      const path = [st.foot, st.head, a, st.head, b];
      for (let t = 0; t < 60 * 30 && path.length; t++) {
        if (Math.hypot(path[0].x - hero.x, path[0].z - hero.z) < 0.5) {
          path.shift();
          continue;
        }
        stepSim(s, { p1: toward(hero, path[0]) }, DT, world);
        expect(s.events.some((e) => e.kind === 'fell'), `seed ${seed}`).toBe(false);
      }
      expect(path.length, `seed ${seed}: stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`).toBe(0);
      expect(hero.y).toBeCloseTo(st.highY);
    }
  });

  it('an enemy climbs the great stair to a hero at a wing\'s far corner, and comes down to one below', () => {
    tuning.debug.passiveEnemies = false;
    for (const seed of SEEDS) {
      const { level, world, h, room } = hallOf(seed);
      for (const top of wingCorners(h)) {
        const s = createSimState(level, [], world);
        const hero = heroAt(s, world, top.x, top.z);
        expect(hero.y).toBeCloseTo(h.ledges[0].y);
        const below = room.spots.reduce((p, q) => (Math.hypot(q.x - top.x, q.z - top.z) < Math.hypot(p.x - top.x, p.z - top.z) ? q : p));
        const e = createEnemy(s, world, 'grunt', below.x, below.z, 0);
        Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
        const hp = hero.hp;
        for (let t = 0; t < 60 * 25 && hero.hp === hp; t++) stepEnemies(s, DT, worldNow(world, s));
        expect(hero.hp, `seed ${seed}: grunt at (${e.x.toFixed(1)}, ${e.y.toFixed(1)}, ${e.z.toFixed(1)})`).toBeLessThan(hp);

        const s2 = createSimState(level, [], world);
        const hero2 = heroAt(s2, world, below.x, below.z);
        const e2 = createEnemy(s2, world, 'grunt', top.x, top.z, 0);
        Object.assign(e2, { ai: 'chase', aiTime: 0, cooldown: 0 });
        const hp2 = hero2.hp;
        for (let t = 0; t < 60 * 25 && hero2.hp === hp2; t++) stepEnemies(s2, DT, worldNow(world, s2));
        expect(hero2.hp, `seed ${seed}: grunt at (${e2.x.toFixed(1)}, ${e2.y.toFixed(1)}, ${e2.z.toFixed(1)})`).toBeLessThan(hp2);
      }
    }
  });

  it('is cleared by a bot party from either end of the room: a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    for (const seed of SEEDS) {
      for (const end of [0, 1]) {
        const { world, room } = hallOf(seed);
        const host = new HostSession(world, () => {}, true, () => {});
        host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
        const me = host.sim.players[0];
        for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
        const at = end ? room.spots[room.spots.length - 1] : room.spots[0];
        for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: groundHeight(world, at.x, at.z) });
        for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
        expect(host.sim.floor!.cleared, `seed ${seed}, spot ${end ? 'last' : 'first'}: room ${room.id}`).toContain(room.id);
      }
    }
  });

  it('takes its share of the typed floors that want a room with height, the gallery the rest, and is cleared there by a bot party', () => {
    tuning.debug.godMode = true;
    const typed = (seed: number): FloorSpec => ({ seed, pieces: 24, floor: 1, floors: 3, type: 'hauntedCrypt' });
    const splits: { seed: number; level: ReturnType<typeof floorLevel>; room: PieceInfo }[] = [];
    let galleries = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const level = floorLevel(typed(seed));
      const h = level.dungeon!.heights;
      if (!h) continue;
      if (h.ledges.length === 3) splits.push({ seed, level, room: level.dungeon!.pieces[h.piece] });
      else galleries++;
      // Never both, and with the share at nothing the seed builds the gallery hall or nothing.
      const kept = tuning.dungeon.splitShare;
      tuning.dungeon.splitShare = 0;
      expect(floorLevel(typed(seed)).dungeon!.heights?.ledges.length ?? 1).toBe(1);
      tuning.dungeon.splitShare = kept;
    }
    expect(splits.length).toBeGreaterThanOrEqual(8);
    expect(galleries).toBeGreaterThanOrEqual(8);
    for (const { seed, level, room } of splits.slice(0, 4)) {
      const world = buildWorld(level);
      const host = new HostSession(world, () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const me = host.sim.players[0];
      for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
      const at = room.spots[0];
      for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: groundHeight(world, at.x, at.z) });
      for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
      expect(host.sim.floor!.cleared, `seed ${seed}: room ${room.id}`).toContain(room.id);
    }
  });

  it('has a jump that opens in it', () => {
    const j = JUMPS.find((x) => x.id === 'split-hall')!;
    expect(j.heights).toBe('split');
    expect(j.start).toBe('heights');
  });
});
