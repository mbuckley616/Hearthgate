import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The village's skyline (the look note's item 6): over the wall from the square, hills in two violet layers, the
 * castle on its crag with lit windows, the blood moon low and large, a few birds. Five meshes far off, drawn
 * after the sky and before everything else (no depth written, so the square always draws over them), never
 * shadowed and out of the fog, each hazed toward the horizon's colour as the village's day turns. Dressing
 * only. It is the backdrop every town can have; the towns note's Hearthgate on its crag can become the castle.
 */
export const SKYLINE = {
  farRadius: 128,
  nearRadius: 96,
  /** The castle's crag, north-west past the shrine, and the moon's bearing over the wall (degrees from -z, toward +x). */
  castle: { x: -46, z: -104 },
  moonBearingDeg: 28,
  moonElevationDeg: 11,
  moonRadius: 13,
  moonDistance: 134,
};

/** A band of hills round the village: a ring of quads from below the ground up to a skyline of summed waves. */
function hillRing(radius: number, base: number, rise: number, seed: number): THREE.BufferGeometry {
  const n = 160;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = base + rise * (0.5 + 0.28 * Math.sin(a * 3 + seed) + 0.14 * Math.sin(a * 7 + seed * 2.3) + 0.08 * Math.sin(a * 17 + seed * 0.7));
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    pos.push(x, -12, z, x, h, z);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** The castle on its crag: rock, a keep, towers with roofs and lit windows, one geometry in vertex colours. */
function castleGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const part = (g: THREE.BufferGeometry, colour: number, x: number, y: number, z: number) => {
    const geo = (g.index ? g.toNonIndexed() : g).translate(x, y, z);
    const c = new THREE.Color(colour);
    const n = geo.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute('uv');
    geo.deleteAttribute('normal');
    parts.push(geo);
  };
  const rock = 0x2a1f3a;
  const wall = 0x3a2f4e;
  const roof = 0x24182e;
  const lit = 0xffc070;
  part(new THREE.ConeGeometry(16, 30, 7), rock, 0, 3, 0);
  part(new THREE.ConeGeometry(9, 22, 6), rock, 9, 0, 4);
  part(new THREE.BoxGeometry(9, 9, 7), wall, 0, 21, 0);
  for (const [tx, tz, th] of [[-5, -3, 14], [5, -3, 12], [-5, 4, 11], [5, 4, 15], [0, 0, 19]] as const) {
    part(new THREE.CylinderGeometry(1.6, 1.8, th, 8), wall, tx, 16.5 + th / 2, tz);
    part(new THREE.ConeGeometry(2.2, 4, 8), roof, tx, 16.5 + th + 2, tz);
  }
  for (const [wx, wy] of [[-2.5, 22], [0, 23.5], [2.5, 22], [-5, 26], [5, 25], [0, 31], [-1.2, 20], [1.2, 20]] as const) {
    part(new THREE.BoxGeometry(0.7, 1.1, 0.4), lit, wx, wy, 3.7);
  }
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** A few birds, each a shallow V, wheeling far up together. */
function birdsGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const spots = [[0, 0, 0], [3, 1.2, 2], [-2.5, 0.6, 3], [5, -0.4, -2], [-4, 1.8, -3], [1.5, 2.4, 5]];
  for (const [x, y, z] of spots) {
    pos.push(x - 0.9, y + 0.35, z, x, y, z, x, y - 0.12, z + 0.2);
    pos.push(x, y, z, x + 0.9, y + 0.35, z, x, y - 0.12, z + 0.2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

const haze = new THREE.Color();
const tint = new THREE.Color();

export class Skyline {
  readonly group = new THREE.Group();
  private readonly far: THREE.MeshBasicMaterial;
  private readonly near: THREE.MeshBasicMaterial;
  private readonly castle: THREE.MeshBasicMaterial;
  private readonly moon: THREE.MeshBasicMaterial;
  private readonly birds: THREE.Mesh;
  private t = 0;

  constructor() {
    const basic = (opts: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, side: THREE.DoubleSide, ...opts });
    this.far = basic({ color: 0x5a4878 });
    this.near = basic({ color: 0x3a2c52 });
    this.castle = basic({ vertexColors: true });
    this.moon = basic({ color: 0xd8543a, transparent: true, toneMapped: false });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = order;
      m.castShadow = m.receiveShadow = false;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    };
    // The sky is -1: the moon over it, the far hills over the moon, then the near hills, then the castle.
    const S = SKYLINE;
    const b = (S.moonBearingDeg * Math.PI) / 180;
    const e = (S.moonElevationDeg * Math.PI) / 180;
    const moon = add(new THREE.CircleGeometry(S.moonRadius, 40), this.moon, -0.95);
    moon.position.set(Math.sin(b) * Math.cos(e) * S.moonDistance, Math.sin(e) * S.moonDistance, -Math.cos(b) * Math.cos(e) * S.moonDistance);
    moon.lookAt(0, moon.position.y, 0);
    add(hillRing(S.farRadius, 10, 22, 1.3), this.far, -0.9);
    add(hillRing(S.nearRadius, 2, 12, 4.1), this.near, -0.85);
    add(castleGeometry(), this.castle, -0.8).position.set(S.castle.x, -4, S.castle.z);
    this.birds = add(birdsGeometry(), basic({ color: 0x1a1424 }), -0.75);
    this.birds.position.set(0, 30, -40);
  }

  /**
   * The day's colours: each layer hazed toward the horizon, the far most; the castle a silhouette, its windows
   * lit as the night comes; the moon rising out of the afternoon haze. `dark` is 0 in the afternoon, 1 at night.
   */
  update(dt: number, horizon: number, dark: number): void {
    this.t += dt;
    haze.setHex(horizon);
    this.far.color.setHex(0x5a4878).lerp(haze, 0.55 - 0.25 * dark);
    this.near.color.setHex(0x3a2c52).lerp(haze, 0.35 - 0.2 * dark);
    tint.setRGB(0.55, 0.5, 0.6).lerp(haze, 0.3 * (1 - dark));
    this.castle.color.copy(tint).lerp(new THREE.Color(1, 1, 1), dark);
    this.moon.opacity = Math.min(1, Math.max(0, dark * 1.6 - 0.15));
    // The birds wheel slowly over the square's north and beat their wings.
    const a = this.t * 0.06;
    this.birds.position.set(Math.sin(a) * 38, 30 + Math.sin(this.t * 0.4) * 2, -Math.cos(a) * 38 - 20);
    this.birds.rotation.y = -a;
    this.birds.scale.y = 1 + Math.sin(this.t * 6) * 0.5;
  }
}
