import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tuning } from '@hearthgate/shared/config/tuning';
import { dungeonTypeOf } from '@hearthgate/shared/level/dungeonTypes';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import type { BoxCollider } from '@hearthgate/shared/level/geometry';
import { DOOR_H, type Side } from '@hearthgate/shared/level/kit';

/**
 * The Warrens as a cave, not the Crypt's dressed stone in brown (Michael, Playtests tab, 7 Dec,
 * `?jump=warrens-cave`: "No. They look pretty similar to me."). Walls are lumpy rock with no courses,
 * pillars are rock columns that flare into floor and roof, doorways are a mine's timber shoring
 * instead of arches, the floor is trodden earth and stones, and there is no vault overhead. Drawn
 * only: every collider stays where it was, and no rock surface ever comes inside one by more than
 * `CAVE_BULGE`, so nothing the fight does changes.
 */

/** How far a wall's rock bulges out of or sinks into its collider's face, metres. */
export const CAVE_BULGE = 0.2;
/** Metres of rock to one repeat of its texture. */
export const ROCK_TILE = 3;
/** A wall's rock lies flat this close to the box's edges, so neighbouring faces meet with no crack. */
export const CAVE_EDGE = 0.35;

/** A Warrens floor (a random one or the Saltmarsh) is a cave, unless the panel switches caves off. */
export function isCave(spec: Pick<FloorSpec, 'type' | 'road'>): boolean {
  return tuning.dungeonLook.caves && !spec.road && dungeonTypeOf(spec) === 'goblinWarrens';
}

/** A small deterministic hash (every browser draws the same rock); 0 to 1. */
function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise on a lattice, -1 to 1: smooth lumps a lattice cell across. */
function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const fz = smooth(z - zi);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  const x00 = lerp(c(0, 0, 0), c(1, 0, 0), fx);
  const x10 = lerp(c(0, 1, 0), c(1, 1, 0), fx);
  const x01 = lerp(c(0, 0, 1), c(1, 0, 1), fx);
  const x11 = lerp(c(0, 1, 1), c(1, 1, 1), fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1;
}

/** Rock's lumps: a big swell and a smaller knobble on it, -1 to 1. */
export function rockNoise(x: number, y: number, z: number): number {
  return noise3(x / 1.6, y / 1.6, z / 1.6) * 0.7 + noise3(x / 0.55 + 17, y / 0.55, z / 0.55) * 0.3;
}

/**
 * A wall block as rock: the box at `centre`, its faces broken into lumps along their normals by
 * world position (so two blocks side by side are not the same rock), flat at every edge so it meets
 * its neighbours, and its top heaved up and down as broken rock.
 */
export function caveWallGeometry(w: number, h: number, d: number, centre: { x: number; y: number; z: number }): THREE.BufferGeometry {
  const seg = (n: number) => Math.max(1, Math.ceil(n / 0.6));
  const geo = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const half = [w / 2, h / 2, d / 2];
  // How far a point lies from its face's nearest edge, as a 0..1 fade over CAVE_EDGE.
  const fade = (v: number[], axis: number) => {
    let m = Infinity;
    for (let a = 0; a < 3; a++) if (a !== axis) m = Math.min(m, half[a] - Math.abs(v[a]));
    return smooth(Math.min(1, Math.max(0, m / CAVE_EDGE)));
  };
  for (let i = 0; i < pos.count; i++) {
    const v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const n = [nor.getX(i), nor.getY(i), nor.getZ(i)];
    const axis = Math.abs(n[0]) > 0.5 ? 0 : Math.abs(n[1]) > 0.5 ? 1 : 2;
    // The rock laid by the world, a repeat every ROCK_TILE metres, so blocks side by side run on.
    const wx = centre.x + v[0];
    const wy = centre.y + v[1];
    const wz = centre.z + v[2];
    const [u, t] = axis === 0 ? [wz, wy] : axis === 1 ? [wx, wz] : [wx, wy];
    uv.setXY(i, u / ROCK_TILE, t / ROCK_TILE);
    // The underside sits on the floor and is never seen.
    if (axis === 1 && n[1] < 0) continue;
    const k = fade(v, axis);
    if (k === 0) continue;
    const r = rockNoise(wx, wy, wz);
    v[axis] += n[axis] * r * CAVE_BULGE * (axis === 1 ? 1.5 : 1) * k;
    pos.setXYZ(i, v[0], v[1], v[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A rock column's radius at height fraction `t` (0 floor, 1 roof) and turn `a`, never under `r`. */
export function columnRadius(r: number, t: number, a: number, seed: number): number {
  const flare = t < 0.22 ? (1 - t / 0.22) ** 2 * 0.55 : t > 0.8 ? ((t - 0.8) / 0.2) ** 2 * 0.4 : 0;
  const lump = (rockNoise(Math.cos(a) * 1.4 + seed, t * 5, Math.sin(a) * 1.4) + 1) / 2;
  return r * (1.02 + flare + lump * 0.16);
}

/** A pillar as a rock column, a stalagmite grown into the roof; at least its collider's radius everywhere. */
export function caveColumnGeometry(r: number, h: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(r, r, h, 14, Math.max(4, Math.round(h / 0.5)));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((2 * Math.PI * r) / ROCK_TILE)), (uv.getY(i) * h) / ROCK_TILE);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const rad = Math.hypot(x, z);
    if (rad < 1e-6) continue;
    const t = pos.getY(i) / h + 0.5;
    const a = Math.atan2(z, x);
    const k = columnRadius(r, t, a, seed) / rad;
    pos.setXYZ(i, x * k, pos.getY(i) + h / 2, z * k);
  }
  for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < 1e-6) pos.setY(i, pos.getY(i) + h / 2);
  geo.computeVertexNormals();
  return geo;
}

/** A timber post's and beam's thickness, metres. */
export const TIMBER = 0.3;

/**
 * A mine's shoring in a doorway, in place of the Crypt's arch: two posts against the jambs (never
 * in the way, the 4 m opening stays 4 m) and a beam under the lintel, on the room's face.
 */
export function timberFrameGeometry(lintel: BoxCollider, side: Side): THREE.BufferGeometry {
  const ns = side === 'n' || side === 's';
  const a0 = ns ? lintel.min.x : lintel.min.z;
  const a1 = ns ? lintel.max.x : lintel.max.z;
  const half = (a1 - a0) / 2;
  const mid = (a0 + a1) / 2;
  const spring = lintel.min.y;
  const face = side === 'n' ? lintel.max.z : side === 's' ? lintel.min.z : side === 'w' ? lintel.max.x : lintel.min.x;
  const into = side === 'n' || side === 'w' ? 1 : -1;
  const off = face + into * (TIMBER / 2);
  const floor = spring - DOOR_H;
  const parts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1]) parts.push(new THREE.BoxGeometry(TIMBER, DOOR_H, TIMBER).translate(sgn * (half + TIMBER / 2), floor + DOOR_H / 2, 0));
  // The beam rests on the posts, a little long either side, and tilted a touch: hand-cut, not dressed.
  const beam = new THREE.BoxGeometry(half * 2 + TIMBER * 3, TIMBER, TIMBER);
  beam.rotateZ(0.025);
  parts.push(beam.translate(0, spring + TIMBER / 2, 0));
  const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x)), false)!;
  if (!ns) g.rotateY(Math.PI / 2);
  if (ns) g.translate(mid, 0, off);
  else g.translate(off, 0, mid);
  return g;
}

/** Small deterministic PRNG for the textures. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function texture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Rock with no courses: broken faces of every size in grey-brown, dark cracks between some, strata
 * streaks across; or trodden earth with stones half sunk in it. A colour map and a bump map each,
 * 3 m (rock) or 4 m (earth) a repeat, tiling at the canvas's edges.
 */
export function caveTextures(kind: 'rock' | 'earth'): { map: THREE.Texture; bump: THREE.Texture } {
  const size = 512;
  const color = document.createElement('canvas');
  const bump = document.createElement('canvas');
  color.width = color.height = bump.width = bump.height = size;
  const cg = color.getContext('2d')!;
  const bg = bump.getContext('2d')!;
  const rand = rng(kind === 'rock' ? 31 : 47);
  const rock = kind === 'rock';
  cg.fillStyle = rock ? 'rgb(96,88,80)' : 'rgb(104,86,66)';
  cg.fillRect(0, 0, size, size);
  bg.fillStyle = 'rgb(120,120,120)';
  bg.fillRect(0, 0, size, size);
  // Draw each shape at every wrap of the tile, so the repeat has no seam.
  const wrap = (x: number, y: number, r: number, f: (x: number, y: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) f(x + dx, y + dy);
  };
  const blob = (g: CanvasRenderingContext2D, x: number, y: number, r: number, sides: number, turn: number, squash: number) => {
    g.beginPath();
    for (let k = 0; k < sides; k++) {
      const a = turn + (k / sides) * Math.PI * 2;
      const rr = r * (0.7 + rand() * 0.3);
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * squash);
    }
    g.closePath();
    g.fill();
  };
  // Broken faces (rock) or stones (earth): irregular polygons, lit tops and dark undersides in the bump.
  const count = rock ? 160 : 120;
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = rock ? 14 + rand() * 46 : 5 + rand() * 16;
    const sides = 5 + Math.floor(rand() * 4);
    const turn = rand() * Math.PI;
    const squash = rock ? 0.55 + rand() * 0.4 : 0.7 + rand() * 0.3;
    const v = rock ? 70 + rand() * 60 : 90 + rand() * 50;
    const tint = rock ? [v, v * 0.93, v * 0.85] : [v * 0.95, v * 0.92, v * 0.86];
    const h = rock ? 100 + rand() * 120 : 170 + rand() * 70;
    wrap(x, y, r, (px, py) => {
      cg.fillStyle = `rgb(${tint.map(Math.round).join(',')})`;
      blob(cg, px, py, r, sides, turn, squash);
      bg.fillStyle = `rgb(${Math.round(h)},${Math.round(h)},${Math.round(h)})`;
      blob(bg, px, py, r * 0.92, sides, turn, squash);
    });
  }
  if (rock) {
    // Strata: faint streaks along the wall, and cracks that wander down it.
    for (let i = 0; i < 14; i++) {
      const y = rand() * size;
      cg.strokeStyle = `rgba(${rand() > 0.5 ? '160,140,110' : '30,24,18'},${0.12 + rand() * 0.12})`;
      cg.lineWidth = 2 + rand() * 5;
      cg.beginPath();
      for (let x = -10; x <= size + 10; x += 32) cg.lineTo(x, y + Math.sin(x / 60 + i) * 6);
      cg.stroke();
    }
    for (let i = 0; i < 22; i++) {
      let x = rand() * size;
      let y = rand() * size;
      cg.strokeStyle = 'rgba(14,10,8,0.75)';
      bg.strokeStyle = 'rgb(10,10,10)';
      cg.lineWidth = bg.lineWidth = 1.5 + rand() * 2;
      cg.beginPath();
      bg.beginPath();
      cg.moveTo(x, y);
      bg.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rand() - 0.5) * 40;
        y += 10 + rand() * 25;
        cg.lineTo(x, y);
        bg.lineTo(x, y);
      }
      cg.stroke();
      bg.stroke();
    }
  }
  // Grit, so nothing reads as plastic.
  for (let i = 0; i < 12000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * 0.16;
    cg.fillStyle = rand() > 0.5 ? `rgba(230,210,180,${a})` : `rgba(0,0,0,${a * 1.4})`;
    cg.fillRect(x, y, 2, 2);
    bg.fillStyle = `rgba(0,0,0,${a})`;
    bg.fillRect(x, y, 2, 2);
  }
  return { map: texture(color, true), bump: texture(bump, false) };
}

/** The shoring's wood: dark, rough, a goblin's. */
export const TIMBER_COLOUR = 0x4e3622;
