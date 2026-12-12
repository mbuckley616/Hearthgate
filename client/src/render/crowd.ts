import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inTown } from './signs';

/**
 * The village's people (the look note's item 5): a cheap figure, one mesh and one material each (the parts
 * merged into one body, their colours in its vertices, a turned tunic, sleeves and hands, boots, a face and each
 * trade's hat, scarf, hood or beard), no shadow of its own but a soft blob under its feet,
 * walking a short beat between two points or standing at one. Twelve figures built like a hero cost 22 fps
 * (the note's measure); one of these is two draws. Dressing only: the sim never knows them, nothing collides.
 */
export type CrowdDress = 'seller' | 'drinker' | 'hand' | 'acolyte' | 'child';

/**
 * Each trade's clothes. `head` is what sits on the hair: a seller's headscarf over a bun, a drinker's beard, a
 * hand's brimmed hat, an acolyte's hood, a child's fringe. Until Michael's 7 Dec look ("pretty low-effort
 * looking") each was a cylinder and boxes with a bare ball for a head.
 */
const DRESS: Record<CrowdDress, { tunic: number; legs: number; hair: number; skin: number; boots: number; belt: number; trim: number; apron?: number; head: 'scarf' | 'beard' | 'hat' | 'hood' | 'fringe'; robe?: boolean; scale: number }> = {
  seller: { tunic: 0x7a4a8a, legs: 0x4a3a2a, hair: 0x5a3a1a, skin: 0xe0b090, boots: 0x3a2618, belt: 0x5a3a22, trim: 0xd8a040, apron: 0xe6dcc0, head: 'scarf', scale: 1 },
  drinker: { tunic: 0xa0502a, legs: 0x3a3a4a, hair: 0x2a1e14, skin: 0xd8a080, boots: 0x2a1c12, belt: 0x3a2618, trim: 0x6a3018, head: 'beard', scale: 1 },
  hand: { tunic: 0x6a7a3a, legs: 0x5a4a32, hair: 0x8a6a3a, skin: 0xc89070, boots: 0x3a2618, belt: 0x4a3020, trim: 0xc8a860, apron: 0x8a6a4a, head: 'hat', scale: 1.02 },
  acolyte: { tunic: 0x4a2d78, legs: 0x4a2d78, hair: 0xd8d0c0, skin: 0xe8c0a0, boots: 0x2a1c30, belt: 0xd8c890, trim: 0xc8a040, head: 'hood', robe: true, scale: 1 },
  child: { tunic: 0x3a7aa0, legs: 0x5a4a32, hair: 0xc8902a, skin: 0xf0c8a0, boots: 0x4a3020, belt: 0x6a4a2a, trim: 0xe6dcc0, head: 'fringe', scale: 0.65 },
};

/** The dark of a villager's eyes, apart from every dress's colours so a test can find them. */
export const CROWD_EYES = 0x1a1210;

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
  // Colours shade from the feet up, a baked light that grounds the figure without a shadow of its own.
  const part = (g: THREE.BufferGeometry, colour: number, x: number, y: number, z: number, lit = true) => {
    const geo = (g.index ? g.toNonIndexed() : g).translate(x, y, z);
    const c = new THREE.Color(colour);
    const pos = geo.getAttribute('position');
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = lit ? 0.72 + 0.28 * Math.min(1, Math.max(0, pos.getY(i) / 1.7)) : 1;
      cols.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute('uv');
    parts.push(geo);
    if (geo !== g) g.dispose();
  };
  const lathe = (profile: [number, number][], segs = 10) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  // The body: a turned tunic, narrow at the neck, full at the chest, in at the belt and flared to a hem at the knee
  // (a robe to the ankle), so the outline reads as clothes on a person rather than a post.
  const hem = d.robe ? 0.06 : 0.52;
  part(lathe([[0, hem], [d.robe ? 0.3 : 0.26, hem], [0.23, hem + 0.2], [0.19, 0.95], [0.22, 1.18], [0.23, 1.33], [0.15, 1.45], [0.07, 1.5], [0, 1.5]]), d.tunic, 0, 0, 0);
  part(new THREE.CylinderGeometry(d.robe ? 0.29 : 0.255, d.robe ? 0.3 : 0.262, 0.05, 10, 1, true), d.trim, 0, hem + 0.025, 0);
  part(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10, 1, true), d.belt, 0, 0.95, 0);
  if (!d.robe) part(new THREE.BoxGeometry(0.07, 0.06, 0.03), d.trim, 0, 0.95, 0.2);
  for (const s of [-1, 1]) {
    if (!d.robe) part(new THREE.CylinderGeometry(0.065, 0.055, 0.36, 6), d.legs, s * 0.1, 0.38, 0);
    part(lathe([[0, 0], [0.075, 0], [0.075, 0.08], [0.065, 0.22], [0, 0.22]], 6).scale(1, 1, 1.35), d.boots, s * 0.1, 0, 0.02);
    // Sleeves hang a little out from the body, wider at the cuff; a hand in each.
    const sleeve = new THREE.CylinderGeometry(0.06, 0.08, 0.5, 6).rotateZ(s * 0.12);
    part(sleeve, d.tunic, s * 0.28, 1.13, 0);
    part(new THREE.CylinderGeometry(0.082, 0.082, 0.04, 6, 1, true).rotateZ(s * 0.12), d.trim, s * 0.31, 0.89, 0);
    part(new THREE.SphereGeometry(0.055, 6, 4), d.skin, s * 0.315, 0.83, 0);
    part(new THREE.BoxGeometry(0.035, 0.025, 0.02), CROWD_EYES, s * 0.045, 1.685, 0.122, false);
    part(new THREE.SphereGeometry(0.03, 5, 4), d.skin, s * 0.13, 1.66, 0);
  }
  if (d.apron) part(new THREE.BoxGeometry(0.3, 0.5, 0.03).translate(0, -0.25, 0).rotateX(-0.08), d.apron, 0, 1.0, 0.2);
  part(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 6), d.skin, 0, 1.53, 0);
  part(new THREE.SphereGeometry(0.13, 12, 9).scale(1, 1.14, 1.04), d.skin, 0, 1.67, 0);
  part(new THREE.BoxGeometry(0.035, 0.06, 0.05), d.skin, 0, 1.655, 0.135);
  // Hair over the crown and down the back of the head, then what each trade wears on it.
  const crown = (r: number, colour: number, y: number) => part(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 1.1, 1.05), colour, 0, y, -0.015);
  if (d.head !== 'hood') {
    crown(0.142, d.hair, 1.69);
    part(new THREE.BoxGeometry(0.24, 0.16, 0.08), d.hair, 0, 1.64, -0.095);
  }
  if (d.head === 'scarf') {
    crown(0.152, d.trim, 1.7);
    part(new THREE.SphereGeometry(0.06, 8, 6), d.hair, 0, 1.73, -0.15);
  } else if (d.head === 'beard') {
    part(new THREE.SphereGeometry(0.1, 8, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55).scale(1, 1.2, 0.8), d.hair, 0, 1.63, 0.05);
  } else if (d.head === 'hat') {
    part(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 14), d.trim, 0, 1.79, 0);
    part(new THREE.CylinderGeometry(0.12, 0.14, 0.09, 12), d.trim, 0, 1.84, 0);
    part(new THREE.CylinderGeometry(0.141, 0.141, 0.025, 12, 1, true), d.belt, 0, 1.81, 0);
  } else if (d.head === 'hood') {
    part(new THREE.SphereGeometry(0.17, 12, 8, Math.PI * 0.2, Math.PI * 1.6, 0, Math.PI * 0.62).scale(1, 1.1, 1.08), d.tunic, 0, 1.68, -0.01);
    part(new THREE.CylinderGeometry(0.13, 0.24, 0.16, 10, 1, true), d.tunic, 0, 1.44, -0.01);
  } else {
    part(new THREE.BoxGeometry(0.2, 0.05, 0.05).rotateX(0.3), d.hair, 0, 1.76, 0.1);
  }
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
