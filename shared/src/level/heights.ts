import { tuning } from '../config/tuning';
import type { Surface } from './arena';
import type { FloorDef } from './generate';
import type { BoxCollider } from './geometry';
import type { PieceInfo, Rect } from './floor';
import { STEP_H, type Side } from './kit';
import { rectDistance } from './setPieces';

/*
 * Height inside a room (dungeon scale 5, `docs/dungeon-scale.md` step 2; Michael, 4 Dec: A, one ground
 * height under every point, and a fall costs a quarter and puts you back). Three things, all level data
 * built from the floor's spec, so the server and every browser have the same:
 *
 * - **Ledges**: raised walkable tops (galleries, pillar tops). A ledge is a box collider from the
 *   ground up, so its sides stop walking and arrows, and a flat surface on top, as the arena's ledge.
 * - **Stairs**: ramps up onto a ledge (surfaces only; their sides block by the step rule).
 * - **Pits**: ground below a room's floor. `groundHeight` gives a pit's bottom inside it, over
 *   anything else, so a heightfield still holds; a fall deeper than `height.fallDepth` is a fall
 *   (sim/player.ts), and a pit's sides block whoever is in it by the same step rule.
 *
 * Bodies that walk by themselves (enemies, henchmen) take a small graph: each ledge an area, each stair a
 * way between it and the room's floor. Pits they walk round.
 */

export interface Ledge extends Rect {
  /** Its top's height. */
  y: number;
}

/** A stair onto a ledge: its ramp, the ledge it climbs to, and a point off each end to walk for. */
export interface Stair extends Rect {
  ledge: number;
  /** Which side of the ramp is high. */
  up: Side;
  lowY: number;
  highY: number;
  /** On the floor, a little out from the ramp's low end. */
  foot: { x: number; z: number };
  /** On the ledge, a little in from the ramp's high end. */
  head: { x: number; z: number };
}

export interface Pit extends Rect {
  /** Its floor's height: far enough below the room's that anyone who goes in has fallen. */
  bottom: number;
}

/** A room with height: what the world collides and stands on, and the walk graph. */
export interface HeightRoom {
  piece: number;
  ledges: Ledge[];
  stairs: Stair[];
  pits: Pit[];
}

/** The world's share of every room with height on a floor. */
export interface Heights {
  ledges: Ledge[];
  stairs: Stair[];
  pits: Pit[];
}

/** A gallery's depth from its wall, and how far its stair runs out into the room (m). */
export const GALLERY_D = 4;
export const STAIR_W = 3;
export const STAIR_L = 6;
/** A pit's sides (m): wider than a running hop (about 3 m), so it is walked round, not jumped. */
export const PIT_W = 4;
export const PIT_D = 4;
/** How far below its room a pit's bottom is (m): past any fall depth. */
export const PIT_DEPTH = 12;

const inRect = (r: Rect, x: number, z: number, margin = 0) => x > r.minX - margin && x < r.maxX + margin && z > r.minZ - margin && z < r.maxZ + margin;

function heightHash(seed: number, k: number): number {
  let h = (seed ^ 0x51ed270b ^ Math.imul(k + 1, 0x2c1b3c6d)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x297a2d39) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2f6e2b1) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Does the segment a-b come within `margin` of the rect? Sampled every 0.25 m. */
function segNearRect(r: Rect, a: { x: number; z: number }, b: { x: number; z: number }, margin: number): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
  for (let k = 0; k <= n; k++) if (rectDistance(r, a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n) < margin) return true;
  return false;
}

/**
 * Does this floor want the gallery hall (dungeon scale 6)? A typed floor's share of seeds, by the seed
 * alone; a typeless or hand-built floor builds what it always did.
 */
export function wantsGallery(spec: FloorDef['spec']): boolean {
  const t = tuning.dungeon;
  return t.galleryHall && spec.type !== undefined && !spec.hand && heightHash(spec.seed, -7) < t.galleryShare;
}

/**
 * The room with height: in the largest bare fight room, a gallery along a wall with no doorway, its
 * stair at one end. A jump's test room (`FloorSpec.heights`, dungeon scale 5) must have a pit out in
 * the floor too, clear of every doorway's line to the middle; the gallery hall of a typed floor
 * (`wantsGallery`) takes one where it fits. Null when no room takes them.
 */
export function galleryRoomFor(def: FloorDef, pieces: readonly PieceInfo[], avoid: (p: PieceInfo) => boolean, middle: (p: PieceInfo) => { x: number; z: number }): HeightRoom | null {
  const asked = def.spec.heights === 'gallery';
  if (!asked && !wantsGallery(def.spec)) return null;
  const area = (p: PieceInfo) => (p.inner.maxX - p.inner.minX) * (p.inner.maxZ - p.inner.minZ);
  const rooms = pieces
    .filter((p) => p.fight && p.kind !== 'boss' && p.y === p.top && !p.blocks.length && !avoid(p))
    .filter((p) => Math.min(p.inner.maxX - p.inner.minX, p.inner.maxZ - p.inner.minZ) >= 16)
    .sort((a, b) => area(b) - area(a) || a.id - b.id);
  for (const room of rooms) {
    const placed = placeGallery(room, middle(room), def.spec.seed, asked);
    if (placed) return placed;
  }
  return null;
}

/** A gallery, its stair and (with `needPit`, or where one fits) a pit in one room, or null. */
export function placeGallery(room: PieceInfo, mid: { x: number; z: number }, seed: number, needPit = true): HeightRoom | null {
  const i = room.inner;
  const y = room.y;
  const top = y + STEP_H;
  const flip = heightHash(seed, room.id) < 0.5;
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    if (room.doors.some((d) => d.open && d.side === side)) continue;
    const alongX = side === 'n' || side === 's';
    const aMin = alongX ? i.minX : i.minZ;
    const aMax = alongX ? i.maxX : i.maxZ;
    // The wall's frame: `a` along the wall, `d` out from it into the room.
    const rect = (a0: number, a1: number, d0: number, d1: number): Rect => {
      const [p0, p1] = side === 'n' ? [i.minZ + d0, i.minZ + d1] : side === 's' ? [i.maxZ - d1, i.maxZ - d0] : side === 'w' ? [i.minX + d0, i.minX + d1] : [i.maxX - d1, i.maxX - d0];
      return alongX ? { minX: a0, maxX: a1, minZ: p0, maxZ: p1 } : { minX: p0, maxX: p1, minZ: a0, maxZ: a1 };
    };
    const point = (a: number, d: number) => {
      const r = rect(a, a, d, d);
      return { x: r.minX, z: r.minZ };
    };
    // The stair runs out into the room from the gallery's front, or down along the wall past its end;
    // the gallery spans the wall or keeps its corners clear. Each tried in turn, from the seed's end.
    const ends: ('lo' | 'hi')[] = flip ? ['lo', 'hi'] : ['hi', 'lo'];
    const tries: { lo: number; hi: number; stair: 'out' | 'along'; end: 'lo' | 'hi' }[] = [];
    for (const stair of ['out', 'along'] as const) {
      for (const corner of [0, 3]) {
        for (const end of ends) {
          const room0 = stair === 'along' ? STAIR_L + 1.5 : 0;
          const lo = aMin + corner + (stair === 'along' && end === 'lo' ? room0 : 0);
          const hi = aMax - corner - (stair === 'along' && end === 'hi' ? room0 : 0);
          if (hi - lo >= 6) tries.push({ lo, hi, stair, end });
        }
      }
    }
    for (const t of tries) {
      const ledgeRect = rect(t.lo, t.hi, 0, GALLERY_D);
      const ledge: Ledge = { ...ledgeRect, y: top };
      let ramp: Rect;
      let up: Side;
      let foot: { x: number; z: number };
      let head: { x: number; z: number };
      if (t.stair === 'out') {
        const a0 = t.end === 'lo' ? t.lo + 1 : t.hi - 1 - STAIR_W;
        const am = a0 + STAIR_W / 2;
        ramp = rect(a0, a0 + STAIR_W, GALLERY_D, GALLERY_D + STAIR_L);
        up = side;
        foot = point(am, GALLERY_D + STAIR_L + 0.8);
        head = point(am, GALLERY_D - 1.2);
      } else {
        const [a0, a1] = t.end === 'lo' ? [t.lo - STAIR_L, t.lo] : [t.hi, t.hi + STAIR_L];
        ramp = rect(a0, a1, 0, STAIR_W);
        // High at the gallery's end: toward smaller `a` when the stair is past its high end.
        up = t.end === 'hi' ? (alongX ? 'w' : 'n') : alongX ? 'e' : 's';
        foot = point(t.end === 'hi' ? a1 + 0.8 : a0 - 0.8, STAIR_W / 2);
        head = point(t.end === 'hi' ? a0 - 1.2 : a1 + 1.2, STAIR_W / 2);
      }
      const stair: Stair = { ...ramp, ledge: 0, up, lowY: y, highY: top, foot, head };
      // Nothing the room already has may stand on the gallery or its stair, and its middle stays on the floor.
      const footprint = [ledgeRect, ramp];
      if (footprint.some((r) => rectDistance(r, mid.x, mid.z) < 3)) continue;
      if (footprint.some((r) => room.pillars.some((p) => rectDistance(r, p.x, p.z) < p.radius + 1))) continue;
      if (footprint.some((r) => room.braziers.some((b) => rectDistance(r, b.x, b.z) < 1.5))) continue;
      if (room.doors.some((d) => d.open && footprint.some((r) => segNearRect(r, d, mid, 1.2)))) continue;
      // The stair's foot has floor to stand on.
      if (rectDistance(i, foot.x, foot.z) > 0 || foot.x < i.minX + 0.6 || foot.x > i.maxX - 0.6 || foot.z < i.minZ + 0.6 || foot.z > i.maxZ - 0.6) continue;
      if (room.pillars.some((p) => Math.hypot(p.x - foot.x, p.z - foot.z) < p.radius + 1) || room.braziers.some((b) => Math.hypot(b.x - foot.x, b.z - foot.z) < 1.5)) continue;
      const pit = placePit(room, mid, footprint, seed);
      if (!pit && needPit) continue;
      return { piece: room.id, ledges: [ledge], stairs: [stair], pits: pit ? [{ ...pit, bottom: y - PIT_DEPTH }] : [] };
    }
  }
  return null;
}

/** The gap between two rects (0 when they touch or overlap). */
function rectGap(a: Rect, b: Rect): number {
  return Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ));
}

/** A pit out in the room: off its walls, its middle, the gallery and its stair, and every doorway's line. */
function placePit(room: PieceInfo, mid: { x: number; z: number }, keep: readonly Rect[], seed: number): Rect | null {
  const i = room.inner;
  const options: Rect[] = [];
  for (let x = i.minX + 3; x + PIT_W <= i.maxX - 3 + 1e-6; x += 1) {
    for (let z = i.minZ + 3; z + PIT_D <= i.maxZ - 3 + 1e-6; z += 1) {
      const r = { minX: x, maxX: x + PIT_W, minZ: z, maxZ: z + PIT_D };
      if (rectDistance(r, mid.x, mid.z) < 3) continue;
      if (keep.some((k) => rectGap(k, r) < 3)) continue;
      if (room.pillars.some((p) => rectDistance(r, p.x, p.z) < p.radius + 1.2)) continue;
      if (room.braziers.some((b) => rectDistance(r, b.x, b.z) < 2)) continue;
      if (room.doors.some((d) => d.open && segNearRect(r, d, mid, 1.8))) continue;
      options.push(r);
    }
  }
  if (!options.length) return null;
  return options[Math.floor(heightHash(seed, 100 + room.id) * options.length)];
}

/** A ledge's block: its sides stop walking and arrows; it fades when it hides the hero, as pillars do. */
export function ledgeCollider(l: Ledge, k: number, piece: number): BoxCollider {
  return {
    kind: 'box',
    id: `ledge-${piece}-${k}`,
    min: { x: l.minX, y: 0, z: l.minZ },
    max: { x: l.maxX, y: l.y, z: l.maxZ },
    blocksMovement: true,
    blocksCamera: false,
    fadeable: true,
  };
}

/** A ledge's top and its stairs as ground. */
export function heightSurfaces(h: Heights): Surface[] {
  const out: Surface[] = h.ledges.map((l) => ({ kind: 'flat', minX: l.minX, maxX: l.maxX, minZ: l.minZ, maxZ: l.maxZ, height: l.y }));
  for (const s of h.stairs) {
    const axis: 'x' | 'z' = s.up === 'n' || s.up === 's' ? 'z' : 'x';
    const upAtMin = s.up === 'n' || s.up === 'w';
    out.push({ kind: 'ramp', minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ, axis, h0: upAtMin ? s.highY : s.lowY, h1: upAtMin ? s.lowY : s.highY });
  }
  return out;
}

/** The pit under (x, z), if any. */
export function pitAt(pits: readonly Pit[] | undefined, x: number, z: number): Pit | undefined {
  if (!pits) return undefined;
  for (const p of pits) if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) return p;
  return undefined;
}

/** Is (x, z) within `margin` of a pit, a ledge or a stair? Spots and props keep off them. */
export function nearHeights(h: Heights, x: number, z: number, margin: number): boolean {
  return [...h.pits, ...h.stairs].some((r) => inRect(r, x, z, margin)) || h.ledges.some((r) => rectDistance(r, x, z) < margin && !inRect(r, x, z, -margin));
}

/** Which ledge (x, z) stands on, or -1 for the floor around them. */
export function ledgeAt(h: Heights, x: number, z: number): number {
  return h.ledges.findIndex((l) => inRect(l, x, z));
}

/**
 * Where a body that walks by itself goes next to reach `goal` across heights, or null when straight on
 * will do: onto a stair's foot and up it for a goal on a ledge, along the ledge to its stair's head and
 * down for a goal off it. A body on a stair keeps on it the way its goal lies. No body jumps.
 */
export function heightWaypoint(h: Heights, from: { x: number; z: number }, goal: { x: number; z: number }): { x: number; z: number } | null {
  if (!h.ledges.length) return null;
  const on = h.stairs.find((s) => inRect(s, from.x, from.z));
  // A goal on a stair is reached up or down the stair itself, from the end on the walker's level: from
  // beside the ramp its side is a wall (enemies pressed into a henchman's stair, 7 Dec).
  const onto = h.stairs.find((s) => inRect(s, goal.x, goal.z));
  if (onto) {
    if (on === onto) return null;
    const end = ledgeAt(h, from.x, from.z) === onto.ledge ? onto.head : onto.foot;
    if (Math.hypot(end.x - from.x, end.z - from.z) < 1.2) return null;
    return heightWaypoint(h, from, end) ?? end;
  }
  const want = ledgeAt(h, goal.x, goal.z);
  if (on) return want === on.ledge ? on.head : on.foot;
  const at = ledgeAt(h, from.x, from.z);
  if (at === want) return null;
  const nearest = (ledge: number, end: 'foot' | 'head') => {
    let best: Stair | null = null;
    for (const s of h.stairs) if (s.ledge === ledge && (!best || Math.hypot(s[end].x - from.x, s[end].z - from.z) < Math.hypot(best[end].x - from.x, best[end].z - from.z))) best = s;
    return best;
  };
  if (at >= 0) {
    // Down first, by the nearest stair's head then its foot.
    const s = nearest(at, 'head');
    if (!s) return null;
    return Math.hypot(s.head.x - from.x, s.head.z - from.z) < 1.2 ? s.foot : s.head;
  }
  const s = nearest(want, 'foot');
  if (!s) return null;
  return Math.hypot(s.foot.x - from.x, s.foot.z - from.z) < 1.2 ? s.head : s.foot;
}

/**
 * Round a pit on the way to `goal`: null when the straight line keeps `radius` and a little off every
 * pit; else the corner of the first pit in the way that makes the shorter way and that is in clear view.
 */
export function pitWaypoint(pits: readonly Pit[], from: { x: number; z: number }, goal: { x: number; z: number }, radius: number): { x: number; z: number } | null {
  const clear = radius + 0.3;
  const blocking = pits.filter((p) => segNearRect(p, from, goal, clear));
  if (!blocking.length) return null;
  // The pit nearest along the line is the one to round first.
  blocking.sort((a, b) => rectDistance(a, from.x, from.z) - rectDistance(b, from.x, from.z));
  const p = blocking[0];
  const m = radius + 0.8;
  const corners = [
    { x: p.minX - m, z: p.minZ - m },
    { x: p.maxX + m, z: p.minZ - m },
    { x: p.minX - m, z: p.maxZ + m },
    { x: p.maxX + m, z: p.maxZ + m },
  ];
  let best: { x: number; z: number } | null = null;
  let bestLen = Infinity;
  for (const c of corners) {
    if (Math.hypot(c.x - from.x, c.z - from.z) < 0.4) continue;
    // A body already pressed to the pit's side looks past it from where it stands.
    if (segNearRect(p, from, c, Math.min(clear, rectDistance(p, from.x, from.z) - 0.05))) continue;
    // The way on from the corner: straight to the goal if it is in view, else round by the next corner.
    const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let on = segNearRect(p, c, goal, clear) ? Infinity : dist(c, goal);
    if (on === Infinity) for (const c2 of corners) if (c2 !== c && !segNearRect(p, c, c2, clear) && !segNearRect(p, c2, goal, clear)) on = Math.min(on, dist(c, c2) + dist(c2, goal));
    const len = dist(from, c) + on;
    if (len < bestLen) {
      bestLen = len;
      best = c;
    }
  }
  return best;
}
