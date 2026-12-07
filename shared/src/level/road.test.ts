import { describe, expect, it } from 'vitest';
import { ambushCount, generateFloor, type FloorSpec } from './generate';
import { buildFloorWorld, levelFromFloor, walkRoute } from './floor';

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
});
