import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import { addPlayer, type Loadout } from '../sim/coop';
import { createEnemy, stepEnemies } from '../sim/enemies';
import { emptyMods } from '../sim/gear';
import { createPlayer, stepPlayer } from '../sim/player';
import { idleCommand, type SimState } from '../sim/types';
import { createSimState, stepSim } from '../sim/world';
import { buildWorld, groundHeight } from './arena';
import { CHASM_WIDTH, nearChasm, type ChasmHall } from './chasm';
import type { DungeonType } from './dungeonTypes';
import { floorLevel, openMiddle, type PieceInfo } from './floor';
import type { FloorSpec } from './generate';
import { sphereCast } from './geometry';

// Dungeon scale 4's chasm hall (`docs/dungeon-scale.md`, Michael, 4 Dec, A): a Warrens fight room
// split by a drop, crossed by one or two 4 m bridges, the bridges named points enemies and henchmen take.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { hall: tuning.dungeon.chasmHall, god: tuning.debug.godMode, passive: tuning.debug.passiveEnemies };
afterEach(() => {
  tuning.dungeon.chasmHall = kept.hall;
  tuning.debug.godMode = kept.god;
  tuning.debug.passiveEnemies = kept.passive;
});

const spec = (seed: number, type?: DungeonType): FloorSpec => ({ seed, pieces: 24, floor: 1, floors: 3, ...(type ? { type } : {}) });

function halls(seeds: number) {
  const out: { seed: number; level: ReturnType<typeof floorLevel>; c: ChasmHall; room: PieceInfo }[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const level = floorLevel(spec(seed, 'goblinWarrens'));
    const c = level.dungeon!.chasm;
    if (c) out.push({ seed, level, c, room: level.dungeon!.pieces[c.piece] });
  }
  return out;
}
const across = (c: ChasmHall, p: { x: number; z: number }) => (c.alongX ? p.z : p.x);
const side = (c: ChasmHall, p: { x: number; z: number }) => Math.sign(across(c, p) - (c.lo + c.hi) / 2);
/** A point a little inside a doorway. */
const INWARD = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: -1, z: 0 }, w: { x: 1, z: 0 } };
const inside = (d: PieceInfo['doors'][number], by: number) => ({ x: d.x + INWARD[d.side].x * by, z: d.z + INWARD[d.side].z * by });

describe('the chasm hall (dungeon scale 4)', () => {
  it('splits one Warrens fight room on a good share of floors, never the Crypt, a typeless floor or with the switch off', () => {
    const found = halls(60);
    expect(found.length).toBeGreaterThan(12);
    for (const { c, room } of found) {
      expect(room.fight).toBe(true);
      expect(room.kind).not.toBe('boss');
      expect(c.hi - c.lo).toBe(CHASM_WIDTH);
      expect(c.bridges.length).toBeGreaterThanOrEqual(1);
      expect(c.bridges.length).toBeLessThanOrEqual(2);
      for (const b of c.bridges) expect(b.to - b.from).toBeCloseTo(4);
      // A split: floor to stand on either side.
      expect(room.spots.some((s) => side(c, s) < 0) && room.spots.some((s) => side(c, s) > 0)).toBe(true);
    }
    expect(found.some((f) => f.c.bridges.length === 2)).toBe(true);
    const { seed, c } = found[0];
    expect(floorLevel(spec(seed, 'goblinWarrens')).dungeon!.chasm).toEqual(c);
    for (let s = 1; s <= 30; s++) {
      expect(floorLevel(spec(s, 'hauntedCrypt')).dungeon!.chasm).toBeNull();
      expect(floorLevel(spec(s)).dungeon!.chasm).toBeNull();
    }
    tuning.dungeon.chasmHall = false;
    expect(floorLevel(spec(seed, 'goblinWarrens')).dungeon!.chasm).toBeNull();
  });

  it('keeps every way in to the middle on a bridge, and no spot or prop over the drop', () => {
    for (const { level, c, room } of halls(60)) {
      const m = openMiddle(room);
      for (const d of room.doors.filter((dd) => dd.open)) {
        for (let k = 0; k <= 100; k++) expect(nearChasm(c, d.x + ((m.x - d.x) * k) / 100, d.z + ((m.z - d.z) * k) / 100, 0.5)).toBe(false);
      }
      for (const s of room.spots) expect(nearChasm(c, s.x, s.z, 0.9)).toBe(false);
      for (const p of level.dungeon!.props.filter((pp) => pp.piece === room.id)) expect(nearChasm(c, p.x, p.z, 0.7)).toBe(false);
      level.dungeon!.props.forEach((p, i) => expect(p.id).toBe(i));
    }
  });

  it('is a real drop (dungeon scale 6): a hero who walks in falls and is put back on the near side a quarter lighter, and a shot flies over', () => {
    let tried = 0;
    for (const { level, c, room } of halls(60).slice(0, 8)) {
      const world = buildWorld(level);
      expect(world.colliders.some((k) => k.id.startsWith('chasm-'))).toBe(false);
      const state: SimState = createSimState(level, [], world);
      // From open floor on the near side, square on to the drop's widest stretch.
      const wide = (r: (typeof c.drops)[number]) => (c.alongX ? r.maxX - r.minX : r.maxZ - r.minZ);
      const drop = c.drops.reduce((a, b) => (wide(b) > wide(a) ? b : a));
      const runOf = (p: { x: number; z: number }) => (c.alongX ? p.x : p.z);
      const r0 = c.alongX ? drop.minX : drop.minZ;
      const r1 = c.alongX ? drop.maxX : drop.maxZ;
      const start = room.spots.find((p) => side(c, p) < 0 && runOf(p) > r0 + 1 && runOf(p) < r1 - 1);
      if (!start) continue;
      const from = c.alongX ? { x: start.x, z: c.lo - 1.5 } : { x: c.lo - 1.5, z: start.z };
      const mid = c.alongX ? { x: start.x, z: (c.lo + c.hi) / 2 } : { x: (c.lo + c.hi) / 2, z: start.z };
      expect(groundHeight(world, mid.x, mid.z)).toBeLessThan(room.y - tuning.height.fallDepth);
      const hero = addPlayer(state, world, 'p1', loadout, false);
      Object.assign(hero, { x: from.x, z: from.z, y: room.y, mode: 'move', invulnTime: 0, invulnerable: false });
      const hp = hero.hp;
      const dir = c.alongX ? { x: 0, z: 1 } : { x: 1, z: 0 };
      let fell = false;
      for (let t = 0; t < 180 && !fell; t++) {
        stepSim(state, { p1: { ...idleCommand(), moveX: dir.x, moveZ: dir.z, aimX: dir.x, aimZ: dir.z } }, DT, world);
        fell = state.events.some((e) => e.kind === 'fell');
      }
      expect(fell).toBe(true);
      expect(nearChasm(c, hero.x, hero.z, 0)).toBe(false);
      expect(across(c, hero)).toBeLessThan(c.lo);
      expect(hero.y).toBe(room.y);
      expect(hero.hp).toBeCloseTo(hp - hero.maxHp * tuning.height.fallHeroFrac);
      // A shot at a hero's height (y + 1) passes over the drop (rock standing in it aside).
      const len = CHASM_WIDTH + 3;
      const hit = sphereCast({ x: from.x, y: room.y + 1, z: from.z }, { x: dir.x, y: 0, z: dir.z }, len, 0.2, world.colliders, (k) => k.blocksMovement && !k.id.includes('-block-'));
      expect(hit).toBeCloseTo(len);
      tried++;
    }
    expect(tried).toBeGreaterThan(3);
  });

  it('stops a War Pig\'s charge at the lip: an enemy\'s own rush never takes it over the drop', () => {
    tuning.debug.passiveEnemies = false;
    const { level, c, room } = halls(60)[0];
    const world = buildWorld(level);
    const state: SimState = createSimState(level, [], world);
    // Square on to the middle of the drop's widest stretch, off every bridge.
    const wide = (r: (typeof c.drops)[number]) => (c.alongX ? r.maxX - r.minX : r.maxZ - r.minZ);
    const drop = c.drops.reduce((a, b) => (wide(b) > wide(a) ? b : a));
    const run = c.alongX ? (drop.minX + drop.maxX) / 2 : (drop.minZ + drop.maxZ) / 2;
    const lip = c.alongX ? { x: run, z: c.lo - 3 } : { x: c.lo - 3, z: run };
    const pig = createEnemy(state, world, 'warPig', lip.x, lip.z, c.alongX ? 0 : Math.PI / 2);
    state.enemies.push(pig);
    Object.assign(pig, { x: lip.x, z: lip.z, y: room.y, ai: 'charge', aiTime: 0 });
    // Its hero across the drop, straight ahead.
    const across0 = c.alongX ? { x: lip.x, z: c.hi + 3 } : { x: c.hi + 3, z: lip.z };
    const hero = addPlayer(state, world, 'p1', loadout, false);
    Object.assign(hero, { x: across0.x, z: across0.z, y: room.y, mode: 'move' });
    let charged = 0;
    for (let t = 0; t < 60 && pig.ai === 'charge'; t++) {
      stepEnemies(state, DT, world);
      charged++;
    }
    expect(charged).toBeGreaterThan(1);
    expect(pig.ai).not.toBe('dead');
    expect(pig.y).toBe(room.y);
    expect(nearChasm(c, pig.x, pig.z, 0)).toBe(false);
  });

  it('can be walked by a hero door to door through the middle, over a bridge', () => {
    for (const { level, room } of halls(60).slice(0, 10)) {
      const world = buildWorld(level);
      const state: SimState = createSimState(level, [], world);
      const doors = room.doors.filter((d) => d.open);
      const hero = createPlayer('p1', 0, 0, 0);
      state.players.push(hero);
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
            if (++t > 60 * 15) throw new Error(`stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)}) going to (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`);
          }
        }
      }
    }
  });

  it('sends a grunt over a bridge to a hero across the drop', () => {
    tuning.debug.passiveEnemies = false;
    for (const { level, c, room } of halls(60).slice(0, 6)) {
      const world = buildWorld(level);
      const s = createSimState(level, [], world);
      const near = room.spots.filter((p) => side(c, p) < 0);
      const far = room.spots.filter((p) => side(c, p) > 0);
      // The pair the farthest apart along the run, so the straight line is over the drop.
      const h = near[0];
      const e0 = far.reduce((best, p) => (Math.abs((c.alongX ? p.x : p.z) - (c.alongX ? h.x : h.z)) > Math.abs((c.alongX ? best.x : best.z) - (c.alongX ? h.x : h.z)) ? p : best), far[0]);
      const hero = addPlayer(s, world, 'p1', loadout, false);
      Object.assign(hero, { x: h.x, z: h.z, y: room.y, mode: 'move', invulnTime: 0, invulnerable: false });
      const e = createEnemy(s, world, 'grunt', e0.x, e0.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const hp = hero.hp;
      for (let ticks = 0; ticks < 60 * 20 && hero.hp === hp; ticks++) {
        stepEnemies(s, DT, world);
        expect(nearChasm(c, e.x, e.z, -0.01)).toBe(false);
      }
      expect(hero.hp, `room ${room.id}: grunt at (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) ${e.ai}, hero at (${h.x.toFixed(1)}, ${h.z.toFixed(1)}), band ${c.alongX ? 'z' : 'x'} ${c.lo}..${c.hi}, bridges ${JSON.stringify(c.bridges)}`).toBeLessThan(hp);
    }
  });

  it('is cleared by a bot party coming in on one side: a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    let cleared = 0;
    // Seed 56's hall held a Slinger on the far lip out of the henchmen's aggro range (7 Dec).
    const found = halls(60).filter((h, k) => k < 4 || h.seed === 56);
    expect(found.length).toBe(5);
    for (const { level, c, room } of found) {
      const host = new HostSession(buildWorld(level), () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const me = host.sim.players[0];
      for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
      const at = room.spots.find((p) => side(c, p) < 0)!;
      for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: room.y });
      for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
      if (host.sim.floor!.cleared.includes(room.id)) cleared++;
      expect(host.sim.floor!.cleared, `room ${room.id}`).toContain(room.id);
    }
    expect(cleared).toBe(5);
  });
});
