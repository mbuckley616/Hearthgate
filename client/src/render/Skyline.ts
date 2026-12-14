import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SEAL_COLOUR, SEAL_EMBER } from '@hearthgate/shared/game/seals';
import { TOWNS, type TownId } from '@hearthgate/shared/game/towns';
import type { SealLight } from '@hearthgate/shared/game/worldSave';

/**
 * The village's skyline (the look note's item 6): over the wall from the square, hills in two violet layers, the
 * castle on its crag with lit windows, the blood moon low and large, a few birds. Six meshes far off, drawn
 * after the sky and before everything else (no depth written, so the square always draws over them), never
 * shadowed and out of the fog, each hazed toward the horizon's colour as the village's day turns. Dressing
 * only. It is the backdrop every town can have, and the castle is the towns note's Hearthgate (towns 8): a sealed
 * gate on the keep's face with the four towns' seals across it, each dark, an ember or full in its town's colour
 * as the player's own progress lights it (`setSeals`), the same from every town.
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
  /** The seals across the gate, on the keep's face toward the square: their height, spacing and size (m, at the castle). */
  seals: { y: 18.2, spacing: 1.9, radius: 0.72, z: 3.8 },
};

/**
 * The castle's mountain, in the castle's own frame (its foot 12 m under the group's origin): a shoulder with a flat
 * top `topRadius` across at `top`, where the keep and towers stand, and a peak behind it toward the far hills
 * whose summit rises past the tallest tower's roof.
 */
export const CRAG = {
  top: 16.5,
  topRadius: 9.8,
  footRadius: 19,
  peak: { x: -14, z: -13, radius: 15, top: 47 },
};

/** A dark seal: cut stone a shade under the gate's. */
const SEAL_DARK = 0x1c1426;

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
export function castleGeometry(): THREE.BufferGeometry {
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
  // The mountain first, so the castle draws over it (no depth is written): a peak behind and to the side that
  // rises past the towers, and before it a flat-topped shoulder the castle stands on. On a cone's apex (until
  // Michael's 7 Dec look) it read as balanced on a point.
  const C = CRAG;
  part(new THREE.ConeGeometry(C.peak.radius, C.peak.top + 12, 7), rock, C.peak.x, (C.peak.top - 12) / 2, C.peak.z);
  part(new THREE.CylinderGeometry(C.topRadius, C.footRadius, C.top + 12, 8), rock, 0, (C.top - 12) / 2, 0);
  part(new THREE.ConeGeometry(9, 22, 6), rock, 11, 0, 5);
  part(new THREE.BoxGeometry(9, 9, 7), wall, 0, C.top + 4.5, 0);
  for (const [tx, tz, th] of [[-5, -3, 14], [5, -3, 12], [-5, 4, 11], [5, 4, 15], [0, 0, 19]] as const) {
    part(new THREE.CylinderGeometry(1.6, 1.8, th, 8), wall, tx, C.top + th / 2, tz);
    part(new THREE.ConeGeometry(2.2, 4, 8), roof, tx, C.top + th + 2, tz);
  }
  // The Hearthgate itself: a dark sealed gate under the windows, its seals drawn over it apart.
  part(new THREE.BoxGeometry(8.6, 3.6, 0.3), 0x120c1a, 0, SKYLINE.seals.y, 3.6);
  for (const [wx, wy] of [[-2.5, 22], [0, 23.5], [2.5, 22], [-5, 26], [5, 25], [0, 31], [-1.2, 20], [1.2, 20]] as const) {
    part(new THREE.BoxGeometry(0.7, 1.1, 0.4), lit, wx, wy, 3.7);
  }
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** The four seals as one geometry of discs in a row, facing the square, in vertex colours `setSeals` rewrites. */
function sealsGeometry(): THREE.BufferGeometry {
  const S = SKYLINE.seals;
  const discs = TOWNS.map((_, i) => {
    const g = new THREE.CircleGeometry(S.radius, 16).toNonIndexed();
    g.translate((i - (TOWNS.length - 1) / 2) * S.spacing, S.y, S.z);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    return g;
  });
  const g = mergeGeometries(discs)!;
  for (const d of discs) d.dispose();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3));
  return g;
}

/** The colour a seal shows: dark stone, the ember every town shares, or its town's own. */
export function sealColour(town: TownId, light: SealLight | null): number {
  return light === 'full' ? SEAL_COLOUR[town] : light === 'ember' ? SEAL_EMBER : SEAL_DARK;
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
  private readonly seals: THREE.Mesh;
  private readonly sealMat: THREE.MeshBasicMaterial;
  private sealKey = '';
  private anyEmber = false;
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
    // Over the castle, unhazed and untoned so a lit seal reads as light against the dusk.
    this.sealMat = basic({ vertexColors: true, toneMapped: false, side: THREE.FrontSide });
    this.seals = add(sealsGeometry(), this.sealMat, -0.79);
    this.seals.position.set(S.castle.x, -4, S.castle.z);
    this.setSeals({});
    this.birds = add(birdsGeometry(), basic({ color: 0x1a1424 }), -0.75);
    this.birds.position.set(0, 30, -40);
  }

  /** Light the seals (towns 8); repainted only when a seal's light changes. */
  setSeals(lights: Partial<Record<TownId, SealLight | null>>): void {
    const key = TOWNS.map((t) => lights[t] ?? '-').join(',');
    if (key === this.sealKey) return;
    this.sealKey = key;
    this.anyEmber = TOWNS.some((t) => lights[t] === 'ember');
    const cols = this.seals.geometry.getAttribute('color') as THREE.BufferAttribute;
    const per = cols.count / TOWNS.length;
    TOWNS.forEach((town, i) => {
      tint.setHex(sealColour(town, lights[town] ?? null));
      for (let v = i * per; v < (i + 1) * per; v++) cols.setXYZ(v, tint.r, tint.g, tint.b);
    });
    cols.needsUpdate = true;
  }

  /** The seals' colours as painted, for tests: one hex a town in `TOWNS` order. */
  sealHexes(): number[] {
    const cols = this.seals.geometry.getAttribute('color') as THREE.BufferAttribute;
    const per = cols.count / TOWNS.length;
    return TOWNS.map((_, i) => tint.setRGB(cols.getX(i * per), cols.getY(i * per), cols.getZ(i * per)).getHex());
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
    // An ember breathes. The four share one material, so while one is an ember a full seal breathes with it, gently.
    this.sealMat.color.setScalar(this.anyEmber ? 0.85 + 0.15 * Math.sin(this.t * 1.7) : 1);
    // The birds wheel slowly over the square's north and beat their wings.
    const a = this.t * 0.06;
    this.birds.position.set(Math.sin(a) * 38, 30 + Math.sin(this.t * 0.4) * 2, -Math.cos(a) * 38 - 20);
    this.birds.rotation.y = -a;
    this.birds.scale.y = 1 + Math.sin(this.t * 6) * 0.5;
  }
}
