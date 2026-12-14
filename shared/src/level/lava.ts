import type { FloorDef } from './generate';
import type { PieceInfo, Rect } from './floor';
import { KIT } from './kit';
import { rectDistance } from './setPieces';

/**
 * Rooms that need jumping (D6, Michael 30 Oct: A, lava only, on today's jump). From a run's second
 * floor, at most one fight room a floor has strips of lava across it: each narrower than a running
 * hop (about 3 m), with safe stone between, and each stopping short of one wall in turn, so the long
 * way round is a zigzag and the hop is the quick one. Level data placed from the seed, like the props:
 * every browser and the server lay the same strips, and only the server burns (sim/lava.ts).
 */

/** A strip of lava on a piece's floor. */
export interface LavaStrip extends Rect {
  y: number;
  piece: number;
}

/** Strip width across its run (m): a walking hop clears it, a sprint with room to spare. */
export const LAVA_WIDTH = 1.6;
/** Safe stone between two strips (m), enough to land and stand on. */
const LAVA_GAP = 3.4;
/** Clear floor kept inside the walls a party comes in by, and the walkway a strip leaves at one end (m). */
const LAVA_MARGIN = 3;
const LAVA_WALKWAY = 2;
/** How far a strip keeps from a doorway on a side wall (m), so nobody steps out of a door into it. */
const LAVA_DOOR_CLEAR = 2.5;
/** The share of eligible floors that get a lava room. */
const LAVA_SHARE = 0.6;
/** The run's first floor never has one. */
const LAVA_FROM_FLOOR = 2;

/** A number in [0, 1) from the floor's seed: its own stream, so the generator and the props are untouched. */
function lavaHash(seed: number, k: number): number {
  let h = (seed ^ 0x27d4eb2f ^ Math.imul(k + 1, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** The floor's lava: none on the first floor, on a hand-built floor or by the share's luck; else one room's strips. */
export function lavaFor(def: FloorDef, pieces: PieceInfo[]): LavaStrip[] {
  const spec = def.spec;
  if (spec.hand || spec.floor < LAVA_FROM_FLOOR) return [];
  if (lavaHash(spec.seed, 0) >= LAVA_SHARE) return [];
  // Flat fight rooms of three cells or more a side; never the Warden's hall.
  const rooms = pieces.filter((p) => p.fight && p.kind !== 'boss' && p.y === p.top && KIT[p.kind].w >= 3 && KIT[p.kind].d >= 3 && !KIT[p.kind].blocks);
  if (!rooms.length) return [];
  const room = rooms[Math.floor(lavaHash(spec.seed, 1) * rooms.length)];
  return stripsFor(room, lavaHash(spec.seed, 2) < 0.5);
}

/**
 * Strips across the room's longer run, so the party crosses as many as fit; the ends stay clear by
 * LAVA_MARGIN for the doorways there, and a strip that would lie across a side wall's doorway is left out.
 */
function stripsFor(room: PieceInfo, flip: boolean): LavaStrip[] {
  const i = room.inner;
  // Along z the strips run east to west and are stacked north to south, unless the room is wider than deep.
  const alongZ = i.maxZ - i.minZ >= i.maxX - i.minX;
  const lo = alongZ ? i.minZ : i.minX;
  const hi = alongZ ? i.maxZ : i.maxX;
  const a0 = alongZ ? i.minX : i.minZ;
  const a1 = alongZ ? i.maxX : i.maxZ;
  // The doorways on the walls the strips run toward: a strip near one is dropped.
  const sideDoors = room.doors.filter((d) => d.open && (alongZ ? d.side === 'e' || d.side === 'w' : d.side === 'n' || d.side === 's'));
  const out: LavaStrip[] = [];
  const span = hi - lo - 2 * LAVA_MARGIN;
  const n = Math.floor((span + LAVA_GAP) / (LAVA_WIDTH + LAVA_GAP));
  if (n < 1) return out;
  // Centred in the room's run.
  const start = lo + LAVA_MARGIN + (span - (n * LAVA_WIDTH + (n - 1) * LAVA_GAP)) / 2;
  let k = 0;
  for (let s = 0; s < n; s++) {
    const b0 = start + s * (LAVA_WIDTH + LAVA_GAP);
    const b1 = b0 + LAVA_WIDTH;
    const mid = (b0 + b1) / 2;
    if (sideDoors.some((d) => Math.abs((alongZ ? d.z : d.x) - mid) < LAVA_WIDTH / 2 + LAVA_DOOR_CLEAR)) continue;
    // Each kept strip leaves its walkway at the other end from the last one: the long way zigzags.
    const openHigh = (k++ % 2 === 0) !== flip;
    const c0 = openHigh ? a0 : a0 + LAVA_WALKWAY;
    const c1 = openHigh ? a1 - LAVA_WALKWAY : a1;
    out.push(alongZ ? { minX: c0, maxX: c1, minZ: b0, maxZ: b1, y: room.y, piece: room.id } : { minX: b0, maxX: b1, minZ: c0, maxZ: c1, y: room.y, piece: room.id });
  }
  return out;
}

/** The strip (x, z) at floor height y stands in, if any. */
export function lavaAt(lava: readonly LavaStrip[], x: number, y: number, z: number): LavaStrip | null {
  for (const s of lava) if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ && Math.abs(y - s.y) < 0.3) return s;
  return null;
}

type Pt = { x: number; z: number };

/** Whether the segment a to b comes within `margin` of the rect (sampled every quarter metre). */
function segNear(r: Rect, a: Pt, b: Pt, margin: number): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
  for (let k = 0; k <= n; k++) if (rectDistance(r, a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n) < margin) return true;
  return false;
}

/** On the lava's floor at (x, z), within `margin` of a strip (a body's radius, say), height aside. */
export function nearLava(lava: readonly Rect[], x: number, z: number, margin = 0): boolean {
  return lava.some((l) => rectDistance(l, x, z) < margin || (x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ));
}

/**
 * Where a henchman walks to reach `goal` without setting foot in lava (Michael, 7 Dec: "They should
 * actively avoid it"): null when the straight line is clear; else a corner of a strip in its way, kept
 * inside the room (`inner`) and off every strip, the one that leaves the shortest way on. A zigzag of
 * strips is walked corner to corner by its walkways; a henchman never hops, so an island it cannot reach
 * on foot gives no corner and the caller holds at the edge. Pure, from level data alone.
 */
export function lavaWaypoint(lava: readonly Rect[], inner: Rect, from: Pt, goal: Pt, radius: number): Pt | null {
  const clear = radius + 0.3;
  // What stands nearer than `clear` already (pressed to an edge) is judged from where the body is.
  const margin = (r: Rect) => Math.min(clear, rectDistance(r, from.x, from.z) - 0.05);
  const blocked = (a: Pt, b: Pt, first: boolean) => lava.some((r) => segNear(r, a, b, first ? margin(r) : clear));
  if (!blocked(from, goal, true)) return null;
  if (lava.length > CORNER_STRIPS) return gridWaypoint(lava, inner, from, goal, radius, (c) => !blocked(from, c, true));
  const m = radius + 0.8;
  const inside = (c: Pt) => c.x > inner.minX + radius && c.x < inner.maxX - radius && c.z > inner.minZ + radius && c.z < inner.maxZ - radius;
  const corners: Pt[] = [];
  for (const r of lava)
    for (const c of [
      { x: r.minX - m, z: r.minZ - m },
      { x: r.maxX + m, z: r.minZ - m },
      { x: r.minX - m, z: r.maxZ + m },
      { x: r.maxX + m, z: r.maxZ + m },
    ])
      if (inside(c) && !nearLava(lava, c.x, c.z, clear)) corners.push(c);
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
  let best: Pt | null = null;
  let bestLen = Infinity;
  for (const c of corners) {
    if (dist(c, from) < 0.4 || blocked(from, c, true)) continue;
    // The way on: straight if clear, else by one more corner; else it is only progress, and costs more.
    let on = blocked(c, goal, false) ? Infinity : dist(c, goal);
    if (on === Infinity) for (const c2 of corners) if (c2 !== c && !blocked(c, c2, false) && !blocked(c2, goal, false)) on = Math.min(on, dist(c, c2) + dist(c2, goal));
    const len = dist(from, c) + (on === Infinity ? dist(c, goal) + 1000 : on);
    if (len < bestLen) {
      bestLen = len;
      best = c;
    }
  }
  return best;
}

/**
 * Past this many rects the lava is a lake (the ember lake's dozens of row runs), and corner to corner
 * costs the square of its corners in segment tests a tick (seconds for a great hall's lake): it is
 * walked on a grid instead (`gridWaypoint`).
 */
const CORNER_STRIPS = 12;
/** The lake's walking grid (m), the lake's own cell. */
const NAV_CELL = 0.5;

interface NavGrid {
  inner: Rect;
  radius: number;
  nx: number;
  nz: number;
  /** Whether a body may stand at each cell's middle: inside the walls and a clearance off every rect. */
  open: Uint8Array;
}

/** One grid a lake (and body radius): pure of the level data, so a memo changes nothing a tick decides. */
const grids = new WeakMap<readonly Rect[], NavGrid>();

function navGrid(lava: readonly Rect[], inner: Rect, radius: number): NavGrid {
  const was = grids.get(lava);
  if (was && was.radius === radius && was.inner.minX === inner.minX && was.inner.minZ === inner.minZ && was.inner.maxX === inner.maxX && was.inner.maxZ === inner.maxZ) return was;
  const nx = Math.max(1, Math.floor((inner.maxX - inner.minX) / NAV_CELL));
  const nz = Math.max(1, Math.floor((inner.maxZ - inner.minZ) / NAV_CELL));
  const open = new Uint8Array(nx * nz);
  const keep = radius + 0.15;
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const x = inner.minX + (a + 0.5) * NAV_CELL;
      const z = inner.minZ + (b + 0.5) * NAV_CELL;
      const walls = x > inner.minX + radius && x < inner.maxX - radius && z > inner.minZ + radius && z < inner.maxZ - radius;
      open[b * nx + a] = walls && !nearLava(lava, x, z, keep) ? 1 : 0;
    }
  const g = { inner: { ...inner }, radius, nx, nz, open };
  grids.set(lava, g);
  return g;
}

/**
 * The way across a lake: the shortest walk on the grid's open cells from the body's cell toward `goal`
 * (to the reachable cell nearest it when it stands on an island or in the lava: a henchman never hops,
 * so it holds at the shore), and of that walk the farthest cell it can see straight (`sees`). Breadth
 * first in a fixed neighbour order, so every host takes the same way.
 */
function gridWaypoint(lava: readonly Rect[], inner: Rect, from: Pt, goal: Pt, radius: number, sees: (c: Pt) => boolean): Pt | null {
  const g = navGrid(lava, inner, radius);
  const { nx, nz, open } = g;
  const at = (a: number, b: number) => ({
    x: inner.minX + (a + 0.5) * NAV_CELL,
    z: inner.minZ + (b + 0.5) * NAV_CELL,
  });
  const cellOf = (p: Pt) => ({
    a: Math.max(0, Math.min(nx - 1, Math.floor((p.x - inner.minX) / NAV_CELL))),
    b: Math.max(0, Math.min(nz - 1, Math.floor((p.z - inner.minZ) / NAV_CELL))),
  });
  // The start: the body's cell, or the nearest open one round it (pressed to an edge).
  const c0 = cellOf(from);
  let start = -1;
  for (let ring = 0; ring <= 4 && start < 0; ring++) {
    let bestD = Infinity;
    for (let db = -ring; db <= ring; db++)
      for (let da = -ring; da <= ring; da++) {
        if (Math.max(Math.abs(da), Math.abs(db)) !== ring) continue;
        const a = c0.a + da;
        const b = c0.b + db;
        if (a < 0 || b < 0 || a >= nx || b >= nz || !open[b * nx + a]) continue;
        const c = at(a, b);
        const d = Math.hypot(c.x - from.x, c.z - from.z);
        if (d < bestD) {
          bestD = d;
          start = b * nx + a;
        }
      }
  }
  if (start < 0) return null;
  const parent = new Int32Array(nx * nz).fill(-1);
  parent[start] = start;
  const queue = new Int32Array(nx * nz);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  const gc = cellOf(goal);
  const goalCell = gc.b * nx + gc.a;
  let best = start;
  let bestD = Infinity;
  while (head < tail) {
    const k = queue[head++];
    const a = k % nx;
    const b = (k - a) / nx;
    const c = at(a, b);
    const d = Math.hypot(c.x - goal.x, c.z - goal.z);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
    if (k === goalCell) break;
    for (const [da, db] of NEIGHBOURS) {
      const a2 = a + da;
      const b2 = b + db;
      if (a2 < 0 || b2 < 0 || a2 >= nx || b2 >= nz) continue;
      const k2 = b2 * nx + a2;
      if (!open[k2] || parent[k2] >= 0) continue;
      // A diagonal only past two open sides, so the way never clips a lava corner.
      if (da && db && (!open[b * nx + a2] || !open[b2 * nx + a])) continue;
      parent[k2] = k;
      queue[tail++] = k2;
    }
  }
  // The walk, start to end, then the farthest cell along it in plain sight.
  const path: number[] = [];
  for (let k = best; ; k = parent[k]) {
    path.push(k);
    if (k === start) break;
  }
  path.reverse();
  let pick = path[Math.min(1, path.length - 1)];
  for (let i = path.length - 1; i >= 1; i--) {
    const c = at(path[i] % nx, Math.floor(path[i] / nx));
    if (sees(c)) {
      pick = path[i];
      break;
    }
  }
  return at(pick % nx, Math.floor(pick / nx));
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];
