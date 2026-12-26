import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import type { Loadout } from '../sim/coop';
import { emptyMods } from '../sim/gear';
import { stepLava } from '../sim/lava';
import { createPlayer, stepPlayer } from '../sim/player';
import { idleCommand, type SimState } from '../sim/types';
import { createSimState } from '../sim/world';
import { buildWorld, groundHeight } from './arena';
import type { DungeonType } from './dungeonTypes';
import { EMBER_HOP, placeLake, type EmberLake } from './emberLake';
import { EMBER_LAKE_TITLE, floorLevel, insidePiece, openMiddle, type PieceInfo, type Rect } from './floor';
import type { FloorSpec } from './generate';
import { lavaAt, lavaWaypoint } from './lava';
import { jumpById, jumpFloorOptions } from '../game/jumps';
import { floorSpecFor, readRunPlan } from '../game/runPlan';
import { KIT } from './kit';

// Dungeon scale 4's ember lake (`docs/dungeon-scale.md`, Michael, 4 Dec, A): the Forge-Depths' fight
// room of lava, a causeway from every doorway to its middle, islands a running hop off it.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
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
/** Where to step aside on the way from a to b: beside each pillar or brazier the line runs into. */
function round(room: PieceInfo, a: { x: number; z: number }, b: { x: number; z: number }) {
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const ux = (b.x - a.x) / len;
  const uz = (b.z - a.z) / len;
  const out: { x: number; z: number; t: number }[] = [];
  for (const o of [...room.pillars.map((p) => ({ x: p.x, z: p.z, r: p.radius })), ...room.braziers.map((br) => ({ ...br, r: 0.45 }))]) {
    const t = (o.x - a.x) * ux + (o.z - a.z) * uz;
    const off = (o.x - a.x) * -uz + (o.z - a.z) * ux;
    if (t < 0 || t > len || Math.abs(off) > o.r + 0.6) continue;
    const side = off >= 0 ? -1 : 1;
    out.push({ x: o.x - uz * side * (o.r + 0.75), z: o.z + ux * side * (o.r + 0.75), t });
  }
  return out.sort((p, q) => p.t - q.t);
}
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
          // A great hall keeps a brazier or a pillar just inside some doorways, on the stone round it:
          // the walker steps round its side, close enough to stay on that stone, as a player would.
          for (const by of [...round(room, hero, pt), pt]) {
            while (Math.hypot(by.x - hero.x, by.z - hero.z) > 0.5) {
              const len = Math.hypot(by.x - hero.x, by.z - hero.z);
              const dx = (by.x - hero.x) / len;
              const dz = (by.z - hero.z) / len;
              stepPlayer(hero, { ...idleCommand(), moveX: dx, moveZ: dz, aimX: dx, aimZ: dz }, DT, world, state);
              stepLava(state, world, DT);
              if (++t > 60 * 15) throw new Error(`stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`);
            }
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

  it('lies in the largest room that takes one (Michael, 7 Dec: "Room is a bit smaller than i thought")', () => {
    let big = 0;
    const found = lakes(60);
    for (const { level, room, seed } of found) {
      const a = area(room.inner);
      if (room.kind === 'greatHall' || a >= 900) big++;
      // No room the lake could fill is bigger.
      for (const p of level.dungeon!.pieces) {
        if (p === room || !p.fight || p.kind === 'boss' || p.y !== p.top || KIT[p.kind].w < 3 || KIT[p.kind].d < 3 || KIT[p.kind].blocks || p.blocks.length || p.elbow) continue;
        if (area(p.inner) > a) expect(placeLake(p, openMiddle(p), seed ^ Math.imul(p.id + 1, 0x85ebca6b)), `seed ${seed}`).toBeNull();
      }
    }
    expect(big).toBeGreaterThan(found.length / 2);
  });

  it('routes a henchman across a big lake on the grid, never through lava', () => {
    let walks = 0;
    for (const { lake, room } of lakes(30).slice(0, 8)) {
      const m = openMiddle(room);
      const doors = room.doors.filter((d) => d.open);
      // From the middle to each doorway, then from a doorway to every island's shore.
      const legs = [...doors.map((d) => ({ from: m, to: inside(d, 1.2) })), ...lake.islands.map((isl) => ({ from: inside(doors[0], 1.2), to: { x: (isl.minX + isl.maxX) / 2, z: (isl.minZ + isl.maxZ) / 2 }, isl }))];
      for (const { from, to, isl } of legs as { from: { x: number; z: number }; to: { x: number; z: number }; isl?: Rect }[]) {
        const at = { ...from };
        let steps = 0;
        let best = Infinity;
        for (; steps < 400; steps++) {
          const by = lavaWaypoint(lake.lava, room.inner, at, to, 0.4) ?? to;
          const d = Math.hypot(by.x - at.x, by.z - at.z);
          if (d < 0.05) break;
          const k = Math.min(0.25, d) / d;
          at.x += (by.x - at.x) * k;
          at.z += (by.z - at.z) * k;
          expect(lavaAt(lake.lava, at.x, room.y, at.z), `room ${room.id}`).toBeNull();
          best = Math.min(best, isl ? Math.hypot(Math.max(isl.minX - at.x, 0, at.x - isl.maxX), Math.max(isl.minZ - at.z, 0, at.z - isl.maxZ)) : Math.hypot(to.x - at.x, to.z - at.z));
        }
        // A doorway is reached. An island is a hop off some stone, the causeway's or another island's or a
        // pillar's collar, and a henchman never hops: it comes to rest on the shore it can walk to.
        expect(steps, `room ${room.id}`).toBeLessThan(400);
        if (!isl) expect(best, `room ${room.id}`).toBeLessThan(0.6);
        walks++;
      }
    }
    expect(walks).toBeGreaterThan(20);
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
      // In the floor's largest room that takes a lake (a great hall, mostly), inside two minutes.
      for (let i = 0; i < 60 * 120 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
      if (host.sim.floor!.cleared.includes(room.id)) cleared++;
      expect(host.sim.floor!.cleared, `room ${room.id}`).toContain(room.id);
    }
    expect(cleared).toBe(4);
  });
});

describe('the ember-lake jump (the critic, 13 Dec: its demo walked the knight into the lava)', () => {
  it('starts on the causeway line facing along it, and its demo keeps to the stone', () => {
    const j = jumpById('ember-lake')!;
    const plan = readRunPlan(jumpFloorOptions(j));
    plan.type = j.run.type;
    const level = floorLevel({ ...floorSpecFor(plan, j.floor), start: j.start });
    const lake = level.dungeon!.emberLake!;
    const room = level.dungeon!.pieces[lake.piece];
    const world = buildWorld(level);
    const state: SimState = createSimState(level, [], world);
    const hero = createPlayer('p1', level.spawn.x, level.spawn.z, 0);
    hero.y = groundHeight(world, hero.x, hero.z);
    hero.maxHp = hero.hp = 100;
    state.players.push(hero);
    // The camera starts at the spawn's heading (Game), so the stick's forward is the way the spawn faces.
    const yaw = (level.spawn.yawDeg * Math.PI) / 180;
    const f = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const r = { x: -f.z, z: f.x };
    let t = 0;
    let wasDown = false;
    for (const d of j.demo) {
      for (let k = 0; k < Math.round(d.s / DT); k++, t++) {
        // An `untilFight` step ends where the room's fight starts (`roomEntered`: a metre inside it).
        if (d.untilFight && insidePiece(room, hero.x, hero.z, 1)) break;
        const [mx, my] = d.move ?? [0, 0];
        const cmd = { ...idleCommand(), moveX: f.x * my + r.x * mx, moveZ: f.z * my + r.z * mx, aimX: f.x, aimZ: f.z, attack: !!d.attack && t % 30 === 0, attackHeld: !!d.attack, block: !!d.block, dodge: !!d.dodge && k === 0 };
        stepPlayer(hero, cmd, DT, world, state);
        stepLava(state, world, DT);
        if (lavaAt(lake.lava, hero.x, hero.y, hero.z)) wasDown = true;
      }
    }
    expect(wasDown, `in lava at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`).toBe(false);
    expect(hero.hp).toBe(100);
    // It reached the lake: most of the way along the causeway to the middle. Since Session 538 the walk
    // stops where the fight starts, a little short of where the fixed 2 s walk ended, so 0.4 (was 0.35).
    const mid = openMiddle(room);
    const door = { x: level.spawn.x, z: level.spawn.z };
    expect(Math.hypot(hero.x - mid.x, hero.z - mid.z)).toBeLessThan(Math.hypot(door.x - mid.x, door.z - mid.z) * 0.4);
  });
});
