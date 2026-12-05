import type { BoxCollider } from './geometry';
import type { Door, Rect } from './floor';

/**
 * The bosses' halls by type (dungeon scale 4), the Warrens' half: Chief Grubnose's hall is a cave
 * round a loot heap. Rock juts from the side and back walls (masonry, `blocks`, drawn as the hall's
 * walls are), never the wall the party comes in by and never near a corner's fire or a pillar, so
 * the Pig's charge and the brazier corners play as before; the goblins' hoard is heaped against the
 * back wall, low enough that a shot flies over it. Level data from the floor's seed on its own stream.
 */

export interface LootHeap extends Rect {
  piece: number;
  y: number;
}

/** The heap's size along the back wall and out from it, and its gap from the wall (m). */
const HEAP_LONG = 6;
const HEAP_DEEP = 3;
const HEAP_OFF_WALL = 0.5;
/** The heap's top over the floor (m): a walker is held, a shot at a hero's height (y + 1) passes. */
export const HEAP_TOP = 0.7;
/** Rock out from a wall, and along it (m). */
const ROCK_DEEP_MIN = 1;
const ROCK_DEEP_MAX = 2.2;
const ROCK_LONG_MIN = 2;
const ROCK_LONG_MAX = 4;
/** Clear of a corner's fire, a pillar, the heap and another rock (m). */
const ROCK_FIRE = 4;
const ROCK_PILLAR = 2;
const ROCK_HEAP = 1.5;
const ROCK_APART = 2;
const ROCKS_A_WALL = 3;

function hallHash(seed: number, k: number): number {
  let h = (seed ^ 0x5bd1e995 ^ Math.imul(k + 1, 0xcc9e2d51)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x2c1b3c6d) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const rectDist = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const gap = (a: Rect, b: Rect) => Math.hypot(Math.max(a.minX - b.maxX, 0, b.minX - a.maxX), Math.max(a.minZ - b.maxZ, 0, b.minZ - a.maxZ));
const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' } as const;

/** The heap against the wall across from the hall's doorway, centred on it. */
export function lootHeapFor(id: number, y: number, inner: Rect, doors: readonly Door[]): LootHeap | null {
  const door = doors.find((d) => d.open);
  if (!door) return null;
  const back = OPPOSITE[door.side];
  const cx = (inner.minX + inner.maxX) / 2;
  const cz = (inner.minZ + inner.maxZ) / 2;
  const hl = HEAP_LONG / 2;
  switch (back) {
    case 'n':
      return { minX: cx - hl, maxX: cx + hl, minZ: inner.minZ + HEAP_OFF_WALL, maxZ: inner.minZ + HEAP_OFF_WALL + HEAP_DEEP, piece: id, y };
    case 's':
      return { minX: cx - hl, maxX: cx + hl, minZ: inner.maxZ - HEAP_OFF_WALL - HEAP_DEEP, maxZ: inner.maxZ - HEAP_OFF_WALL, piece: id, y };
    case 'w':
      return { minX: inner.minX + HEAP_OFF_WALL, maxX: inner.minX + HEAP_OFF_WALL + HEAP_DEEP, minZ: cz - hl, maxZ: cz + hl, piece: id, y };
    case 'e':
      return { minX: inner.maxX - HEAP_OFF_WALL - HEAP_DEEP, maxX: inner.maxX - HEAP_OFF_WALL, minZ: cz - hl, maxZ: cz + hl, piece: id, y };
  }
}

/** Rock jutting from the hall's walls but the one with its doorway: up to three a wall, from the seed. */
export function hallRockFor(
  id: number,
  seed: number,
  inner: Rect,
  doors: readonly Door[],
  pillars: readonly { x: number; z: number; radius: number }[],
  braziers: readonly { x: number; z: number }[],
  heap: Rect | null,
): Rect[] {
  const door = doors.find((d) => d.open);
  if (!door) return [];
  const s = (seed ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0;
  const out: Rect[] = [];
  let k = 0;
  for (const wall of (['n', 's', 'e', 'w'] as const).filter((w) => w !== door.side)) {
    let placed = 0;
    for (let tries = 0; tries < 12 && placed < ROCKS_A_WALL; tries++, k += 3) {
      const deep = ROCK_DEEP_MIN + (ROCK_DEEP_MAX - ROCK_DEEP_MIN) * hallHash(s, k);
      const long = ROCK_LONG_MIN + (ROCK_LONG_MAX - ROCK_LONG_MIN) * hallHash(s, k + 1);
      const along = hallHash(s, k + 2);
      const runsX = wall === 'n' || wall === 's';
      const lo = (runsX ? inner.minX : inner.minZ) + long / 2;
      const hi = (runsX ? inner.maxX : inner.maxZ) - long / 2;
      const c = lo + (hi - lo) * along;
      const r: Rect =
        wall === 'n'
          ? { minX: c - long / 2, maxX: c + long / 2, minZ: inner.minZ, maxZ: inner.minZ + deep }
          : wall === 's'
            ? { minX: c - long / 2, maxX: c + long / 2, minZ: inner.maxZ - deep, maxZ: inner.maxZ }
            : wall === 'w'
              ? { minX: inner.minX, maxX: inner.minX + deep, minZ: c - long / 2, maxZ: c + long / 2 }
              : { minX: inner.maxX - deep, maxX: inner.maxX, minZ: c - long / 2, maxZ: c + long / 2 };
      if (braziers.some((b) => rectDist(r, b.x, b.z) < ROCK_FIRE)) continue;
      if (pillars.some((p) => rectDist(r, p.x, p.z) < p.radius + ROCK_PILLAR)) continue;
      if (heap && gap(r, heap) < ROCK_HEAP) continue;
      if (out.some((o) => gap(o, r) < ROCK_APART)) continue;
      out.push(r);
      placed++;
    }
  }
  return out;
}

/** The heap's collider: low, so a walker is held and a shot flies over. */
export function heapCollider(h: LootHeap): BoxCollider {
  return {
    kind: 'box',
    id: `heap-${h.piece}`,
    min: { x: h.minX + 0.3, y: 0, z: h.minZ + 0.3 },
    max: { x: h.maxX - 0.3, y: h.y + HEAP_TOP, z: h.maxZ - 0.3 },
    blocksMovement: true,
    blocksCamera: false,
    fadeable: false,
  };
}
