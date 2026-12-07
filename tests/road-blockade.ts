// A road's ambush is closed by a fallen tree or an overturned cart, not a portcullis (towns.md, "The road";
// towns 3): which one is fixed by the gate's id, both turn up, and each spans its doorway wall to wall,
// lying low on the ground across the way it blocks. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOOR_W } from '@hearthgate/shared/level/kit';
import { blockadeFor, buildBlockade } from '../client/src/render/roadBlock';
import { buildCampfire } from '../client/src/render/decor';

const ids: string[] = [];
for (let room = 0; room < 40; room++) for (const side of ['n', 's', 'e', 'w']) ids.push(`gate-${room}-${side}-0`);
const kinds = ids.map(blockadeFor);
assert.deepEqual(kinds, ids.map(blockadeFor), 'the same gate always gets the same blockade');
const carts = kinds.filter((k) => k === 'cart').length;
assert.ok(carts > 20 && carts < 120, `both kinds turn up (${carts} carts of ${ids.length})`);
console.log(`ok    a shut way is a fallen tree or an overturned cart by its gate, ${carts} carts in ${ids.length}`);

const m = new THREE.MeshStandardMaterial();
for (const kind of ['tree', 'cart'] as const) {
  for (const alongX of [true, false]) {
    const g = buildBlockade(kind, DOOR_W, alongX, m, m, m);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const size = box.getSize(new THREE.Vector3());
    const across = alongX ? size.x : size.z;
    const deep = alongX ? size.z : size.x;
    assert.ok(across >= DOOR_W, `${kind} spans the doorway (${across.toFixed(2)} of ${DOOR_W})`);
    assert.ok(deep < across, `${kind} lies across the way, not along it`);
    assert.ok(box.min.y > -0.05 && size.y < 2.6, `${kind} sits on the ground, low (${size.y.toFixed(2)} m)`);
  }
}
console.log('ok    each spans its doorway wall to wall, lies across the way and sits low on the ground');

// The camp between stretches (the rest room on a road) burns a fire on the ground with logs to sit on.
const camp = buildCampfire(0xffa860, m);
camp.group.updateMatrixWorld(true);
const cb = new THREE.Box3().setFromObject(camp.group, true);
assert.ok(camp.group.children.includes(camp.flame), 'the flame is the fire\'s own, for the room to flicker');
assert.ok(cb.min.y > -0.05 && cb.max.y < 1.2, `a fire on the ground, not a bowl on legs (${cb.max.y.toFixed(2)} m)`);
assert.ok(Math.max(-cb.min.x, cb.max.x, -cb.min.z, cb.max.z) < 2.7, 'its seats stay clear of the camp\'s rings');
console.log('ok    the camp burns a fire on the ground, under 1.2 m, its seats within 2.7 m of it');
