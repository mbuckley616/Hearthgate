import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** What closes a road's ambush (towns.md, "The road"): a fallen tree or an overturned cart, not a portcullis. */
export type Blockade = 'tree' | 'cart';

/**
 * Which blockade a shut way gets: by its room and side, so every browser draws the same one and the two
 * ways out of one clearing tend to differ. Only the look: the collider is the gate's as below ground.
 */
export function blockadeFor(gateId: string): Blockade {
  let h = 0;
  for (let i = 0; i < gateId.length; i++) h = (Math.imul(h, 31) + gateId.charCodeAt(i)) | 0;
  return (h >>> 0) % 3 === 0 ? 'cart' : 'tree';
}

/**
 * A blockade across a doorway `len` long, lying along x (or z), centred on its group's origin at the
 * ground; built once. Low enough to read as a thing in the way, longer than the doorway so it meets the
 * walls on either side.
 */
export function buildBlockade(kind: Blockade, len: number, alongX: boolean, bark: THREE.Material, leaves: THREE.Material, wood: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const span = len + 0.8;
  if (kind === 'tree') {
    // The trunk on its side, a root plate at one end and a crown of leaves spilling past the other.
    const r = 0.45;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, span, 9), bark);
    trunk.rotation.z = Math.PI / 2;
    trunk.position.y = r;
    g.add(trunk);
    const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 9), bark);
    roots.rotation.z = Math.PI / 2;
    roots.position.set(-span / 2, 0.95, 0);
    g.add(roots);
    [
      [span / 2 + 0.2, 1.1, 0.3, 1.1],
      [span / 2 - 0.6, 0.95, -0.5, 0.9],
      [span / 2 - 0.3, 1.3, 0.6, 0.8],
    ].forEach(([x, y, z, s]) => {
      const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaves);
      tuft.position.set(x, y, z);
      g.add(tuft);
    });
    // Two snapped branches standing up from the trunk, so it reads as a tree and not a log.
    [
      [-0.6, 0.35],
      [0.9, -0.4],
    ].forEach(([x, lean]) => {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.1, 6), bark);
      branch.position.set(x, r * 2 + 0.4, 0);
      branch.rotation.x = lean;
      g.add(branch);
    });
  } else {
    // The cart on its side: its bed standing as a wall of planks, a wheel up in the air, one under it.
    const bed = new THREE.Mesh(new THREE.BoxGeometry(span, 1.3, 0.35), wood);
    bed.position.set(0, 0.65, 0);
    bed.rotation.x = 0.12;
    g.add(bed);
    for (const x of [-span / 4, span / 4]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 12), bark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.75, 0.3);
      g.add(wheel);
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.0), wood);
    shaft.position.set(span / 2 - 0.3, 0.15, -0.9);
    shaft.rotation.y = 0.4;
    g.add(shaft);
    for (const [x, z] of [[-1.0, -0.7], [0.6, -0.8]]) {
      const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), bark);
      sack.position.set(x, 0.3, z);
      g.add(sack);
    }
  }
  if (!alongX) g.rotation.y = Math.PI / 2;
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

/** One straight run of a road's dirt track, at its piece's ground height. */
export interface TrackRun {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y: number;
}

interface TrackPiece {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  y: number;
  doors: readonly { x: number; z: number; side: 'n' | 's' | 'e' | 'w'; open: boolean }[];
}

/**
 * The dirt track worn along a road (towns 3), piece by piece, so it meets itself at every doorway: a
 * straight or a clearing door to door (a clearing's ways are offset so the track crosses it on the slant
 * its trees stand clear of), a bend round its elbow, and the gate, the camp and the gatehouse from their
 * one way in to their middle (the camp's fire).
 */
export function roadTrack(pieces: readonly TrackPiece[]): TrackRun[] {
  const out: TrackRun[] = [];
  for (const p of pieces) {
    const doors = p.doors.filter((d) => d.open);
    const y = p.y;
    if (doors.length === 2) {
      const [a, b] = doors;
      const ns = (s: string) => s === 'n' || s === 's';
      if (ns(a.side) !== ns(b.side)) {
        // A bend: each way runs straight in until the two meet.
        const elbow = ns(a.side) ? { x: a.x, z: b.z } : { x: b.x, z: a.z };
        out.push({ ax: a.x, az: a.z, bx: elbow.x, bz: elbow.z, y }, { ax: elbow.x, az: elbow.z, bx: b.x, bz: b.z, y });
      } else out.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, y });
      continue;
    }
    const cx = (p.bounds.minX + p.bounds.maxX) / 2;
    const cz = (p.bounds.minZ + p.bounds.maxZ) / 2;
    for (const d of doors) out.push({ ax: d.x, az: d.z, bx: cx, bz: cz, y });
  }
  return out;
}

/** The track's runs as one flat mesh just over the ground, `width` wide, each run overlapping the next at its ends. */
export function buildTrack(runs: readonly TrackRun[], width: number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [];
  const index: number[] = [];
  for (const r of runs) {
    const dx = r.bx - r.ax;
    const dz = r.bz - r.az;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    // Half the width past each end, so a bend's elbow and a doorway's seam are covered.
    const h = width / 2;
    const ax = r.ax - ux * h;
    const az = r.az - uz * h;
    const bx = r.bx + ux * h;
    const bz = r.bz + uz * h;
    const nx = -uz * h;
    const nz = ux * h;
    const y = r.y + 0.02;
    const base = pos.length / 3;
    pos.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // Normals face whichever way the winding gave; a track is seen from above only, so draw both sides.
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** A tree standing beyond a road's walls: where, how big, and its ground height. */
export interface LineTree {
  x: number;
  z: number;
  y: number;
  scale: number;
}

/**
 * The tree line along a road (towns 3): trees every few metres just beyond each wall, on whichever side is
 * outside every piece, so the road runs through woods rather than between bare walls. Spacing and size
 * jitter from the position alone, so every browser grows the same wood.
 */
export function treeLine(walls: readonly { min: { x: number; z: number }; max: { x: number; z: number } }[], pieces: readonly TrackPiece[], spacing = 3.5, back = 2.2): LineTree[] {
  const inside = (x: number, z: number) => pieces.some((p) => x > p.bounds.minX - 0.5 && x < p.bounds.maxX + 0.5 && z > p.bounds.minZ - 0.5 && z < p.bounds.maxZ + 0.5);
  const jitter = (x: number, z: number) => {
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return h - Math.floor(h);
  };
  const out: LineTree[] = [];
  const taken = new Set<string>();
  for (const w of walls) {
    const alongX = w.max.x - w.min.x >= w.max.z - w.min.z;
    const len = alongX ? w.max.x - w.min.x : w.max.z - w.min.z;
    const n = Math.max(1, Math.round(len / spacing));
    const mid = alongX ? (w.min.z + w.max.z) / 2 : (w.min.x + w.max.x) / 2;
    for (let i = 0; i < n; i++) {
      const t = (alongX ? w.min.x : w.min.z) + ((i + 0.5) * len) / n;
      for (const sgn of [-1, 1]) {
        const j = jitter(t, mid + sgn);
        const off = mid + sgn * (back + j * 1.6);
        const x = alongX ? t + (j - 0.5) : off;
        const z = alongX ? off : t + (j - 0.5);
        if (inside(x, z)) continue;
        const key = `${Math.round(x / 2)},${Math.round(z / 2)}`;
        if (taken.has(key)) continue;
        taken.add(key);
        const near = pieces.reduce((best, p) => {
          const d = Math.hypot(Math.max(p.bounds.minX - x, 0, x - p.bounds.maxX), Math.max(p.bounds.minZ - z, 0, z - p.bounds.maxZ));
          return d < best.d ? { d, y: p.y } : best;
        }, { d: Infinity, y: 0 });
        out.push({ x, z, y: near.y, scale: 0.85 + j * 0.5 });
      }
    }
  }
  return out;
}

/** The tree line as two meshes (every trunk, every crown), so a wood of a hundred trees costs two draws. */
export function buildTreeLine(trees: readonly LineTree[], bark: THREE.Material, leaves: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  if (!trees.length) return g;
  const trunks: THREE.BufferGeometry[] = [];
  const crowns: THREE.BufferGeometry[] = [];
  for (const t of trees) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion(), new THREE.Vector3(t.scale, t.scale, t.scale));
    trunks.push(new THREE.CylinderGeometry(0.22, 0.3, 3, 6).translate(0, 1.5, 0).applyMatrix4(m));
    crowns.push(new THREE.ConeGeometry(2.0, 3.4, 7).translate(0, 4.2, 0).applyMatrix4(m), new THREE.ConeGeometry(1.4, 2.6, 7).translate(0, 5.9, 0).applyMatrix4(m));
  }
  const trunk = new THREE.Mesh(mergeGeometries(trunks), bark);
  const crown = new THREE.Mesh(mergeGeometries(crowns), leaves);
  trunk.castShadow = crown.castShadow = true;
  crown.receiveShadow = true;
  g.add(trunk, crown);
  return g;
}
