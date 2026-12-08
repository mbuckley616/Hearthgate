import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from '../sim/gear';
import { buildWorld } from './arena';
import type { DungeonType } from './dungeonTypes';
import { floorLevel, openMiddle } from './floor';
import type { FloorSpec } from './generate';

// Dungeon scale 4's first set piece (`docs/dungeon-scale.md`, Michael, 4 Dec, A): the Crypt's nave
// with its glowing portcullis, the fight coming down the hall from it.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { processional: tuning.dungeon.processional, god: tuning.debug.godMode, gallery: tuning.dungeon.galleryHall };
afterEach(() => {
  tuning.dungeon.processional = kept.processional;
  tuning.debug.godMode = kept.god;
  tuning.dungeon.galleryHall = kept.gallery;
});

const spec = (seed: number, type?: DungeonType): FloorSpec => ({ seed, pieces: 24, floor: 1, floors: 3, ...(type ? { type } : {}) });

/** Crypt floors with a nave that fights. */
function cryptNaves(seeds: number) {
  const out: { seed: number; level: ReturnType<typeof floorLevel> }[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const level = floorLevel(spec(seed, 'hauntedCrypt'));
    if (level.dungeon!.pieces.some((p) => p.kind === 'nave' && p.fight)) out.push({ seed, level });
  }
  return out;
}

describe('the processional nave (dungeon scale 4)', () => {
  it('gives every Crypt floor with a nave one glowing portcullis, at the end away from the way in', () => {
    const floors = cryptNaves(60);
    expect(floors.length).toBeGreaterThan(5);
    let walled = 0;
    let open = 0;
    for (const { level } of floors) {
      const layout = level.dungeon!;
      const g = layout.processional!;
      expect(g).toBeTruthy();
      const nave = layout.pieces[g.piece];
      expect(nave.kind).toBe('nave');
      expect(nave.fight).toBe(true);
      // An end doorway: the long walls' doors are mid-length, the ends' are the nave's whole length apart.
      const ends = nave.doors.filter((d) => Math.hypot(d.x - g.x, d.z - g.z) > 35);
      expect(ends.length).toBe(1);
      if (g.open) open++;
      else walled++;
    }
    // Both kinds turn up: a nave on the way through, and one whose far end is walled.
    expect(open + walled).toBe(floors.length);
    expect(walled).toBeGreaterThan(0);
  });

  it('is built the same from the same spec, and never on the Warrens, a typeless floor or with the switch off', () => {
    const [{ seed, level }] = cryptNaves(60);
    expect(floorLevel(spec(seed, 'hauntedCrypt')).dungeon!.processional).toEqual(level.dungeon!.processional);
    for (let s = 1; s <= 30; s++) {
      expect(floorLevel(spec(s, 'goblinWarrens')).dungeon!.processional).toBeNull();
      expect(floorLevel(spec(s)).dungeon!.processional).toBeNull();
    }
    tuning.dungeon.processional = false;
    expect(floorLevel(spec(seed, 'hauntedCrypt')).dungeon!.processional).toBeNull();
  });

  it('moves nothing else on the floor: props, spots and tombs are where they were without it', () => {
    const [{ seed }] = cryptNaves(60);
    // Without the nave its hall is free for a room with height (the split hall takes great halls), so neither has one here.
    tuning.dungeon.galleryHall = false;
    const withIt = floorLevel(spec(seed, 'hauntedCrypt')).dungeon!;
    expect(withIt.processional).toBeTruthy();
    tuning.dungeon.processional = false;
    const plain = floorLevel(spec(seed, 'hauntedCrypt')).dungeon!;
    expect(withIt.props).toEqual(plain.props);
    expect(withIt.pieces.map((p) => p.spots)).toEqual(plain.pieces.map((p) => p.spots));
    expect(withIt.sarcophagi).toEqual(plain.sarcophagi);
  });

  /** One hero at the nave's middle through the intro, three henchmen beside them. */
  function naveFight(henchmen: boolean) {
    const { level } = cryptNaves(60)[0];
    const g = level.dungeon!.processional!;
    const room = level.dungeon!.pieces[g.piece];
    const host = new HostSession(buildWorld(level), () => {}, true, () => {});
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const me = host.sim.players[0];
    if (henchmen) for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
    const mid = openMiddle(room);
    for (const p of host.sim.players) {
      p.x = mid.x + (p === me ? 0 : 1);
      p.z = mid.z;
      p.y = room.y;
    }
    for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
    return { host, g, room };
  }

  it('brings the fight out of the portcullis end, every enemy nearer it than the other end', () => {
    const { host, g, room } = naveFight(false);
    const live = host.sim.enemies.filter((e) => e.ai !== 'dead');
    expect(live.length).toBeGreaterThan(2);
    const other = room.doors.find((d) => Math.hypot(d.x - g.x, d.z - g.z) > 35)!;
    for (const e of live) expect(Math.hypot(e.x - g.x, e.z - g.z)).toBeLessThan(Math.hypot(e.x - other.x, e.z - other.z));
  });

  it('is cleared by a bot party: a hero and three henchmen, the room opening behind them', () => {
    tuning.debug.godMode = true;
    const { host, room } = naveFight(true);
    expect(host.sim.floor!.room).toBe(room.id);
    for (let i = 0; i < 60 * 180 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
    expect(host.sim.floor!.cleared).toContain(room.id);
  });
});
