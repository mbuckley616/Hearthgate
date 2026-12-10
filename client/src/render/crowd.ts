import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inTown } from './signs';

/**
 * The village's people (the look note's item 5): a cheap figure, one mesh and one material each (the parts
 * merged into one body, their colours in its vertices), no shadow of its own but a soft blob under its feet,
 * walking a short beat between two points or standing at one. Twelve figures built like a hero cost 22 fps
 * (the note's measure); one of these is two draws. Dressing only: the sim never knows them, nothing collides.
 */
export type CrowdDress = 'seller' | 'drinker' | 'hand' | 'acolyte' | 'child';

const DRESS: Record<CrowdDress, { tunic: number; legs: number; hair: number; skin: number; apron?: number; scale: number }> = {
  seller: { tunic: 0x7a4a8a, legs: 0x4a3a2a, hair: 0x5a3a1a, skin: 0xe0b090, apron: 0xe6dcc0, scale: 1 },
  drinker: { tunic: 0xa0502a, legs: 0x3a3a4a, hair: 0x2a1e14, skin: 0xd8a080, scale: 1 },
  hand: { tunic: 0x6a7a3a, legs: 0x5a4a32, hair: 0x8a6a3a, skin: 0xc89070, apron: 0x8a6a4a, scale: 1.05 },
  acolyte: { tunic: 0x4a2d78, legs: 0x4a2d78, hair: 0xd8d0c0, skin: 0xe8c0a0, scale: 1 },
  child: { tunic: 0x3a7aa0, legs: 0x5a4a32, hair: 0xc8902a, skin: 0xf0c8a0, scale: 0.65 },
};

/** Who stands where, by building and the tier that brings them. `from` equal to `to` stands still facing `yaw`. */
export interface CrowdBeat {
  building: 'store' | 'tavern' | 'storehouse' | 'shrine';
  tier: number;
  dress: CrowdDress;
  from: { x: number; z: number };
  to: { x: number; z: number };
  yaw: number;
}

/**
 * The square's people, tier by tier: a seller behind each of the store's stalls and a carter at its cart's tail; a
 * drinker at each of the Tavern's tables and two in its door at IV; the Storehouse's hired hand walking its
 * barrels at III and a carter at IV; an acolyte sweeping the shrine's path at III and a child running by the
 * fountain at IV.
 */
export const CROWD: readonly CrowdBeat[] = [
  { building: 'store', tier: 2, dress: 'seller', from: { x: 9.4, z: -9.7 }, to: { x: 9.4, z: -8.6 }, yaw: -Math.PI / 2 },
  { building: 'store', tier: 3, dress: 'seller', from: { x: 9.6, z: -0.8 }, to: { x: 9.6, z: 0.2 }, yaw: -Math.PI / 2 },
  { building: 'store', tier: 4, dress: 'hand', from: { x: 7.9, z: -14.6 }, to: { x: 7.9, z: -14.6 }, yaw: -Math.PI * 0.8 },
  { building: 'tavern', tier: 2, dress: 'drinker', from: { x: -3.75, z: 16.5 }, to: { x: -3.75, z: 16.5 }, yaw: -Math.PI / 2 },
  { building: 'tavern', tier: 3, dress: 'drinker', from: { x: -1.8, z: 13.5 }, to: { x: -1.8, z: 13.5 }, yaw: -Math.PI / 2 },
  { building: 'tavern', tier: 4, dress: 'drinker', from: { x: -7.0, z: 10.5 }, to: { x: -7.0, z: 10.5 }, yaw: Math.PI / 2 + 0.6 },
  { building: 'tavern', tier: 4, dress: 'drinker', from: { x: -7.1, z: 13.5 }, to: { x: -7.1, z: 13.5 }, yaw: Math.PI / 2 - 0.6 },
  { building: 'storehouse', tier: 3, dress: 'hand', from: { x: -9.5, z: -7.8 }, to: { x: -9.6, z: -1.8 }, yaw: Math.PI / 2 },
  { building: 'storehouse', tier: 4, dress: 'hand', from: { x: -7.9, z: -14.6 }, to: { x: -7.9, z: -14.6 }, yaw: Math.PI * 0.8 },
  { building: 'shrine', tier: 3, dress: 'acolyte', from: { x: -1.8, z: -6.0 }, to: { x: 1.8, z: -6.0 }, yaw: 0 },
  { building: 'shrine', tier: 4, dress: 'child', from: { x: -3.2, z: 5.0 }, to: { x: 3.2, z: 5.0 }, yaw: Math.PI },
];

/** Walking pace and the pause at each end of a beat. */
const WALK = 1.1;
const PAUSE = 2.5;

let sharedMaterial: THREE.MeshStandardMaterial | null = null;
const geometries = new Map<CrowdDress, THREE.BufferGeometry>();

/** The one material every villager shares: their colours ride in the vertices. */
export function crowdMaterial(): THREE.MeshStandardMaterial {
  return (sharedMaterial ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
}

/** A dress's body as one geometry, its feet at y 0, facing +z. */
export function crowdGeometry(dress: CrowdDress): THREE.BufferGeometry {
  const hit = geometries.get(dress);
  if (hit) return hit;
  const d = DRESS[dress];
  const parts: THREE.BufferGeometry[] = [];
  const part = (g: THREE.BufferGeometry, colour: number, x: number, y: number, z: number) => {
    const geo = g.toNonIndexed().translate(x, y, z);
    const c = new THREE.Color(colour);
    const n = geo.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute('uv');
    parts.push(geo);
    g.dispose();
  };
  for (const s of [-1, 1]) {
    part(new THREE.BoxGeometry(0.13, 0.8, 0.15), d.legs, s * 0.1, 0.4, 0);
    part(new THREE.BoxGeometry(0.1, 0.62, 0.11), d.tunic, s * 0.27, 1.12, 0);
    part(new THREE.SphereGeometry(0.055, 6, 4), d.skin, s * 0.27, 0.78, 0);
  }
  part(new THREE.CylinderGeometry(0.2, 0.25, 0.7, 8), d.tunic, 0, 1.12, 0);
  if (d.apron) part(new THREE.BoxGeometry(0.34, 0.6, 0.04), d.apron, 0, 0.9, 0.22);
  part(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 6), d.skin, 0, 1.52, 0);
  part(new THREE.SphereGeometry(0.14, 10, 8), d.skin, 0, 1.68, 0);
  part(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), d.hair, 0, 1.7, -0.02);
  if (dress === 'acolyte') part(new THREE.CylinderGeometry(0.25, 0.3, 0.75, 8), d.tunic, 0, 0.38, 0);
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  merged.scale(d.scale, d.scale, d.scale);
  geometries.set(dress, merged);
  return merged;
}

/** Where a beat's walker is at time t: position, facing, and whether it is mid-stride. */
export function beatAt(b: CrowdBeat, t: number): { x: number; z: number; yaw: number; walking: boolean } {
  const dx = b.to.x - b.from.x;
  const dz = b.to.z - b.from.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: b.from.x, z: b.from.z, yaw: b.yaw, walking: false };
  const leg = len / WALK;
  const cycle = 2 * (leg + PAUSE);
  const c = ((t % cycle) + cycle) % cycle;
  const out = Math.atan2(dx, dz);
  if (c < leg) return { x: b.from.x + (dx * c) / leg, z: b.from.z + (dz * c) / leg, yaw: out, walking: true };
  if (c < leg + PAUSE) return { x: b.to.x, z: b.to.z, yaw: out, walking: false };
  const back = c - leg - PAUSE;
  if (back < leg) return { x: b.to.x - (dx * back) / leg, z: b.to.z - (dz * back) / leg, yaw: out + Math.PI, walking: true };
  return { x: b.from.x, z: b.from.z, yaw: out + Math.PI, walking: false };
}

/** `CROWD` in this town (towns 5): each beat kept by its own building's door, as the furniture is. */
export function crowdIn(town: Parameters<typeof inTown>[1]): CrowdBeat[] {
  // Both ends move by the same door, so the beat's `to` rides along with its `from`.
  return inTown(CROWD, town, (b) => b.from, (b, x, z, yaw) => {
    const [to] = inTown([{ building: b.building, ...b.to }], town, (q) => q, (q, tx, tz) => ({ ...q, x: tx, z: tz }));
    return { ...b, from: { x, z }, to: { x: to.x, z: to.z }, yaw: yaw(b.yaw) };
  });
}
