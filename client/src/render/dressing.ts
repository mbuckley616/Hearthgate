import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { FloorLayout, PieceInfo } from '@hearthgate/shared/level/floor';

/**
 * Each dungeon's one dressing (Michael, 4 Dec, A on "Dungeons that look different": "plus one
 * dressing each"), on top of its stone and light (`tuning.dungeonLook`). Purely the browser's: nothing
 * here collides or is stepped, so the sim and the parity hashes never see it. Flat ones (moss,
 * puddles, embers) lie on a room's open floor, where enemies may stand; upright ones (candles,
 * skulls, crystals) sit in a room's inner corners, away from doorways, pillars and fires. Each kind
 * is merged into one mesh a material, so a floor's dressing costs a draw or two.
 */
export type DressingKind = 'skulls' | 'candles' | 'moss' | 'puddles' | 'embers' | 'crystals';

const KIND: Record<string, DressingKind> = {
  hauntedCrypt: 'skulls',
  oldCellar: 'candles',
  mossgate: 'moss',
  saltmarsh: 'puddles',
  goblinWarrens: 'puddles',
  emberhall: 'embers',
  hollowCrown: 'crystals',
};

const FLAT: ReadonlySet<DressingKind> = new Set(['moss', 'puddles', 'embers']);

export function dressingKind(lookKey: string | null): DressingKind | null {
  return lookKey && tuning.dungeonLook.dressing ? (KIND[lookKey] ?? null) : null;
}

export interface DressingSpot {
  x: number;
  y: number;
  z: number;
  /** Turn about the vertical, radians. */
  turn: number;
  size: number;
}

/** A small deterministic hash, so every browser dresses a floor alike (the sim's rng is not ours to draw on). */
function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const CORNER_INSET = 0.7;
const CLEAR = 1.3;

function cornerClear(p: PieceInfo, x: number, z: number): boolean {
  if (p.doors.some((d) => Math.hypot(d.x - x, d.z - z) < 2.2)) return false;
  if (p.pillars.some((pl) => Math.hypot(pl.x - x, pl.z - z) < pl.radius + CLEAR)) return false;
  if (p.braziers.some((b) => Math.hypot(b.x - x, b.z - z) < CLEAR)) return false;
  if (p.rings.some((r) => Math.hypot(r.x - x, r.z - z) < 2.5)) return false;
  if (p.blocks.some((b) => x > b.minX - 0.5 && x < b.maxX + 0.5 && z > b.minZ - 0.5 && z < b.maxZ + 0.5)) return false;
  if (p.elbow && Math.hypot(p.elbow.x - x, p.elbow.z - z) < CLEAR) return false;
  return true;
}

/** Where a floor's dressing goes: up to `dressingPerRoom` in each flat piece with room inside it. */
export function dressingSpots(layout: Pick<FloorLayout, 'pieces'>, kind: DressingKind): DressingSpot[] {
  const per = Math.max(0, Math.round(tuning.dungeonLook.dressingPerRoom));
  const out: DressingSpot[] = [];
  for (const p of layout.pieces) {
    if (p.ramp || per === 0) continue;
    const { inner } = p;
    if (inner.maxX - inner.minX < 3 || inner.maxZ - inner.minZ < 3) continue;
    const r = (i: number) => hash(p.id + 1, i);
    if (FLAT.has(kind)) {
      // Open floor: the spots enemies appear on, a few taken in a seeded order, nudged off the exact point.
      const spots = p.spots.length ? p.spots : [{ x: (inner.minX + inner.maxX) / 2, z: (inner.minZ + inner.maxZ) / 2 }];
      const n = Math.min(per, spots.length);
      const start = Math.floor(r(0) * spots.length);
      for (let i = 0; i < n; i++) {
        const s = spots[(start + i * 3) % spots.length];
        out.push({ x: s.x + (r(i + 10) - 0.5) * 1.2, y: p.y, z: s.z + (r(i + 20) - 0.5) * 1.2, turn: r(i + 30) * Math.PI * 2, size: 0.7 + r(i + 40) * 0.8 });
      }
    } else {
      const corners = [
        [inner.minX + CORNER_INSET, inner.minZ + CORNER_INSET],
        [inner.maxX - CORNER_INSET, inner.minZ + CORNER_INSET],
        [inner.maxX - CORNER_INSET, inner.maxZ - CORNER_INSET],
        [inner.minX + CORNER_INSET, inner.maxZ - CORNER_INSET],
      ].filter(([x, z]) => cornerClear(p, x, z));
      const start = Math.floor(r(0) * 4);
      for (let i = 0; i < Math.min(per, corners.length); i++) {
        const [x, z] = corners[(start + i) % corners.length];
        out.push({ x, y: p.y, z, turn: r(i + 30) * Math.PI * 2, size: 0.85 + r(i + 40) * 0.4 });
      }
    }
  }
  return out;
}

/** One piece of dressing as geometry by material slot, at the origin. */
function parts(kind: DressingKind, seed: number): THREE.BufferGeometry[][] {
  const flat = (g: THREE.BufferGeometry, sx: number, sz: number, y: number) => g.rotateX(-Math.PI / 2).scale(sx, 1, sz).translate(0, y, 0);
  switch (kind) {
    case 'puddles':
      return [[flat(new THREE.CircleGeometry(0.6, 16), 1.4, 0.8, 0.015)], []];
    case 'moss':
      return [[flat(new THREE.CircleGeometry(0.55, 12), 1.3, 1, 0.012), flat(new THREE.CircleGeometry(0.3, 10), 1, 1, 0.014).translate(0.6, 0, 0.35)], []];
    case 'embers': {
      // A crack of three glowing slivers, zigzagging.
      const a = flat(new THREE.PlaneGeometry(0.09, 0.9), 1, 1, 0.018);
      const b = flat(new THREE.PlaneGeometry(0.07, 0.7), 1, 1, 0.018).rotateY(0.9).translate(0.28, 0, 0.6);
      const c = flat(new THREE.PlaneGeometry(0.06, 0.6), 1, 1, 0.018).rotateY(-0.7).translate(-0.22, 0, -0.55);
      return [[a, b, c], []];
    }
    case 'crystals': {
      const out: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 4; i++) {
        const h = 0.35 + hash(seed, i) * 0.6;
        const g = new THREE.ConeGeometry(0.07 + hash(seed, i + 5) * 0.05, h, 5).translate(0, h / 2, 0);
        g.rotateZ((hash(seed, i + 9) - 0.5) * 0.7).rotateY(i * 1.6).translate(Math.cos(i * 1.6) * 0.15, 0, Math.sin(i * 1.6) * 0.15);
        out.push(g);
      }
      return [out, []];
    }
    case 'candles': {
      const wax: THREE.BufferGeometry[] = [];
      const fire: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 5; i++) {
        const r = hash(seed, i);
        const h = 0.12 + r * 0.28;
        const x = Math.cos(i * 2.4 + seed) * (0.08 + r * 0.14);
        const z = Math.sin(i * 2.4 + seed) * (0.08 + r * 0.1);
        wax.push(new THREE.CylinderGeometry(0.035, 0.04, h, 8).translate(x, h / 2, z));
        fire.push(new THREE.ConeGeometry(0.022, 0.07, 6).translate(x, h + 0.04, z));
      }
      return [wax, fire];
    }
    case 'skulls': {
      const bone: THREE.BufferGeometry[] = [];
      const dark: THREE.BufferGeometry[] = [];
      // A small heap: two or three skulls and a long bone.
      const n = 2 + Math.floor(hash(seed, 1) * 2);
      for (let i = 0; i < n; i++) {
        const ox = Math.cos(i * 2.2) * 0.18;
        const oz = Math.sin(i * 2.2) * 0.18;
        const turn = i * 1.9 + seed;
        bone.push(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 0.9, 1.15).translate(0, 0.12, 0).rotateY(turn).translate(ox, 0, oz));
        bone.push(new THREE.BoxGeometry(0.15, 0.06, 0.12).translate(0, 0.03, 0.06).rotateY(turn).translate(ox, 0, oz));
        for (const side of [-1, 1]) dark.push(new THREE.SphereGeometry(0.035, 6, 4).translate(side * 0.05, 0.13, 0.12).rotateY(turn).translate(ox, 0, oz));
      }
      bone.push(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6).rotateZ(Math.PI / 2).rotateY(seed).translate(0, 0.04, -0.15));
      return [bone, dark];
    }
  }
}

function materials(kind: DressingKind): [THREE.Material, THREE.Material] {
  const decal = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  switch (kind) {
    case 'puddles':
      return [new THREE.MeshStandardMaterial({ color: 0x16140e, roughness: 0.08, metalness: 0.4, ...decal }), new THREE.MeshBasicMaterial()];
    case 'moss':
      return [new THREE.MeshStandardMaterial({ color: 0x3e5e24, roughness: 1, ...decal }), new THREE.MeshBasicMaterial()];
    case 'embers':
      return [new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a14).multiplyScalar(2.5), toneMapped: false, ...decal }), new THREE.MeshBasicMaterial()];
    case 'crystals':
      return [new THREE.MeshStandardMaterial({ color: 0xc6dcff, emissive: 0x4a6cff, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.1, flatShading: true }), new THREE.MeshBasicMaterial()];
    case 'candles':
      return [new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6 }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(4), toneMapped: false })];
    case 'skulls':
      return [new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.8 }), new THREE.MeshBasicMaterial({ color: 0x0a0608 })];
  }
}

/** The floor's dressing: one mesh a material (at most two), or an empty group when it has none. */
export function buildDressing(layout: Pick<FloorLayout, 'pieces'>, lookKey: string | null): THREE.Group {
  const group = new THREE.Group();
  group.name = 'dressing';
  const kind = dressingKind(lookKey);
  if (!kind) return group;
  const spots = dressingSpots(layout, kind);
  if (!spots.length) return group;
  const slots: THREE.BufferGeometry[][] = [[], []];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  spots.forEach((s, i) => {
    m.compose(new THREE.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(up, s.turn), new THREE.Vector3(s.size, s.size, s.size));
    parts(kind, i + 1).forEach((geos, slot) => {
      // Every part non-indexed, so circles, planes and solids merge into one geometry.
      for (const g of geos) slots[slot].push((g.index ? g.toNonIndexed() : g).applyMatrix4(m));
    });
  });
  const mats = materials(kind);
  slots.forEach((geos, slot) => {
    if (!geos.length) return;
    for (const g of geos) for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    const merged = mergeGeometries(geos, false);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mats[slot]);
    mesh.receiveShadow = FLAT.has(kind);
    group.add(mesh);
  });
  return group;
}
