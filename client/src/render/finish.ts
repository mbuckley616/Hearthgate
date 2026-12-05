import * as THREE from 'three';

/**
 * Materials that read apart (the look note's item 2: "plate with a bright edge, cloth matte, leather
 * dark; each drawn in pixel clusters in the textures rather than by more geometry"). A finish is a small
 * grey map the material's own colour is multiplied by, so one texture serves every steel, every cloth
 * and every hide whatever its colour; the colour is lifted by the map's mean (`finishLift`), so a part
 * keeps its old brightness on average and only the pattern is new. Only a map is added, never a
 * material or a part, so a merged figure draws what it did.
 *
 * Plate's bright edge is drawn along the rows, not the columns: a cylinder's UVs run once round it, so a
 * bright column would be a stripe down the seam, while bright rows light every rim (a pauldron's lip, a
 * greave's top, a breastplate's collar and hem) and every box's top and bottom edge.
 */
export const FINISH_SIZE = 16;
export type Finish = 'plate' | 'cloth' | 'leather';

/** A fixed hash of a pixel, so every figure's plate is scratched the same in the browser and the checks. */
function hash(x: number, y: number, salt: number): number {
  return (((x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)) >>> 0) % 1000;
}

export function finishPixels(kind: Finish): Uint8Array {
  const n = FINISH_SIZE;
  const data = new Uint8Array(n * n * 4);
  const put = (x: number, y: number, v: number) => {
    const i = (y * n + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, Math.round(v)));
    data[i + 3] = 255;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (kind === 'plate') {
        // The rim: the outer rows at full, the next a step down, then the polished face with a few
        // dents and scratches as two-pixel clusters a third darker.
        const rim = Math.min(y, n - 1 - y);
        let v = rim === 0 ? 255 : rim === 1 ? 225 : 190;
        if (rim > 1 && hash(x >> 1, y, 1) < 90) v = 140;
        put(x, y, v);
      } else if (kind === 'cloth') {
        // A plain weave: alternate threads a shade apart, a heavier thread every fourth row and column.
        let v = (x + y) % 2 === 0 ? 238 : 226;
        if (y % 4 === 0 || x % 4 === 0) v -= 14;
        put(x, y, v);
      } else {
        // Leather: a dark grain of 2x2 patches, a few scuffs a shade lighter, and a stitch line across.
        const cell = hash(x >> 1, y >> 1, 2);
        let v = cell < 300 ? 150 : cell > 900 ? 235 : 200;
        if (y === 3 && x % 3 !== 2) v = 120;
        put(x, y, v);
      }
    }
  return data;
}

/** The map's mean, as a share of full: what the colour is divided by so the part keeps its brightness. */
export function finishMean(kind: Finish): number {
  const d = finishPixels(kind);
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i];
  return sum / (d.length / 4) / 255;
}

const textures = new Map<Finish, THREE.DataTexture>();

/** One texture a finish, shared by every palette: nearest filtering, so it reads as pixels. */
export function finishTexture(kind: Finish): THREE.DataTexture {
  let tex = textures.get(kind);
  if (tex) return tex;
  tex = new THREE.DataTexture(finishPixels(kind), FINISH_SIZE, FINISH_SIZE, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  // A multiplier, not a colour: read as linear numbers so the mean lift below is exact.
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  textures.set(kind, tex);
  return tex;
}

/**
 * Give a material its finish: the map, its colour lifted by the map's mean, and cloth made matte.
 * A material that already has a map (a face, a cape's cloth, mail's rings) keeps its own.
 */
export function applyFinish(m: THREE.MeshStandardMaterial, kind: Finish): THREE.MeshStandardMaterial {
  if (m.map) return m;
  m.map = finishTexture(kind);
  m.color.multiplyScalar(1 / finishMean(kind));
  if (kind === 'cloth') m.roughness = 1;
  return m;
}
