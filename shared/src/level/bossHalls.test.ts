import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import type { Loadout } from '../sim/coop';
import { emptyMods } from '../sim/gear';
import { createPlayer, stepPlayer } from '../sim/player';
import { idleCommand, type SimState } from '../sim/types';
import { createSimState } from '../sim/world';
import { buildWorld, groundHeight } from './arena';
import type { DungeonType } from './dungeonTypes';
import { floorLevel, openMiddle, type PieceInfo } from './floor';
import type { FloorSpec } from './generate';
import { sphereCast } from './geometry';
import { HEAP_TOP } from './grubnoseHall';
import { rectDistance, sarcRect } from './setPieces';

// Dungeon scale 4's bosses' halls by type (`docs/dungeon-scale.md`, Michael, 4 Dec, A): the Warden's
// hall on a Crypt run is a tall crypt with a gallery of tombs.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { halls: tuning.dungeon.bossHalls, god: tuning.debug.godMode, bosses: { ...tuning.bosses } };
afterEach(() => {
  tuning.dungeon.bossHalls = kept.halls;
  tuning.debug.godMode = kept.god;
  Object.assign(tuning.bosses, kept.bosses);
});

/** The last floor of a run, where the boss's hall is. */
const spec = (seed: number, type?: DungeonType): FloorSpec => ({ seed, pieces: 20, floor: 3, floors: 3, ...(type ? { type } : {}) });
const bossOf = (level: ReturnType<typeof floorLevel>) => level.dungeon!.pieces.find((p) => p.kind === 'boss')!;
const gallery = (level: ReturnType<typeof floorLevel>, room: PieceInfo) => level.dungeon!.sarcophagi.filter((t) => t.piece === room.id);
const INWARD = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: -1, z: 0 }, w: { x: 1, z: 0 } };

describe("the bosses' halls by type (dungeon scale 4)", () => {
  it("lines a Crypt Warden's hall with tombs, and no other type's, a typeless floor's or with the switch off", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const level = floorLevel(spec(seed, 'hauntedCrypt'));
      const room = bossOf(level);
      const tombs = gallery(level, room);
      expect(tombs.length, `seed ${seed}`).toBe(10);
      expect(room.title).toBe('The Warden');
      // Built the same from the same spec, after every other tomb.
      expect(gallery(floorLevel(spec(seed, 'hauntedCrypt')), room)).toEqual(tombs);
      const all = level.dungeon!.sarcophagi;
      expect(all.slice(all.length - tombs.length)).toEqual(tombs);
      for (const type of ['goblinWarrens', undefined] as const) {
        const other = floorLevel(spec(seed, type));
        expect(gallery(other, bossOf(other))).toEqual([]);
      }
    }
    tuning.dungeon.bossHalls = false;
    const off = floorLevel(spec(1, 'hauntedCrypt'));
    expect(gallery(off, bossOf(off))).toEqual([]);
  });

  it('keeps the tombs to the side walls: off the doorway, the pillars, the fires and the middle, with no gap behind for a body', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const level = floorLevel(spec(seed, 'hauntedCrypt'));
      const room = bossOf(level);
      const door = room.doors.find((d) => d.open)!;
      const m = openMiddle(room);
      for (const t of gallery(level, room)) {
        const r = sarcRect(t);
        expect(rectDistance(r, door.x, door.z)).toBeGreaterThan(4);
        expect(rectDistance(r, m.x, m.z)).toBeGreaterThan(8);
        for (const pl of room.pillars) expect(rectDistance(r, pl.x, pl.z)).toBeGreaterThan(pl.radius + 1.4);
        for (const b of room.braziers) expect(rectDistance(r, b.x, b.z)).toBeGreaterThan(1.8);
        const i = room.inner;
        const behind = Math.min(r.minX - i.minX, i.maxX - r.maxX, r.minZ - i.minZ, i.maxZ - r.maxZ);
        expect(behind).toBeLessThan(2 * tuning.movement.radius);
      }
      for (const s of room.spots) for (const t of gallery(level, room)) expect(rectDistance(sarcRect(t), s.x, s.z)).toBeGreaterThan(0.9);
    }
  });

  it('lets a hero walk in by the doorway to the middle and to every alcove between the tombs', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const level = floorLevel(spec(seed, 'hauntedCrypt'));
      const room = bossOf(level);
      const world = buildWorld(level);
      const state: SimState = createSimState(level, [], world);
      const door = room.doors.find((d) => d.open)!;
      const hero = createPlayer('p1', 0, 0, 0);
      state.players.push(hero);
      const tombs = gallery(level, room);
      const m = openMiddle(room);
      // Each alcove's mouth, between two tombs a side, then into it.
      const alcoves = tombs.slice(0, -1).flatMap((t, k) => {
        const u = tombs[k + 1];
        if (Math.abs((t.alongX ? t.x : t.z) - (u.alongX ? u.x : u.z)) > 0.1) return [];
        const mid = { x: (t.x + u.x) / 2, z: (t.z + u.z) / 2 };
        const toward = { x: Math.sign(m.x - mid.x) * (t.alongX ? 1 : 0), z: Math.sign(m.z - mid.z) * (t.alongX ? 0 : 1) };
        return [{ mouth: { x: mid.x + toward.x * 2.5, z: mid.z + toward.z * 2.5 }, in: mid }];
      });
      expect(alcoves.length).toBe(8);
      const start = { x: door.x + INWARD[door.side].x * 1.2, z: door.z + INWARD[door.side].z * 1.2 };
      for (const a of alcoves) {
        Object.assign(hero, { x: start.x, z: start.z, y: groundHeight(world, start.x, start.z) });
        for (const pt of [m, a.mouth, a.in]) {
          let t = 0;
          while (Math.hypot(pt.x - hero.x, pt.z - hero.z) > 0.5) {
            const dx = pt.x - hero.x;
            const dz = pt.z - hero.z;
            const len = Math.hypot(dx, dz);
            stepPlayer(hero, { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len }, DT, world, state);
            if (++t > 60 * 15) throw new Error(`seed ${seed}: stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)}) going to (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`);
          }
        }
      }
    }
  });

  it("is cleared by a bot party: the Warden falls in a gallery hall to a hero and three henchmen", () => {
    tuning.debug.godMode = true;
    for (const seed of [1, 2]) {
      const level = floorLevel(spec(seed, 'hauntedCrypt'));
      const room = bossOf(level);
      const host = new HostSession(buildWorld(level), () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const me = host.sim.players[0];
      for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
      const door = room.doors.find((d) => d.open)!;
      const at = { x: door.x + INWARD[door.side].x * 3, z: door.z + INWARD[door.side].z * 3 };
      for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: room.y });
      let i = 0;
      let warden = false;
      for (; i < 60 * 900 && !host.sim.floor!.cleared.includes(room.id); i++) {
        host.tick();
        warden ||= host.sim.enemies.some((e) => e.kind === 'warden' && e.hp > 0);
      }
      expect(warden).toBe(true);
      expect(host.sim.enemies.some((e) => e.kind === 'warden' && e.hp > 0)).toBe(false);
      expect(host.sim.floor!.cleared, `seed ${seed} after ${(i / 60).toFixed(0)} s`).toContain(room.id);
    }
  }, 120_000);
});

describe("Grubnose's hall: a cave round a loot heap (dungeon scale 4)", () => {
  const OPP = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
  it('heaps the hoard against the back wall and juts rock from the other walls on a Warrens run only', () => {
    let rocks = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const level = floorLevel(spec(seed, 'goblinWarrens'));
      const room = bossOf(level);
      const heap = level.dungeon!.lootHeap!;
      expect(heap, `seed ${seed}`).toBeTruthy();
      expect(heap.piece).toBe(room.id);
      const door = room.doors.find((d) => d.open)!;
      const back = OPP[door.side];
      const i = room.inner;
      const off = { n: heap.minZ - i.minZ, s: i.maxZ - heap.maxZ, w: heap.minX - i.minX, e: i.maxX - heap.maxX }[back];
      expect(off).toBeCloseTo(0.5);
      expect(floorLevel(spec(seed, 'goblinWarrens')).dungeon!.lootHeap).toEqual(heap);
      // Rock against the walls, none on the doorway's, clear of the fires and pillars.
      for (const r of room.blocks) {
        const touches = { n: r.minZ === i.minZ, s: r.maxZ === i.maxZ, w: r.minX === i.minX, e: r.maxX === i.maxX };
        expect(Object.values(touches).some(Boolean)).toBe(true);
        expect(touches[door.side]).toBe(false);
        for (const b of room.braziers) expect(rectDistance(r, b.x, b.z)).toBeGreaterThanOrEqual(4);
        for (const pl of room.pillars) expect(rectDistance(r, pl.x, pl.z)).toBeGreaterThanOrEqual(pl.radius + 2);
        rocks++;
      }
      for (const sp of room.spots) expect(rectDistance(heap, sp.x, sp.z)).toBeGreaterThan(1.2);
      for (const pr of level.dungeon!.props.filter((p) => p.piece === room.id)) expect(rectDistance(heap, pr.x, pr.z)).toBeGreaterThan(0.8);
      level.dungeon!.props.forEach((p, k) => expect(p.id).toBe(k));
      for (const type of ['hauntedCrypt', undefined] as const) {
        const other = floorLevel(spec(seed, type));
        expect(other.dungeon!.lootHeap ?? null).toBeNull();
        expect(bossOf(other).blocks).toEqual([]);
      }
    }
    expect(rocks).toBeGreaterThan(60);
    tuning.dungeon.bossHalls = false;
    expect(floorLevel(spec(1, 'goblinWarrens')).dungeon!.lootHeap ?? null).toBeNull();
  });

  it('holds a hero walking into the heap and lets a shot fly over it', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const level = floorLevel(spec(seed, 'goblinWarrens'));
      const room = bossOf(level);
      const heap = level.dungeon!.lootHeap!;
      const world = buildWorld(level);
      const state: SimState = createSimState(level, [], world);
      const m = openMiddle(room);
      const c = { x: (heap.minX + heap.maxX) / 2, z: (heap.minZ + heap.maxZ) / 2 };
      const hero = createPlayer('p1', m.x, m.z, 0);
      hero.y = room.y;
      state.players.push(hero);
      for (let t = 0; t < 60 * 6; t++) {
        const dx = c.x - hero.x;
        const dz = c.z - hero.z;
        const len = Math.hypot(dx, dz) || 1;
        stepPlayer(hero, { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len }, DT, world, state);
      }
      expect(rectDistance({ minX: heap.minX + 0.3, maxX: heap.maxX - 0.3, minZ: heap.minZ + 0.3, maxZ: heap.maxZ - 0.3 }, hero.x, hero.z)).toBeGreaterThan(0.3);
      const dir = { x: c.x - m.x, z: c.z - m.z };
      const len = Math.hypot(dir.x, dir.z);
      const hit = sphereCast({ x: m.x, y: room.y + 1, z: m.z }, { x: dir.x / len, y: 0, z: dir.z / len }, len, 0.2, world.colliders, (k) => k.blocksMovement && k.id.startsWith('heap-'));
      expect(hit).toBeCloseTo(len);
      expect(HEAP_TOP).toBeLessThan(1 - 0.2);
    }
  });

  it('is cleared by a bot party: Grubnose falls in his cave to a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    // The cave's reach, not the fight's length: three level-1 henchmen fight here while their hero
    // stands, so the boss keeps the health a duo would meet rather than a full party's (Session 493).
    Object.assign(tuning.bosses, { henchmanHealthWeight: 0.5, partyHealthPastTwo: tuning.bosses.extraPlayerHealth });
    for (const seed of [1, 2]) {
      const level = floorLevel(spec(seed, 'goblinWarrens'));
      const room = bossOf(level);
      const host = new HostSession(buildWorld(level), () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const me = host.sim.players[0];
      for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
      const door = room.doors.find((d) => d.open)!;
      const at = { x: door.x + INWARD[door.side].x * 3, z: door.z + INWARD[door.side].z * 3 };
      for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: room.y });
      let i = 0;
      let chief = false;
      for (; i < 60 * 900 && !host.sim.floor!.cleared.includes(room.id); i++) {
        host.tick();
        chief ||= host.sim.enemies.some((e) => e.kind === 'grubnose' && e.hp > 0);
      }
      expect(chief).toBe(true);
      expect(host.sim.floor!.cleared, `seed ${seed} after ${(i / 60).toFixed(0)} s`).toContain(room.id);
    }
  }, 120_000);
});
