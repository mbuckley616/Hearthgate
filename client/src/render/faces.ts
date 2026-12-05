import * as THREE from 'three';

/**
 * Faces as a small pixel texture on the head's sphere (the look note's item 2: "eyes, brows, a nose's
 * shadow, a beard or not, drawn as a small pixel texture on the head's front, not as parts"). The
 * figures may not gain parts (twelve more figures cost 22 fps, `docs/look.md`), so the eyes that were
 * two spheres of their own become pixels on the face, and the face's draw stands in for theirs.
 *
 * Built as a DataTexture, not a canvas, so a figure builds the same in the browser and in the node
 * checks (`tests/hero-draws.ts`, `tests/faces.ts`). Drawn on a three SphereGeometry's own UVs: the
 * width goes once round (the head's front, +Z, at a quarter of it), the height pole to pole.
 */
export const FACE_W = 64;
export const FACE_H = 32;
/** The column the face's middle falls on: three's sphere faces +Z at u = 0.25. */
export const FACE_MID = FACE_W / 4;

export interface FaceSpec {
  skin: number;
  /** The iris; the white beside it is drawn only where the eye is two pixels wide. */
  eye: number;
  brow: number;
  lip: number;
  /** A beard's colour, or none. */
  beard?: number;
}

/** Rows from the top of the picture (the crown) down; eyes a little over the sphere's equator, as the old spheres sat. */
const ROW = { brow: 12, eye: 14, nose: 17, mouth: 19 };

export function facePixels(f: FaceSpec): Uint8Array {
  const data = new Uint8Array(FACE_W * FACE_H * 4);
  const put = (x: number, rowFromTop: number, c: number) => {
    const y = FACE_H - 1 - rowFromTop; // a DataTexture's first row is v = 0, the sphere's bottom
    const i = (y * FACE_W + ((x + FACE_W) % FACE_W)) * 4;
    data[i] = (c >> 16) & 255;
    data[i + 1] = (c >> 8) & 255;
    data[i + 2] = c & 255;
    data[i + 3] = 255;
  };
  for (let r = 0; r < FACE_H; r++) for (let x = 0; x < FACE_W; x++) put(x, r, f.skin);
  const shade = scale(f.skin, 0.78);
  const m = FACE_MID;
  for (const side of [-1, 1]) {
    // Eyes four pixels either side of the middle (about 20 degrees round, where the old spheres were):
    // the iris toward the nose, a white outside it, the brow a row over both.
    const iris = m + side * 3 - (side < 0 ? 1 : 0);
    const white = iris + side;
    // Two rows tall: at play's distance a one-pixel eye is lost.
    for (const r of [ROW.eye, ROW.eye + 1]) {
      put(iris, r, f.eye);
      put(white, r, 0xe8e4dc);
    }
    put(iris, ROW.brow, f.brow);
    put(white, ROW.brow, f.brow);
    put(white + side, ROW.brow + 1, f.brow);
  }
  // The nose as its shadow, and the mouth.
  put(m, ROW.nose, shade);
  put(m - 1, ROW.nose + 1, shade);
  if (f.beard !== undefined) {
    // Sideburns down from the ears' line, then a beard round the mouth, narrowing to the chin.
    for (let r = ROW.eye + 1; r < ROW.mouth - 1; r++) for (const side of [-1, 1]) put(m + side * 5 - (side < 0 ? 1 : 0), r, f.beard);
    for (let r = ROW.mouth - 1; r <= ROW.mouth + 3; r++) {
      const half = r <= ROW.mouth ? 5 : 5 - (r - ROW.mouth);
      for (let x = m - half - 1; x <= m + half; x++) put(x, r, f.beard);
    }
  }
  put(m - 1, ROW.mouth, f.lip);
  put(m, ROW.mouth, f.lip);
  return data;
}

function scale(c: number, k: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** A face's texture: nearest filtering, so it reads as pixels, as the style board's faces do. */
export function faceTexture(f: FaceSpec): THREE.DataTexture {
  const tex = new THREE.DataTexture(facePixels(f), FACE_W, FACE_H, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** The colour at a column and a row from the top, for the checks. */
export function pixelAt(data: Uint8Array, x: number, rowFromTop: number): number {
  const i = ((FACE_H - 1 - rowFromTop) * FACE_W + x) * 4;
  return (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
}

export const FACE_ROWS = ROW;

/**
 * A cape's cloth (the look note's item 2: "the class's emblem on it, its folds and a ragged hem in its
 * texture"): the cape card's own colour, folds as columns of shade, a ragged hem cut by alpha, and an
 * emblem sewn on its back. A cape is its own draw already (the view swings it), so its texture costs
 * no draw. Width across the card, height top to hem.
 */
export const CAPE_W = 32;
export const CAPE_H = 64;
export type Emblem = 'leaf' | 'star' | null;

export function capePixels(base: number, emblem: Emblem, mark = 0xffffff): Uint8Array {
  const data = new Uint8Array(CAPE_W * CAPE_H * 4);
  const put = (x: number, rowFromTop: number, c: number, a = 255) => {
    if (x < 0 || x >= CAPE_W || rowFromTop < 0 || rowFromTop >= CAPE_H) return;
    const i = ((CAPE_H - 1 - rowFromTop) * CAPE_W + x) * 4;
    data[i] = (c >> 16) & 255;
    data[i + 1] = (c >> 8) & 255;
    data[i + 2] = c & 255;
    data[i + 3] = a;
  };
  for (let x = 0; x < CAPE_W; x++) {
    // Four folds across, deepening toward the hem; the top gathered darker at the shoulders.
    const fold = Math.cos((2 * Math.PI * 4 * (x + 0.5)) / CAPE_W);
    // A torn hem: each column loses 0 to 4 pixels, from a fixed hash, so every cape tears the same.
    const tear = ((x * 37 + 11) * 2654435761) >>> 0;
    const lost = (tear >>> 13) % 5;
    for (let r = 0; r < CAPE_H; r++) {
      const depth = r / CAPE_H;
      const k = 0.9 + fold * (0.04 + 0.1 * depth) - (r < 2 ? 0.12 : 0);
      if (r >= CAPE_H - lost) put(x, r, base, 0);
      else put(x, r, scale(base, k));
    }
  }
  const mid = CAPE_W / 2;
  if (emblem === 'leaf') {
    // A leaf on its stem, point up, between rows 12 and 30.
    for (let r = 12; r <= 28; r++) {
      const t = (r - 12) / 16;
      const half = Math.round(Math.sin(t * Math.PI) * 5);
      for (let x = mid - half; x < mid + half; x++) put(x, r, mark);
    }
    for (let r = 14; r <= 31; r++) put(r < 29 ? mid - 1 : mid - 1 - (r - 28), r, scale(mark, 0.6));
  } else if (emblem === 'star') {
    // An eight-point star: a cross and a smaller saltire about one centre.
    const cy = 20;
    for (let d = -8; d <= 7; d++) {
      put(mid + d, cy, mark);
      put(mid + d, cy - 1, mark);
      put(mid, cy + d, mark);
      put(mid - 1, cy + d, mark);
    }
    for (let d = -4; d <= 4; d++) {
      put(mid + d, cy + d, mark);
      put(mid - 1 - d, cy + d, mark);
    }
  }
  return data;
}

export function capeTexture(base: number, emblem: Emblem, mark?: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(capePixels(base, emblem, mark), CAPE_W, CAPE_H, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function capeAt(data: Uint8Array, x: number, rowFromTop: number): { colour: number; alpha: number } {
  const i = ((CAPE_H - 1 - rowFromTop) * CAPE_W + x) * 4;
  return { colour: (data[i] << 16) | (data[i + 1] << 8) | data[i + 2], alpha: data[i + 3] };
}
