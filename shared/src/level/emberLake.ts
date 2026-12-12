import { tuning } from '../config/tuning';
import { dungeonTypeOf } from './dungeonTypes';
import type { FloorDef } from './generate';
import type { PieceInfo, Rect } from './floor';
import { KIT } from './kit';
import type { LavaStrip } from './lava';

/**
 * The ember lake (dungeon scale 4, the Forge-Depths'; `docs/dungeon-scale.md`, "Set-piece rooms"):
 * D6's lava strips grown into a lake filling one fight room, with a stone causeway from every doorway
 * to the room's middle and islands of stone off it, each a running hop from the stone beside it
 * (`EMBER_HOP` or less). The lake is lava strips like D6's, so the burn (sim/lava.ts), the map, the
 * spots and the props read it with no new code; level data from the seed on its own hash stream.
 */
export interface EmberLake {
  piece: number;
  y: number;
  /** The islands of stone out in the lake, off the causeway. */
  islands: Rect[];
  /** The lake itself, as rects of lava covering the room's floor less the causeway and the islands. */
  lava: LavaStrip[];
}

/** The grid the lake is laid on (m). */
const CELL = 0.5;
/** Half the causeway's width (m): two heroes abreast, a dodge's sidestep without a burn. */
const CAUSEWAY_HALF = 1.75;
/** The stone round the room's middle (m). */
const PLAZA = 3;
/** Stone kept round a pillar or a brazier (m), so none stands in the lake. */
const COLLAR = 0.8;
/** The widest lava gap from an island to the stone beside it (m): a running hop clears it. */
export const EMBER_HOP = 2.5;
/** The narrowest (m): an island that touches the causeway is only a bulge in it. */
const MIN_GAP = 1;
/** A room is a lake only when this much of its floor is lava. */
const MIN_SHARE = 0.35;

function lakeHash(seed: number, k: number): number {
  let h = (seed ^ 0x3c6ef372 ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const segDist = (p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
};
const rectDist = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));

/** The lake in one room, or null when too little of it would be lava. */
export function placeLake(room: PieceInfo, middle: { x: number; z: number }, seed: number): EmberLake | null {
  const i = room.inner;
  const nx = Math.round((i.maxX - i.minX) / CELL);
  const nz = Math.round((i.maxZ - i.minZ) / CELL);
  const cx = (a: number) => i.minX + (a + 0.5) * CELL;
  const cz = (b: number) => i.minZ + (b + 0.5) * CELL;
  const doors = room.doors.filter((d) => d.open);
  const stone: boolean[] = new Array(nx * nz).fill(false);
  for (let b = 0; b < nz; b++) {
    for (let a = 0; a < nx; a++) {
      const p = { x: cx(a), z: cz(b) };
      stone[b * nx + a] =
        Math.hypot(p.x - middle.x, p.z - middle.z) <= PLAZA ||
        doors.some((d) => segDist(p, d, middle) <= CAUSEWAY_HALF) ||
        room.pillars.some((pl) => Math.hypot(p.x - pl.x, p.z - pl.z) <= pl.radius + COLLAR) ||
        room.braziers.some((br) => Math.hypot(p.x - br.x, p.z - br.z) <= 1 + COLLAR);
    }
  }
  // Islands, two to four, each a hop off the stone already laid (the causeway or an island before it).
  const islands: Rect[] = [];
  const want = 2 + Math.floor(lakeHash(seed, 10) * 3);
  for (let k = 0; k < 60 && islands.length < want; k++) {
    const w = 2.5 + lakeHash(seed, 100 + k * 4) * 1.5;
    const d = 2.5 + lakeHash(seed, 101 + k * 4) * 1.5;
    const x = i.minX + 1 + w / 2 + lakeHash(seed, 102 + k * 4) * (i.maxX - i.minX - 2 - w);
    const z = i.minZ + 1 + d / 2 + lakeHash(seed, 103 + k * 4) * (i.maxZ - i.minZ - 2 - d);
    // On the grid, so the island's stone is exactly its rect.
    const snapX = (v: number) => i.minX + Math.round((v - i.minX) / CELL) * CELL;
    const snapZ = (v: number) => i.minZ + Math.round((v - i.minZ) / CELL) * CELL;
    const r = { minX: snapX(x - w / 2), maxX: snapX(x + w / 2), minZ: snapZ(z - d / 2), maxZ: snapZ(z + d / 2) };
    let gap = Infinity;
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) if (stone[b * nx + a]) gap = Math.min(gap, rectDist(r, cx(a), cz(b)) - CELL / 2);
    if (gap < MIN_GAP || gap > EMBER_HOP) continue;
    islands.push(r);
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) if (rectDist(r, cx(a), cz(b)) === 0) stone[b * nx + a] = true;
  }
  if (stone.filter((s) => !s).length < MIN_SHARE * nx * nz) return null;
  // The lava cells as rects: each row's runs, merged down while the run below is the same.
  const lava: LavaStrip[] = [];
  let open = new Map<string, LavaStrip>();
  for (let b = 0; b < nz; b++) {
    const next = new Map<string, LavaStrip>();
    for (let a = 0; a < nx; ) {
      if (stone[b * nx + a]) {
        a++;
        continue;
      }
      let e = a;
      while (e < nx && !stone[b * nx + e]) e++;
      const key = `${a},${e}`;
      const was = open.get(key);
      if (was) {
        was.maxZ = i.minZ + (b + 1) * CELL;
        next.set(key, was);
      } else {
        const r: LavaStrip = { minX: i.minX + a * CELL, maxX: i.minX + e * CELL, minZ: i.minZ + b * CELL, maxZ: i.minZ + (b + 1) * CELL, y: room.y, piece: room.id };
        lava.push(r);
        next.set(key, r);
      }
      a = e;
    }
    open = next;
  }
  return { piece: room.id, y: room.y, islands, lava };
}

/**
 * The floor's ember lake, or null: a Forge-Depths floor (never a hand-built one), by the share's luck,
 * in a flat fight room of three cells or more a side with no masonry, not the boss's; the first such
 * room in the seed's order that a lake fills enough.
 */
export function emberLakeFor(def: FloorDef, pieces: readonly PieceInfo[], middle: (p: PieceInfo) => { x: number; z: number }): EmberLake | null {
  const spec = def.spec;
  const t = tuning.dungeon;
  if (!t.emberLake || spec.hand || dungeonTypeOf(spec) !== 'forgeDepths') return null;
  if (lakeHash(spec.seed, 0) >= t.emberLakeShare) return null;
  const rooms = pieces.filter((p) => p.fight && p.kind !== 'boss' && p.y === p.top && KIT[p.kind].w >= 3 && KIT[p.kind].d >= 3 && !KIT[p.kind].blocks && !p.blocks.length && !p.elbow);
  if (!rooms.length) return null;
  // The largest room that takes one (Michael, 7 Dec: "Room is a bit smaller than i thought it would be"),
  // ties by the seed's order.
  const first = Math.floor(lakeHash(spec.seed, 1) * rooms.length);
  const area = (p: PieceInfo) => (p.inner.maxX - p.inner.minX) * (p.inner.maxZ - p.inner.minZ);
  const order = rooms.map((_, k) => rooms[(first + k) % rooms.length]).sort((a, b) => area(b) - area(a));
  for (const room of order) {
    const lake = placeLake(room, middle(room), spec.seed ^ Math.imul(room.id + 1, 0x85ebca6b));
    if (lake) return lake;
  }
  return null;
}
