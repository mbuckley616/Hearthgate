import * as THREE from 'three';
import { village } from '@hearthgate/shared/level/village';

/**
 * The square's hanging signs (the look note's item 4: "a sack for the store, a mug for the Tavern, a chest for
 * the Storehouse, the ring for the shrine ... the tier as studs on the sign rather than a numeral"): an icon on
 * dark wood a player reads without a word, and a gold stud for each tier along its foot. A DataTexture of a few
 * pixels, not a canvas, so the checks (`tests/village-signs.ts`) can read it in node.
 */
export const SIGN_SIZE = 32;
export type SignIcon = 'sack' | 'mug' | 'chest' | 'ring' | 'flask';

export const SIGN_WOOD = 0x3a2416;
export const SIGN_EDGE = 0x1e120a;
export const SIGN_STUD = 0xe8c050;
/** The row the studs sit on, from the top. */
export const STUD_ROW = 27;

/** Each icon's main colour, for the checks. */
export const ICON_COLOUR: Record<SignIcon, number> = { sack: 0xc8a070, mug: 0xb07a40, chest: 0x8a5a32, ring: 0xa274ff, flask: 0x58c890 };

export function signPixels(icon: SignIcon, tier: number): Uint8Array {
  const n = SIGN_SIZE;
  const data = new Uint8Array(n * n * 4);
  const put = (x: number, rowFromTop: number, c: number) => {
    if (x < 0 || x >= n || rowFromTop < 0 || rowFromTop >= n) return;
    const i = ((n - 1 - rowFromTop) * n + x) * 4;
    data[i] = (c >> 16) & 255;
    data[i + 1] = (c >> 8) & 255;
    data[i + 2] = c & 255;
    data[i + 3] = 255;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, c: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  const disc = (cx: number, cy: number, r: number, c: number, inner = -1) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r && d > inner) put(x, y, c);
      }
  };
  rect(0, 0, n - 1, n - 1, SIGN_EDGE);
  rect(1, 1, n - 2, n - 2, SIGN_WOOD);
  const main = ICON_COLOUR[icon];
  switch (icon) {
    case 'sack': {
      // A grain sack: a round belly, its neck tied with cord, the mouth fanned over it.
      disc(15.5, 16, 7, main);
      rect(13, 6, 18, 9, main);
      rect(12, 9, 19, 9, 0x5a3a22);
      rect(11, 4, 20, 5, main);
      rect(11, 19, 13, 20, 0xa88050);
      break;
    }
    case 'mug': {
      // A tankard with its handle and a head of foam.
      rect(9, 9, 19, 23, main);
      rect(9, 12, 19, 12, 0x5a3a22);
      rect(9, 20, 19, 20, 0x5a3a22);
      rect(8, 5, 20, 8, 0xf0ead8);
      disc(10, 5, 1.6, 0xf0ead8);
      disc(18, 5, 1.6, 0xf0ead8);
      rect(20, 12, 24, 13, main);
      rect(23, 12, 24, 20, main);
      rect(20, 19, 24, 20, main);
      break;
    }
    case 'chest': {
      // A strongbox: a domed lid over the body, iron bands, a gold lock.
      rect(7, 13, 24, 23, main);
      rect(8, 9, 23, 12, main);
      rect(9, 8, 22, 8, main);
      rect(7, 13, 24, 13, 0x2a2a30);
      rect(10, 9, 11, 23, 0x2a2a30);
      rect(20, 9, 21, 23, 0x2a2a30);
      rect(15, 12, 16, 16, SIGN_STUD);
      break;
    }
    case 'flask': {
      // The Alchemist's (towns 5): a round-bellied flask, its narrow neck stoppered, a pale shine on the glass.
      disc(15.5, 17, 7, main);
      rect(13, 6, 18, 10, main);
      rect(12, 4, 19, 5, 0x8a5a32);
      rect(12, 13, 13, 15, 0xd8ffe8);
      break;
    }
    case 'ring': {
      // The shrine's ring: a violet hoop with a lighter heart.
      disc(15.5, 15, 8.5, main, 5.5);
      disc(15.5, 15, 2.2, 0xd8c0ff);
      break;
    }
  }
  // The tier: a gold stud each along the foot, centred.
  const studs = Math.max(0, Math.min(5, Math.floor(tier)));
  const span = studs * 3 + (studs - 1) * 2;
  const x0 = Math.round((n - span) / 2);
  for (let i = 0; i < studs; i++) rect(x0 + i * 5, STUD_ROW, x0 + i * 5 + 2, STUD_ROW + 1, SIGN_STUD);
  return data;
}

/** The colour at a column and a row from the top, for the checks. */
export function signAt(data: Uint8Array, x: number, rowFromTop: number): number {
  const i = ((SIGN_SIZE - 1 - rowFromTop) * SIGN_SIZE + x) * 4;
  return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
}

export function signTextureFor(icon: SignIcon, tier: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(signPixels(icon, tier), SIGN_SIZE, SIGN_SIZE, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** What the lamp posts need of a building: its door. */
type Door = { door: { x: number; z: number; facingYawDeg: number } };

/** The square's rim, where its lamp posts stand (the square's earth is 8.5 m round the well). */
export const LAMP_RIM = 9.1;

/**
 * Where the square's lamp posts stand (look 4), each with the way its lantern hangs: round the square's rim
 * at every other twelfth where no path leaves it, and down the south path to the wall, a side in turn, off
 * its 3.2 m of earth. Pure, so the checks can see none stands on a path.
 */
export function lampPosts(h: number, buildings: readonly Door[], well: { x: number; z: number }): { x: number; z: number; yaw: number }[] {
  const DEG = Math.PI / 180;
  const paths = buildings.map((b) => {
    const o = { x: Math.sin(b.door.facingYawDeg * DEG), z: Math.cos(b.door.facingYawDeg * DEG) };
    return Math.atan2(b.door.x + o.x * 1.5 - well.x, b.door.z + o.z * 1.5 - well.z);
  });
  paths.push(Math.atan2(0 - well.x, h - 1 - well.z));
  const out: { x: number; z: number; yaw: number }[] = [];
  for (let i = 0; i < 12; i += 2) {
    const a = (i / 12) * Math.PI * 2;
    if (!paths.every((p) => Math.abs(Math.atan2(Math.sin(a - p), Math.cos(a - p))) > 0.42)) continue;
    out.push({ x: well.x + Math.sin(a) * LAMP_RIM, z: well.z + Math.cos(a) * LAMP_RIM, yaw: a + Math.PI });
  }
  for (let z = well.z + LAMP_RIM + 6, k = 0; z < h - 4; z += 7, k++) {
    const s = k % 2 ? 1 : -1;
    out.push({ x: s * 2.4, z, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
  }
  return out;
}

/** The ring's two braziers (look 4): either side of it across the square, past its dais's step. */
export function daisBraziers(portal: { x: number; z: number; radius: number }): { x: number; z: number }[] {
  return [-1, 1].map((s) => ({ x: portal.x + s * (portal.radius + 1.35), z: portal.z }));
}

/**
 * The fountain in the well's place (look 4), as multiples of the well's collider radius where it meets the
 * ground: the basin's foot and its rim, which a hero walking round it must never stand inside.
 */
export const FOUNTAIN = { basinFoot: 1.08, basinTop: 1.02, rimTube: 0.09 };

/**
 * The palisade rebuilt as a stone wall with a gatehouse (look 5, "Every building at IV"): shown only once every
 * building stands at this tier, the palisade's posts hidden then. The gatehouse's towers stand either side of
 * the south path where it meets the wall, its doors shut between them until a road leads somewhere.
 */
export const WALL_TIER = 4;
export const GATEHOUSE = { towerX: 2.9, towerSize: 1.8, towerHeight: 4.4, wallHeight: 2.6, wallDepth: 0.7 };
export function stoneWallUp(tiers: readonly number[]): boolean {
  return tiers.length > 0 && tiers.every((t) => t >= WALL_TIER);
}

/** What a tier adds to the square (look 5): a kind of furniture, where it stands and its footprint, w across and d deep. */
export type FillKind = 'stall' | 'awningStall' | 'cart' | 'crates' | 'table' | 'kegs' | 'barrels' | 'brazier' | 'violetLantern';
export interface FillPiece {
  building: 'store' | 'tavern' | 'storehouse' | 'shrine';
  tier: number;
  kind: FillKind;
  x: number;
  z: number;
  /** The way its front faces (0 = +z). */
  yaw: number;
  w: number;
  d: number;
}

/**
 * The village that fills as it grows (the look note's item 5), building by building. The General Store: a
 * stall at II, a second under a striped awning at III, a cart and crates at IV, out on the square before its
 * door on either side of its path, facing the passer-by. The Tavern: tables and benches outside its door, and
 * its kegs. The Storehouse: barrels and sacks either side of its path, and a cart. The shrine: a fire brazier
 * either side of its path at II; the statue the note gives III has stood on the fountain since look 4, so III
 * and IV bring the violet lanterns along the path, a pair at each, the nearer the shrine first.
 */
export const SQUARE_FILL: readonly FillPiece[] = [
  { building: 'store', tier: 2, kind: 'stall', x: 8.2, z: -9.2, yaw: -Math.PI / 2, w: 2.2, d: 1.2 },
  { building: 'store', tier: 3, kind: 'awningStall', x: 8.4, z: -0.2, yaw: -Math.PI / 2, w: 2.2, d: 1.2 },
  { building: 'store', tier: 4, kind: 'cart', x: 6.9, z: -12.6, yaw: -Math.PI * 0.6, w: 1.4, d: 2.6 },
  { building: 'store', tier: 4, kind: 'crates', x: 9.6, z: -11.8, yaw: 0.3, w: 1.4, d: 1.0 },
  // The Tavern: a table and benches outside at II, a second at III, kegs by the door at IV.
  { building: 'tavern', tier: 2, kind: 'table', x: -5.2, z: 16.2, yaw: 0.2, w: 2.0, d: 2.0 },
  { building: 'tavern', tier: 3, kind: 'table', x: -3.0, z: 13.0, yaw: -0.35, w: 2.0, d: 2.0 },
  { building: 'tavern', tier: 4, kind: 'kegs', x: -7.0, z: 17.9, yaw: Math.PI / 2, w: 1.2, d: 0.9 },
  // The Storehouse: barrels and sacks stacked by its door at II, more at III, a cart at IV.
  { building: 'storehouse', tier: 2, kind: 'barrels', x: -8.3, z: -9.0, yaw: Math.PI / 2, w: 1.6, d: 1.2 },
  { building: 'storehouse', tier: 3, kind: 'barrels', x: -8.6, z: -0.4, yaw: Math.PI / 2 + 0.4, w: 1.6, d: 1.2 },
  { building: 'storehouse', tier: 4, kind: 'cart', x: -6.9, z: -12.6, yaw: Math.PI * 0.6, w: 1.4, d: 2.6 },
  // The shrine: braziers either side of its path at II, violet lanterns along it at III and IV.
  { building: 'shrine', tier: 2, kind: 'brazier', x: -3.4, z: -6.4, yaw: 0, w: 0.9, d: 0.9 },
  { building: 'shrine', tier: 2, kind: 'brazier', x: 3.4, z: -6.4, yaw: 0, w: 0.9, d: 0.9 },
  { building: 'shrine', tier: 3, kind: 'violetLantern', x: -5.6, z: -13.0, yaw: Math.PI / 2, w: 0.5, d: 0.5 },
  { building: 'shrine', tier: 3, kind: 'violetLantern', x: 5.6, z: -13.0, yaw: -Math.PI / 2, w: 0.5, d: 0.5 },
  { building: 'shrine', tier: 4, kind: 'violetLantern', x: -3.2, z: -3.0, yaw: Math.PI / 2, w: 0.5, d: 0.5 },
  { building: 'shrine', tier: 4, kind: 'violetLantern', x: 3.2, z: -3.0, yaw: -Math.PI / 2, w: 0.5, d: 0.5 },
];

/** Barrels, crates and a bench by the doors (the square's first dressing, before look 5), by building. */
export interface SquareProp {
  building: 'store' | 'tavern' | 'storehouse';
  kind: 'barrel' | 'crate' | 'bench';
  x: number;
  z: number;
  /** A crate's size; the bench and barrels keep theirs. */
  s: number;
  yaw: number;
}
export const SQUARE_PROPS: readonly SquareProp[] = [
  { building: 'store', kind: 'barrel', x: 10.4, z: -0.4, s: 0.95, yaw: 0 },
  { building: 'store', kind: 'barrel', x: 10.6, z: 0.5, s: 0.95, yaw: 0 },
  { building: 'store', kind: 'crate', x: 10.5, z: -8.2, s: 0.8, yaw: 0.3 },
  { building: 'storehouse', kind: 'crate', x: -10.4, z: -0.6, s: 0.9, yaw: -0.2 },
  { building: 'storehouse', kind: 'crate', x: -10.5, z: 0.4, s: 0.6, yaw: 0.5 },
  { building: 'storehouse', kind: 'barrel', x: -10.4, z: -8.4, s: 0.95, yaw: 0 },
  { building: 'tavern', kind: 'bench', x: -7.4, z: 9, s: 2.2, yaw: 0 },
];

type Placed = { id: string; door: { x: number; z: number; facingYawDeg: number } };
/** A town's square as the dressing needs it: its buildings and the well its paths start from. */
type Square = { buildings: readonly Placed[]; well: { x: number; z: number } };

/**
 * The square's dressing in another town (towns 5): `SQUARE_FILL`, `CROWD` and `SQUARE_PROPS` are placed
 * round Hearthwick's buildings, so a town whose store stands elsewhere (Mossford's is south-east, its
 * Alchemist where Hearthwick's Storehouse is) would show stalls before nothing and a barrel in a wall.
 * Each piece keeps its place in its own building's door frame (so far out, so far to one side), turned
 * with the door, and mirrored across the door's line when the path to the well leaves to the other side
 * (Hearthwick's store path runs north-west to the well, Mossford's south-west), so pieces flank the path
 * as they do at home rather than stand on it. A piece whose building the town lacks is dropped.
 * Hearthwick's own come back unchanged.
 */
export function inTown<T extends { building: string }>(pieces: readonly T[], town: Square, at: (p: T) => { x: number; z: number }, put: (p: T, x: number, z: number, yaw: (y: number) => number) => T): T[] {
  const homeSquare = village.village!;
  const home = new Map<string, Placed['door']>(homeSquare.buildings.map((b) => [b.id, b.door]));
  const here = new Map<string, Placed['door']>(town.buildings.map((b) => [b.id, b.door]));
  const DEG = Math.PI / 180;
  // The door's way out (+z turned by its yaw) and its right hand.
  const frame = (d: Placed['door']) => {
    const a = d.facingYawDeg * DEG;
    return { a, fx: Math.sin(a), fz: Math.cos(a), rx: Math.cos(a), rz: -Math.sin(a) };
  };
  const side = (d: Placed['door'], well: { x: number; z: number }) => {
    const f = frame(d);
    return Math.sign((well.x - d.x) * f.rx + (well.z - d.z) * f.rz);
  };
  const out: T[] = [];
  for (const p of pieces) {
    const from = home.get(p.building);
    const to = here.get(p.building);
    if (!from || !to) continue;
    if (from.x === to.x && from.z === to.z && from.facingYawDeg === to.facingYawDeg) {
      out.push(p);
      continue;
    }
    const F = frame(from);
    const T = frame(to);
    const flip = side(from, homeSquare.well) * side(to, town.well) < 0 ? -1 : 1;
    const q = at(p);
    const dx = q.x - from.x;
    const dz = q.z - from.z;
    const out_ = dx * F.fx + dz * F.fz;
    const right = (dx * F.rx + dz * F.rz) * flip;
    // A yaw is measured as the door's is; mirrored, its angle from the door's way out changes sign.
    const yaw = (y: number) => T.a + (y - F.a) * flip;
    out.push(put(p, to.x + out_ * T.fx + right * T.rx, to.z + out_ * T.fz + right * T.rz, yaw));
  }
  return out;
}

/**
 * The square's paths as earth strips from the well (as `buildGround` lays them): to each door, 5 m wide to the
 * shrine and 2.6 to a shop, and 3.2 down to the south gate.
 */
export function squarePaths(town: Square & { buildings: readonly (Placed & { id: string })[] }, h: number): { x1: number; z1: number; w: number }[] {
  const paths = town.buildings.map((b) => {
    const a = (b.door.facingYawDeg * Math.PI) / 180;
    return { x1: b.door.x + Math.sin(a) * 1.5, z1: b.door.z + Math.cos(a) * 1.5, w: b.id === 'shrine' ? 5 : 2.6 };
  });
  paths.push({ x1: 0, z1: h - 1, w: 3.2 });
  return paths;
}

/** Whether a piece of footprint radius r at (x, z) stands on one of the square's paths. */
export function onPath(town: Square, h: number, x: number, z: number, r: number): boolean {
  return squarePaths(town, h).some((q) => {
    const dx = q.x1 - town.well.x;
    const dz = q.z1 - town.well.z;
    const t = Math.max(0, Math.min(1, ((x - town.well.x) * dx + (z - town.well.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (town.well.x + dx * t), z - (town.well.z + dz * t)) <= q.w / 2 + r * 0.8;
  });
}

/**
 * `SQUARE_FILL` in this town, whose palisade is h from the middle. A piece the town's own paths cross is left
 * out (Mossford's Alchemist path runs by the shrine's west lantern at IV); Hearthwick's all stand clear.
 */
export function fillIn(town: Square, h: number): FillPiece[] {
  return inTown(SQUARE_FILL, town, (f) => f, (f, x, z, yaw) => ({ ...f, x, z, yaw: yaw(f.yaw) })).filter((f) => !onPath(town, h, f.x, f.z, Math.hypot(f.w, f.d) / 2));
}

/** `SQUARE_PROPS` in this town. */
export function propsIn(town: Square): SquareProp[] {
  return inTown(SQUARE_PROPS, town, (f) => f, (f, x, z, yaw) => ({ ...f, x, z, yaw: yaw(f.yaw) }));
}
