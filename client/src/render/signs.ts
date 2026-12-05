import * as THREE from 'three';

/**
 * The square's hanging signs (the look note's item 4: "a sack for the store, a mug for the Tavern, a chest for
 * the Storehouse, the ring for the shrine ... the tier as studs on the sign rather than a numeral"): an icon on
 * dark wood a player reads without a word, and a gold stud for each tier along its foot. A DataTexture of a few
 * pixels, not a canvas, so the checks (`tests/village-signs.ts`) can read it in node.
 */
export const SIGN_SIZE = 32;
export type SignIcon = 'sack' | 'mug' | 'chest' | 'ring';

export const SIGN_WOOD = 0x3a2416;
export const SIGN_EDGE = 0x1e120a;
export const SIGN_STUD = 0xe8c050;
/** The row the studs sit on, from the top. */
export const STUD_ROW = 27;

/** Each icon's main colour, for the checks. */
export const ICON_COLOUR: Record<SignIcon, number> = { sack: 0xc8a070, mug: 0xb07a40, chest: 0x8a5a32, ring: 0xa274ff };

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
