// The Warrens drawn as a cave (Michael, Playtests tab, 7 Dec, `?jump=warrens-cave`: "They look pretty
// similar to me."): rock walls that bulge and sink but stay within a hand of their colliders and meet
// at their edges, rock columns never thinner than the pillar they draw, timber shoring that leaves the
// doorway its width. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { BoxCollider } from '@hearthgate/shared/level/geometry';
import { DOOR_H, DOOR_W } from '@hearthgate/shared/level/kit';
import { CAVE_BULGE, CAVE_EDGE, TIMBER, caveColumnGeometry, caveWallGeometry, columnRadius, isCave, timberFrameGeometry } from '../client/src/render/cave';

// Which floors are caves: the Warrens, random or the Saltmarsh's; never the Crypt, a typeless floor or a road.
assert.equal(isCave({ type: 'goblinWarrens' }), true);
assert.equal(isCave({ type: 'hauntedCrypt' }), false);
assert.equal(isCave({}), false);
assert.equal(isCave({ type: 'goblinWarrens', road: { from: 'hearthwick', to: 'mossford', stretch: 1 } } as never), false);
tuning.dungeonLook.caves = false;
assert.equal(isCave({ type: 'goblinWarrens' }), false, 'the switch puts the Warrens back in stone');
tuning.dungeonLook.caves = true;
console.log('ok    the Warrens are a cave; the Crypt, typeless floors and roads are not');

// A wall: lumpy, but within CAVE_BULGE of its box on the sides (1.5 times on top) and flat at its edges.
const [w, h, d] = [12, 4.5, 0.5];
const centre = { x: 30, y: 2.25, z: -6 };
const geo = caveWallGeometry(w, h, d, centre);
const pos = geo.attributes.position as THREE.BufferAttribute;
let moved = 0;
let most = 0;
for (let i = 0; i < pos.count; i++) {
  const v = [pos.getX(i), pos.getY(i), pos.getZ(i)];
  const half = [w / 2, h / 2, d / 2];
  for (let a = 0; a < 3; a++) assert.ok(Math.abs(v[a]) <= half[a] + CAVE_BULGE * 1.5 + 1e-9, `vertex ${i} axis ${a}: ${v[a]}`);
  const out = Math.abs(Math.abs(v[2]) - half[2]);
  // On the long faces (the room sees these), off the edges, the rock moves.
  if (Math.abs(v[0]) < half[0] - CAVE_EDGE && Math.abs(v[1]) < half[1] - CAVE_EDGE && Math.abs(v[2]) > 0.05) {
    if (out > 0.04) moved++;
    most = Math.max(most, out);
    assert.ok(out <= CAVE_BULGE + 1e-9);
  }
}
assert.ok(moved > 40, `${moved} vertices of the faces moved off the flat`);
assert.ok(most > CAVE_BULGE * 0.4, `the biggest lump ${most.toFixed(2)} m`);
// Every vertex on a box edge is where the box's is, so blocks meet with no crack.
const box = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 0.6), Math.ceil(h / 0.6), Math.ceil(d / 0.6));
const bp = box.attributes.position as THREE.BufferAttribute;
assert.equal(pos.count, bp.count);
let edges = 0;
for (let i = 0; i < pos.count; i++) {
  const onEdge = [Math.abs(bp.getX(i)) === w / 2, Math.abs(bp.getY(i)) === h / 2, Math.abs(bp.getZ(i)) === d / 2].filter(Boolean).length >= 2;
  if (!onEdge) continue;
  edges++;
  assert.ok(Math.abs(pos.getX(i) - bp.getX(i)) + Math.abs(pos.getY(i) - bp.getY(i)) + Math.abs(pos.getZ(i) - bp.getZ(i)) < 1e-9, `edge vertex ${i} stays put`);
}
assert.ok(edges > 50);
// The same block draws the same rock in every browser; another place draws other rock.
const again = caveWallGeometry(w, h, d, centre).attributes.position as THREE.BufferAttribute;
assert.deepEqual(Array.from(again.array), Array.from(pos.array));
const elsewhere = caveWallGeometry(w, h, d, { x: -18, y: 2.25, z: 40 }).attributes.position as THREE.BufferAttribute;
assert.notDeepEqual(Array.from(elsewhere.array), Array.from(pos.array));
console.log(`ok    a wall's rock: ${moved} vertices off the flat, at most ${most.toFixed(2)} m, its ${edges} edge vertices on the box`);

// A column: never thinner than its pillar's collider, flared at foot and roof, not a round shaft.
const r = 0.6;
const colH = 5.5;
const col = caveColumnGeometry(r, colH, 3).attributes.position as THREE.BufferAttribute;
let minR = Infinity;
let maxFoot = 0;
let midSpread = [Infinity, 0];
for (let i = 0; i < col.count; i++) {
  const rad = Math.hypot(col.getX(i), col.getZ(i));
  const y = col.getY(i);
  assert.ok(y >= -1e-9 && y <= colH + 1e-9, `column vertex at ${y}`);
  if (rad < 1e-6) continue;
  minR = Math.min(minR, rad);
  if (y < 0.01) maxFoot = Math.max(maxFoot, rad);
  if (Math.abs(y - colH / 2) < 0.3) midSpread = [Math.min(midSpread[0], rad), Math.max(midSpread[1], rad)];
}
assert.ok(minR >= r - 1e-9, `thinnest ${minR}`);
assert.ok(maxFoot > r * 1.4, `the foot flares to ${maxFoot.toFixed(2)}`);
assert.ok(midSpread[1] - midSpread[0] > 0.02, 'its middle is not a perfect circle');
for (let t = 0; t <= 1; t += 0.05) for (let a = 0; a < 6.3; a += 0.3) assert.ok(columnRadius(r, t, a, 9) >= r);
console.log(`ok    a column: never under ${r} m, its foot flared to ${maxFoot.toFixed(2)} m`);

// Shoring in a north doorway: the opening keeps its width and height, the timber stands on the room's side.
const lintel: BoxCollider = { kind: 'box', id: 'lintel-2-n-0', min: { x: 10 - DOOR_W / 2, y: DOOR_H, z: 20 }, max: { x: 10 + DOOR_W / 2, y: 4.5, z: 20.5 }, blocksMovement: false, blocksCamera: false, fadeable: true };
for (const side of ['n', 's'] as const) {
  const frame = timberFrameGeometry(lintel, side);
  frame.computeBoundingBox();
  const fp = frame.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) {
    const [x, y, z] = [fp.getX(i), fp.getY(i), fp.getZ(i)];
    // Inside the opening only the beam, above the doorway's height.
    if (Math.abs(x - 10) < DOOR_W / 2 - 1e-6) assert.ok(y >= DOOR_H - 0.06, `timber at ${y} in the opening`);
    if (side === 'n') assert.ok(z >= 20.5 - 1e-6 && z <= 20.5 + TIMBER + 1e-6, `north: z ${z}`);
    else assert.ok(z <= 20 + 1e-6 && z >= 20 - TIMBER - 1e-6, `south: z ${z}`);
  }
  assert.ok(frame.boundingBox!.min.y <= 1e-6, 'the posts stand on the floor');
}
const east = timberFrameGeometry({ ...lintel, min: { x: 20, y: DOOR_H, z: 8 }, max: { x: 20.5, y: 4.5, z: 12 } }, 'e');
east.computeBoundingBox();
assert.ok(east.boundingBox!.max.x <= 20 + 1e-6 && east.boundingBox!.min.z < 8 && east.boundingBox!.max.z > 12, 'an east doorway shored along z, on its room side');
console.log('ok    the shoring leaves every doorway its 4 m and stands on the room side');
