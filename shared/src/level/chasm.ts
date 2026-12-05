import { tuning } from '../config/tuning';
import { dungeonTypeOf } from './dungeonTypes';
import type { FloorDef } from './generate';
import type { BoxCollider } from './geometry';
import type { PieceInfo, Rect } from './floor';

/**
 * The chasm hall (dungeon scale 4, the Warrens'; `docs/dungeon-scale.md`, "Set-piece rooms"): a fight
 * room split by a drop into darkness, crossed by one or two stone bridges 4 m wide. On today's flat
 * kit the drop blocks as a fallen tile's hole does, low enough that shots fly over it, and is drawn as
 * a drop; height (step 2) makes it real. Every doorway's line to the room's middle (the way a bot
 * walks, `walkRoute`) crosses on a bridge, and the bridges are named points that enemies and
 * henchmen head for (`chasmWaypoint`). Level data from the seed on its own hash stream.
 */
export interface ChasmHall {
  piece: number;
  y: number;
  /** The band runs along x (thin in z), or along z. */
  alongX: boolean;
  /** The band's extent across its run (z when alongX). */
  lo: number;
  hi: number;
  /** The drop: the band less its bridges. */
  drops: Rect[];
  /** Each bridge's extent along the band's run (x when alongX). */
  bridges: { from: number; to: number }[];
}

/** Across the drop (m): more than a sprinting hop clears. */
export const CHASM_WIDTH = 5;
/** A bridge's width (m). */
export const BRIDGE_WIDTH = 4;
/** Room kept between a walking line and a bridge's edge (m): a body's radius and a little. */
const LINE_CLEAR = 0.7;
/** The drop's top above the room's floor (m): a walker is held, a shot or a jump passes over. */
export const CHASM_TOP = 0.6;
/** Floor kept between the band and the walls it does not touch (m), so each side is a place to stand. */
const SIDE_FLOOR = 4;

const overlaps = (a: Rect, b: Rect) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

function chasmHash(seed: number, k: number): number {
  let h = (seed ^ 0x68e31da4 ^ Math.imul(k + 1, 0x1b873593)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}


/**
 * A placement of the band in a room, or null when it would cut a doorway off, cover a pillar or a
 * brazier, run a bridge into masonry, or need more than two bridges (rock may stand in the drop).
 * `middle` is where walkRoute takes a bot through the room.
 */
export function placeChasm(room: PieceInfo, alongX: boolean, centre: number, middle: { x: number; z: number }, extraAt: number | null): Omit<ChasmHall, 'piece'> | null {
  const i = room.inner;
  const lo = centre - CHASM_WIDTH / 2;
  const hi = centre + CHASM_WIDTH / 2;
  const acrossMin = alongX ? i.minZ : i.minX;
  const acrossMax = alongX ? i.maxZ : i.maxX;
  const runMin = alongX ? i.minX : i.minZ;
  const runMax = alongX ? i.maxX : i.maxZ;
  if (lo < acrossMin + SIDE_FLOOR || hi > acrossMax - SIDE_FLOOR) return null;
  const across = (p: { x: number; z: number }) => (alongX ? p.z : p.x);
  const run = (p: { x: number; z: number }) => (alongX ? p.x : p.z);
  if (room.pillars.some((p) => across(p) > lo - p.radius - 1 && across(p) < hi + p.radius + 1)) return null;
  if (room.braziers.some((b) => across(b) > lo - 1.5 && across(b) < hi + 1.5)) return null;
  // A doorway on a wall the band runs into would open over the drop.
  const touched = alongX ? ['e', 'w'] : ['n', 's'];
  if (room.doors.some((d) => d.open && touched.includes(d.side) && across(d) > lo - 3 && across(d) < hi + 3)) return null;
  // Each doorway's line to the middle: where it crosses the band, along the run, must lie on a bridge.
  const need: { from: number; to: number }[] = [];
  for (const d of room.doors) {
    if (!d.open) continue;
    const len = Math.hypot(middle.x - d.x, middle.z - d.z);
    const steps = Math.max(2, Math.ceil(len / 0.25));
    let r0 = Infinity;
    let r1 = -Infinity;
    for (let k = 0; k <= steps; k++) {
      const p = { x: d.x + ((middle.x - d.x) * k) / steps, z: d.z + ((middle.z - d.z) * k) / steps };
      if (across(p) < lo - LINE_CLEAR || across(p) > hi + LINE_CLEAR) continue;
      r0 = Math.min(r0, run(p));
      r1 = Math.max(r1, run(p));
    }
    if (r0 <= r1) need.push({ from: r0 - LINE_CLEAR, to: r1 + LINE_CLEAR });
  }
  // The middle itself, if the band takes it in, stands on a bridge.
  if (across(middle) > lo - 1 && across(middle) < hi + 1) need.push({ from: run(middle) - LINE_CLEAR, to: run(middle) + LINE_CLEAR });
  need.sort((a, b) => a.from - b.from);
  const bridges: { from: number; to: number }[] = [];
  for (const n of need) {
    if (n.to - n.from > BRIDGE_WIDTH) return null;
    const last = bridges[bridges.length - 1];
    if (last && n.to <= last.from + BRIDGE_WIDTH) {
      last.to = Math.max(last.to, n.to);
      continue;
    }
    bridges.push({ from: n.from, to: n.to });
  }
  if (bridges.length > 2) return null;
  // Each bridge its full width, centred on what it must carry, kept off the walls.
  const placed = bridges.map((b) => {
    const c = Math.max(runMin + BRIDGE_WIDTH / 2, Math.min(runMax - BRIDGE_WIDTH / 2, (b.from + b.to) / 2));
    return { from: c - BRIDGE_WIDTH / 2, to: c + BRIDGE_WIDTH / 2 };
  });
  if (!placed.length && extraAt === null) return null;
  // One bridge needed: a second where the seed says, if it fits clear of the first and the walls.
  if (placed.length < 2 && extraAt !== null) {
    const c = runMin + 2 + BRIDGE_WIDTH / 2 + extraAt * (runMax - runMin - 4 - BRIDGE_WIDTH);
    const extra = { from: c - BRIDGE_WIDTH / 2, to: c + BRIDGE_WIDTH / 2 };
    if (placed.every((p) => extra.to < p.from - 4 || extra.from > p.to + 4)) placed.push(extra);
  }
  if (!placed.length) return null;
  placed.sort((a, b) => a.from - b.from);
  // Two bridges stand apart, and none runs into masonry.
  if (placed.length === 2 && placed[1].from - placed[0].to < 3) return null;
  const deck = (b: { from: number; to: number }) => (alongX ? { minX: b.from, maxX: b.to, minZ: lo - 1, maxZ: hi + 1 } : { minX: lo - 1, maxX: hi + 1, minZ: b.from, maxZ: b.to });
  if (placed.some((b) => room.blocks.some((r) => overlaps(r, deck(b))))) return null;
  // The drop: the run less the bridges.
  const drops: Rect[] = [];
  let from = runMin;
  for (const b of [...placed, { from: runMax, to: runMax }]) {
    if (b.from - from > 0.3) drops.push(alongX ? { minX: from, maxX: b.from, minZ: lo, maxZ: hi } : { minX: lo, maxX: hi, minZ: from, maxZ: b.from });
    from = b.to;
  }
  return { y: room.y, alongX, lo, hi, drops, bridges: placed };
}

/**
 * The floor's chasm hall, or null: a Warrens floor, by the share's luck, in a flat fight room (not the
 * boss's) that `avoid` leaves alone and that takes a band with every way through on a bridge.
 */
export function chasmFor(def: FloorDef, pieces: readonly PieceInfo[], avoid: (p: PieceInfo) => boolean, middle: (p: PieceInfo) => { x: number; z: number }): ChasmHall | null {
  const spec = def.spec;
  const t = tuning.dungeon;
  if (!t.chasmHall || dungeonTypeOf(spec) !== 'goblinWarrens') return null;
  if (chasmHash(spec.seed, 0) >= t.chasmShare) return null;
  const options: ChasmHall[] = [];
  for (const room of pieces) {
    if (!room.fight || room.kind === 'boss' || room.y !== room.top || avoid(room)) continue;
    const i = room.inner;
    const m = middle(room);
    for (const alongX of [true, false]) {
      const centre = alongX ? (i.minZ + i.maxZ) / 2 : (i.minX + i.maxX) / 2;
      for (const off of [0, -4, 4, -8, 8]) {
        const placed = placeChasm(room, alongX, centre + off, m, chasmHash(spec.seed, 2 + room.id));
        if (placed) options.push({ piece: room.id, ...placed });
      }
    }
  }
  if (!options.length) return null;
  // One room, then one of its placements, each from the seed.
  const rooms = [...new Set(options.map((o) => o.piece))];
  const room = rooms[Math.floor(chasmHash(spec.seed, 1) * rooms.length)];
  const mine = options.filter((o) => o.piece === room);
  return mine[Math.floor(chasmHash(spec.seed, 3) * mine.length)];
}

/** The drop's colliders: from the ground to `CHASM_TOP` over the room's floor, so a walker is held and a shot flies over. */
export function chasmColliders(c: ChasmHall): BoxCollider[] {
  return c.drops.map((r, k) => ({
    kind: 'box',
    id: `chasm-${c.piece}-${k}`,
    min: { x: r.minX, y: 0, z: r.minZ },
    max: { x: r.maxX, y: c.y + CHASM_TOP, z: r.maxZ },
    blocksMovement: true,
    blocksCamera: false,
    fadeable: false,
  }));
}

/** Is (x, z) within `margin` of the drop? */
export function nearChasm(c: ChasmHall, x: number, z: number, margin: number): boolean {
  return c.drops.some((r) => x > r.minX - margin && x < r.maxX + margin && z > r.minZ - margin && z < r.maxZ + margin);
}

/**
 * Where a body at `from` heading for `goal` in the chasm hall should go next: straight on when the line
 * misses the drop; else onto the bridge that makes the shorter way, then across it. Null when the line
 * is clear.
 */
export function chasmWaypoint(c: ChasmHall, from: { x: number; z: number }, goal: { x: number; z: number }, radius: number): { x: number; z: number } | null {
  const n = Math.max(2, Math.ceil(Math.hypot(goal.x - from.x, goal.z - from.z) / 0.25));
  let crosses = false;
  for (let k = 0; k <= n && !crosses; k++) crosses = nearChasm(c, from.x + ((goal.x - from.x) * k) / n, from.z + ((goal.z - from.z) * k) / n, radius + 0.15);
  if (!crosses) return null;
  const across = (p: { x: number; z: number }) => (c.alongX ? p.z : p.x);
  const pt = (run: number, acr: number) => (c.alongX ? { x: run, z: acr } : { x: acr, z: run });
  const mine = across(from) < (c.lo + c.hi) / 2 ? -1 : 1;
  const theirs = across(goal) < (c.lo + c.hi) / 2 ? -1 : 1;
  // Far enough off the edge that a body turning onto the bridge never catches the drop's corner.
  const out = radius + 1.2;
  const edge = (side: number) => (side < 0 ? c.lo - out : c.hi + out);
  const onBand = across(from) > c.lo - 0.2 && across(from) < c.hi + 0.2;
  if (!onBand && theirs === mine) return null;
  const run = (p: { x: number; z: number }) => (c.alongX ? p.x : p.z);
  let best: { near: { x: number; z: number }; far: { x: number; z: number }; cost: number } | null = null;
  for (const b of c.bridges) {
    const mid = (b.from + b.to) / 2;
    const near = pt(mid, edge(mine));
    const far = pt(mid, edge(theirs));
    // On a bridge, that bridge; else the shorter way round.
    const cost = onBand ? Math.abs(run(from) - mid) : Math.hypot(near.x - from.x, near.z - from.z) + Math.hypot(goal.x - far.x, goal.z - far.z);
    if (!best || cost < best.cost) best = { near, far, cost };
  }
  if (!best) return null;
  // Pressed against the drop beside a bridge: step straight back off it first, or its corner holds you.
  const onABridge = c.bridges.some((b) => run(from) > b.from + radius && run(from) < b.to - radius);
  const gap = mine < 0 ? c.lo - across(from) : across(from) - c.hi;
  if (!onBand && !onABridge && gap < out - 0.3) return pt(run(from), edge(mine));
  // On the bridge, or at its foot: across.
  const atFoot = onABridge && gap < out + 0.3;
  if (onBand || atFoot || Math.hypot(best.near.x - from.x, best.near.z - from.z) < 0.9) return best.far;
  return best.near;
}
