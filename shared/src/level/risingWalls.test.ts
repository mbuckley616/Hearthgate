import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { buildFloorWorld, floorLevel, wallHeightFor } from './floor';
import { WALL_H } from './kit';

// Rooms that rise (dungeon scale 2; Michael, 4 Dec, A): halls low, rooms higher, the great rooms highest.
describe('rising walls', () => {
  it('halls and small rooms keep the kit height, rooms rise, great rooms rise most', () => {
    for (const k of ['hall', 'hallLong', 'corner', 'tee', 'cross', 'stair', 'entrance', 'small'] as const) expect(wallHeightFor(k)).toBe(WALL_H);
    for (const k of ['medium', 'large', 'guard', 'pillared', 'round', 'ell', 'rest'] as const) expect(wallHeightFor(k)).toBe(tuning.dungeon.wallRoomH);
    for (const k of ['greatHall', 'cavern', 'boss', 'arena'] as const) expect(wallHeightFor(k)).toBe(tuning.dungeon.wallGreatH);
  });

  it("a floor's walls are built to their piece's height", () => {
    const level = floorLevel({ seed: 4242, floor: 1, floors: 3, pieces: 20 });
    const world = buildFloorWorld(level);
    const layout = level.dungeon!;
    let tall = 0;
    for (const p of layout.pieces) {
      const walls = world.colliders.filter((c) => c.kind === 'box' && c.id.startsWith(`wall-${p.id}-`));
      for (const c of walls) if (c.kind === 'box') expect(c.max.y).toBeCloseTo(p.top + p.wallH);
      if (p.wallH > WALL_H) tall++;
    }
    expect(tall).toBeGreaterThan(0);
  });

  it('the switch puts every wall back at the kit height', () => {
    tuning.dungeon.risingWalls = false;
    try {
      expect(wallHeightFor('greatHall')).toBe(WALL_H);
      expect(floorLevel({ seed: 4242, floor: 1, floors: 3, pieces: 20 }).dungeon!.pieces.every((p) => p.wallH === WALL_H)).toBe(true);
    } finally {
      tuning.dungeon.risingWalls = true;
    }
  });
});
