import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { addPlayer, type Loadout } from '../sim/coop';
import { createEnemy, stepEnemies } from '../sim/enemies';
import { emptyMods } from '../sim/gear';
import { createPlayer, stepPlayer } from '../sim/player';
import { emptyTalents } from '../sim/talents';
import { idleCommand, type SimState } from '../sim/types';
import { createSimState } from '../sim/world';
import { buildWorld, groundHeight } from './arena';
import type { DungeonType } from './dungeonTypes';
import { floorLevel, insidePiece, wallHeightFor, nearBlock, openMiddle, walkRoute, type PieceInfo } from './floor';
import { fromHallFor, generateFloor } from './generate';
import { sphereCast } from './geometry';
import { CELL, CROSS_CORNER, KIT, OCTAGON_CUT, WALL_T, type PieceKind } from './kit';
import { rectDistance } from './setPieces';

// Dungeon scale 3 (`docs/dungeon-scale.md`, Michael, 4 Dec, A): rooms that are not boxes, and the kit
// weighted by dungeon type. The cross hall and the octagon are masonry in a 5 x 5 square, as the round
// chamber and the L-room are; a floor with no type keeps the kit it always had.

const DT = 1 / 60;
const SHAPED: PieceKind[] = ['crossHall', 'octagon', 'nave', 'tHall', 'cave', 'caveLarge'];
/** Rooms that are boxes: the Warrens has none of them. */
const SQUARE: PieceKind[] = ['small', 'medium', 'large', 'arena', 'guard', 'pillared', 'greatHall'];
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = tuning.debug.passiveEnemies;
afterEach(() => {
  tuning.debug.passiveEnemies = kept;
});

const INWARD = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: -1, z: 0 }, w: { x: 1, z: 0 } };
const inside = (d: PieceInfo['doors'][number], by: number) => ({ x: d.x + INWARD[d.side].x * by, z: d.z + INWARD[d.side].z * by });

function clearLine(p: PieceInfo, a: { x: number; z: number }, b: { x: number; z: number }, margin: number): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
  for (let i = 0; i <= n; i++) if (nearBlock(p, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, margin)) return false;
  return true;
}

const levels = (type: DungeonType | undefined, seeds: number, pieces = 24) =>
  Array.from({ length: seeds }, (_, i) => ({ seed: i + 1, level: floorLevel({ seed: i + 1, pieces, floor: 1, floors: 3, ...(type ? { type } : {}) }) }));

function shaped(seeds: number) {
  const out: { seed: number; level: ReturnType<typeof floorLevel>; p: PieceInfo }[] = [];
  for (const type of ['hauntedCrypt', 'goblinWarrens'] as const) {
    for (const { seed, level } of levels(type, seeds)) for (const p of level.dungeon!.pieces.filter((pp) => SHAPED.includes(pp.kind))) out.push({ seed, level, p });
  }
  return out;
}

describe('rooms that are not boxes (dungeon scale 3)', () => {
  it('cuts the octagon on the diagonal and leaves the cross four arms, every doorway open', () => {
    const size = 5 * CELL;
    // The octagon's masonry stays outside the diagonal from each wall's leg to the next.
    for (const b of KIT.octagon.blocks!) {
      for (const [x, z] of [
        [b.minX, b.minZ],
        [b.maxX, b.minZ],
        [b.minX, b.maxZ],
        [b.maxX, b.maxZ],
      ]) {
        const ex = Math.min(x - WALL_T, size - WALL_T - x);
        const ez = Math.min(z - WALL_T, size - WALL_T - z);
        expect(ex + ez).toBeLessThanOrEqual(OCTAGON_CUT + 1e-6);
      }
    }
    // A slice is never deeper than one step past the diagonal: the corner reads as a cut, not a staircase.
    const covered = (x: number, z: number) => KIT.octagon.blocks!.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
    expect(covered(WALL_T + 1, WALL_T + 1)).toBe(true);
    expect(covered(WALL_T + OCTAGON_CUT / 2 - 0.9, WALL_T + OCTAGON_CUT / 2 - 0.9)).toBe(true);
    expect(covered(size / 2, size / 2)).toBe(false);
    for (const kind of SHAPED) {
      const def = KIT[kind];
      for (const sk of def.sockets) {
        const along = sk.at * CELL + CELL / 2;
        const pt = { n: { x: along, z: 1 }, s: { x: along, z: def.d * CELL - 1 }, w: { x: 1, z: along }, e: { x: def.w * CELL - 1, z: along } }[sk.side];
        for (const b of def.blocks ?? []) expect(rectDistance(b, pt.x, pt.z), `${kind} ${sk.side}`).toBeGreaterThan(2.5);
        for (const pl of def.pillars) expect(Math.hypot(pl.x - pt.x, pl.z - pt.z), `${kind} ${sk.side}`).toBeGreaterThan(3);
      }
    }
    // The cross's arms are 12 m wide, its middle open.
    expect(5 * CELL - 2 * CROSS_CORNER).toBe(12);
    for (const b of KIT.crossHall.blocks!) expect(rectDistance(b, KIT.crossHall.elbow!.x, KIT.crossHall.elbow!.z)).toBeGreaterThan(8);
    // The nave: two rows of six columns, the aisle between them 6 m and more clear, its walls a great room's.
    expect(KIT.nave.w * KIT.nave.d).toBe(21);
    expect(KIT.nave.pillars.length).toBe(12);
    expect(new Set(KIT.nave.pillars.map((p) => p.x)).size).toBe(2);
    expect(13 - 5 - 2 * 0.8).toBeGreaterThan(6);
    expect(wallHeightFor('nave')).toBe(Math.max(tuning.dungeon.wallGreatH, 4.5));
    // The T-hall: a main hall three cells deep and a bay two cells wide off its middle, the bay's mouth its elbow.
    const t = KIT.tHall;
    const open = (x: number, z: number) => !t.blocks!.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
    expect(open(3, 3) && open(33, 15) && open(18, 27)).toBe(true);
    expect(open(6, 24) || open(30, 24)).toBe(false);
    for (const b of t.blocks!) expect(rectDistance(b, t.elbow!.x, t.elbow!.z)).toBeGreaterThan(2.5);
  });

  it('keeps the kit it always had for a floor with no type, so every pinned seed builds the same floor', () => {
    const kinds = fromHallFor(undefined).map(([k]) => k);
    for (const k of SHAPED) expect(kinds).not.toContain(k);
    for (let seed = 1; seed <= 40; seed++) {
      const def = generateFloor({ seed, pieces: 24, floor: 1, floors: 3 });
      expect(def.pieces.some((p) => SHAPED.includes(p.kind))).toBe(false);
    }
  });

  it('gives the Crypt its crosses and octagons, and the Warrens no square room', () => {
    const crypt = levels('hauntedCrypt', 40).flatMap(({ level }) => level.dungeon!.pieces);
    expect(crypt.filter((p) => p.kind === 'crossHall').length).toBeGreaterThan(5);
    expect(crypt.filter((p) => p.kind === 'octagon').length).toBeGreaterThan(3);
    expect(crypt.filter((p) => p.kind === 'nave').length).toBeGreaterThan(5);
    expect(crypt.filter((p) => p.kind === 'tHall').length).toBeGreaterThan(2);
    for (const { seed, level } of levels('goblinWarrens', 40)) {
      const pieces = level.dungeon!.pieces;
      expect(pieces.filter((p) => SQUARE.includes(p.kind)).map((p) => p.kind), `seed ${seed}`).toEqual([]);
      expect(pieces.filter((p) => p.fight).length, `seed ${seed}`).toBeGreaterThan(1);
    }
  });

  it('gives each cave its own outcrops from the seed, off the walls, the middle and the ways in', () => {
    const caves = shaped(30).filter((f) => f.p.kind === 'cave' || f.p.kind === 'caveLarge');
    expect(caves.filter((f) => f.p.kind === 'cave').length).toBeGreaterThan(8);
    expect(caves.filter((f) => f.p.kind === 'caveLarge').length).toBeGreaterThan(4);
    const shapes = new Set<string>();
    for (const { seed, level, p } of caves) {
      expect(p.blocks.length, `seed ${seed} piece ${p.id}`).toBeGreaterThanOrEqual(p.kind === 'cave' ? 2 : 3);
      expect(p.blocks.length).toBeLessThanOrEqual(6);
      const mid = openMiddle(p);
      expect(mid).toEqual({ x: (p.inner.minX + p.inner.maxX) / 2, z: (p.inner.minZ + p.inner.maxZ) / 2 });
      for (const b of p.blocks) {
        expect(b.minX - p.inner.minX).toBeGreaterThanOrEqual(3.5 - 1e-6);
        expect(p.inner.maxZ - b.maxZ).toBeGreaterThanOrEqual(3.5 - 1e-6);
        expect(rectDistance(b, mid.x, mid.z)).toBeGreaterThanOrEqual(4.5);
      }
      // Built again from the same spec, the same rock: the server and every browser agree.
      const again = floorLevel(level.dungeon!.def.spec).dungeon!.pieces[p.id];
      expect(again.blocks).toEqual(p.blocks);
      expect(level.dungeon!.lava.some((l) => l.piece === p.id)).toBe(false);
      shapes.add(JSON.stringify(p.blocks.map((b) => [b.minX - p.inner.minX, b.minZ - p.inner.minZ, b.maxX - b.minX, b.maxZ - b.minZ].map((v) => v.toFixed(2)))));
    }
    // No two alike.
    expect(shapes.size).toBe(caves.length);
  });

  it('builds every size of typed floor, each piece joined to the way in', () => {
    for (const type of ['hauntedCrypt', 'goblinWarrens'] as const) {
      for (const pieces of [10, 14, 28, 50]) {
        for (let seed = 1; seed <= 20; seed++) {
          const def = generateFloor({ seed, pieces, floor: 3, floors: 3, type });
          const seen = new Set([def.entrance]);
          const queue = [def.entrance];
          while (queue.length) for (const sk of def.pieces[queue.shift()!].sockets) if (sk.link >= 0 && !seen.has(sk.link)) (seen.add(sk.link), queue.push(sk.link));
          expect(seen.size, `${type} ${pieces} seed ${seed}`).toBe(def.pieces.length);
          expect(def.pieces[def.exit].kind).toBe('boss');
        }
      }
    }
  });

  it('puts spots, props and torches clear of the masonry, every doorway in sight of the middle, the bots past it', () => {
    const found = shaped(30);
    expect(found.filter((f) => f.p.kind === 'crossHall').length).toBeGreaterThan(8);
    expect(found.filter((f) => f.p.kind === 'octagon').length).toBeGreaterThan(8);
    expect(found.filter((f) => f.p.kind === 'nave').length).toBeGreaterThan(5);
    expect(found.filter((f) => f.p.kind === 'tHall').length).toBeGreaterThan(4);
    for (const { seed, level, p } of found) {
      const layout = level.dungeon!;
      const world = buildWorld(level);
      const mid = openMiddle(p);
      expect(insidePiece(p, mid.x, mid.z, 5)).toBe(true);
      // A chasm hall (dungeon scale 4) gives the drop's floor up; it has its own count in chasm.test.ts.
      if (layout.chasm?.piece !== p.id) expect(p.spots.length).toBeGreaterThan(30);
      for (const sp of p.spots) expect(nearBlock(p, sp.x, sp.z, 1.39)).toBe(false);
      for (const pr of layout.props.filter((pp) => pp.piece === p.id)) for (const pl of p.pillars) expect(Math.hypot(pl.x - pr.x, pl.z - pr.z)).toBeGreaterThan(pl.radius);
      for (const pr of layout.props.filter((pp) => pp.piece === p.id)) expect(nearBlock(p, pr.x, pr.z, 0.5)).toBe(false);
      for (const t of layout.torches.filter((tt) => insidePiece(p, tt.x, tt.z, -0.1))) expect(nearBlock(p, t.x, t.z, 0.25)).toBe(false);
      for (const d of p.doors) expect(clearLine(p, inside(d, 1.5), mid, 1), `seed ${seed} ${p.kind} door ${d.side}`).toBe(true);
      const masonry = world.colliders.filter((c) => /-block-/.test(c.id));
      const route = walkRoute(layout, layout.def.entrance, layout.def.exit);
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1];
        const b = route[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 0.1) continue;
        const hit = sphereCast({ x: a.x, y: 0.5, z: a.z }, { x: (b.x - a.x) / len, y: 0, z: (b.z - a.z) / len }, len, 0.4, masonry, () => true);
        expect(hit, `seed ${seed} leg ${i}`).toBeGreaterThanOrEqual(len - 1e-6);
      }
    }
  });

  it('can be walked by a hero in the sim from the way in to every shaped room and on to the exit', () => {
    let reached = 0;
    for (const type of ['hauntedCrypt', 'goblinWarrens'] as const) {
      for (const { seed, level } of levels(type, 8, 28)) {
        const layout = level.dungeon!;
        const world = buildWorld(level);
        const state: SimState = createSimState(level, [], world);
        const hero = createPlayer('p1', level.spawn.x, level.spawn.z, 0);
        hero.y = groundHeight(world, hero.x, hero.z);
        state.players.push(hero);
        const goals = [...layout.pieces.filter((p) => SHAPED.includes(p.kind)).map((p) => p.id), layout.def.exit];
        let from = layout.def.entrance;
        for (const goal of goals) {
          for (const pt of walkRoute(layout, from, goal)) {
            let t = 0;
            while (Math.hypot(pt.x - hero.x, pt.z - hero.z) > 0.5) {
              const dx = pt.x - hero.x;
              const dz = pt.z - hero.z;
              const len = Math.hypot(dx, dz);
              stepPlayer(hero, { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len }, DT, world, state);
              if (++t > 60 * 20) throw new Error(`${type} seed ${seed}: stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)}) going to (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`);
            }
          }
          expect(insidePiece(layout.pieces[goal], hero.x, hero.z), `${type} seed ${seed} piece ${goal}`).toBe(true);
          if (goal !== layout.def.exit) reached++;
          from = goal;
        }
      }
    }
    expect(reached).toBeGreaterThan(4);
  });

  it('sends a grunt round by the cross hall middle and the T-hall bay mouth to a hero round the masonry', () => {
    tuning.debug.passiveEnemies = false;
    let tried = 0;
    const all = shaped(30);
    for (const { level, p } of [...all.filter((f) => f.p.kind === 'crossHall').slice(0, 4), ...all.filter((f) => f.p.kind === 'tHall').slice(0, 4)]) {
      const pairs = p.doors.flatMap((a) => p.doors.map((b) => [a, b] as const)).filter(([a, b]) => a !== b && !clearLine(p, inside(a, 2.5), inside(b, 2.5), 0.8));
      if (!pairs.length) continue;
      const [from, to] = pairs[0];
      tried++;
      const world = buildWorld(level);
      const s = createSimState(level, [], world);
      const hero = addPlayer(s, world, 'p1', loadout, false);
      const h = inside(to, 2.5);
      Object.assign(hero, { x: h.x, z: h.z, y: p.y, mode: 'move', invulnTime: 0, invulnerable: false });
      const e0 = inside(from, 2.5);
      const e = createEnemy(s, world, 'grunt', e0.x, e0.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const hp = hero.hp;
      let closest = Infinity;
      for (let ticks = 0; ticks < 900 && hero.hp === hp; ticks++) {
        stepEnemies(s, DT, world);
        closest = Math.min(closest, ...p.blocks.map((b) => rectDistance(b, e.x, e.z)));
      }
      expect(hero.hp, `piece ${p.id}`).toBeLessThan(hp);
      expect(closest, `piece ${p.id}`).toBeGreaterThan(0.6);
    }
    expect(tried).toBeGreaterThan(5);
  });
});
