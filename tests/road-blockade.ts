// A road's ambush is closed by a fallen tree or an overturned cart, not a portcullis (towns.md, "The road";
// towns 3): which one is fixed by the gate's id, both turn up, and each spans its doorway wall to wall,
// lying low on the ground across the way it blocks. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOOR_W } from '@hearthgate/shared/level/kit';
import { blockadeFor, buildBlockade, buildTrack, buildTreeLine, roadTrack, treeLine } from '../client/src/render/roadBlock';
import { buildCampfire } from '../client/src/render/decor';
import { generateFloor, type FloorSpec } from '@hearthgate/shared/level/generate';
import { buildFloorWorld, levelFromFloor } from '@hearthgate/shared/level/floor';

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

// The dirt track (towns 3): worn through every piece of a stretch, ending at each open doorway (so it
// meets the next piece's at the seam) and never leaving its piece.
let runs = 0;
for (const seed of [1077, 5, 42, 900]) {
  for (const [floor, floors] of [[1, 2], [2, 2]]) {
    const spec = { seed, floor, floors, pieces: 12, road: true } as FloorSpec;
    const pieces = levelFromFloor(generateFloor(spec)).dungeon!.pieces;
    const track = roadTrack(pieces);
    runs += track.length;
    const ends = track.flatMap((r) => [[r.ax, r.az], [r.bx, r.bz]]);
    for (const p of pieces) {
      for (const d of p.doors.filter((d) => d.open)) assert.ok(ends.some(([x, z]) => Math.hypot(x - d.x, z - d.z) < 0.01), `seed ${seed}: the track reaches ${p.kind}'s ${d.side} way`);
    }
    for (const r of track) {
      const p = pieces.find((p) => [[r.ax, r.az], [r.bx, r.bz]].every(([x, z]) => x >= p.bounds.minX - 0.01 && x <= p.bounds.maxX + 0.01 && z >= p.bounds.minZ - 0.01 && z <= p.bounds.maxZ + 0.01));
      assert.ok(p, `seed ${seed}: a run stays inside one piece`);
      assert.equal(r.y, p.y);
    }
  }
}
const mesh = buildTrack(roadTrack(levelFromFloor(generateFloor({ seed: 1077, floor: 1, floors: 2, pieces: 12, road: true } as FloorSpec)).dungeon!.pieces), 2.6, m);
assert.ok(mesh.geometry.getAttribute('position').count > 0);
console.log(`ok    the dirt track reaches every open way of 8 stretches and stays in its pieces (${runs} runs), one mesh a stretch`);

// The tree line (towns 3): woods beyond the walls, never inside a piece, the same every time, two draws.
{
  const spec = { seed: 1077, floor: 1, floors: 2, pieces: 12, road: true } as FloorSpec;
  const level = levelFromFloor(generateFloor(spec));
  const world = buildFloorWorld(level);
  const walls = world.colliders.flatMap((c) => (c.kind === 'box' && c.id.startsWith('wall-') ? [c] : []));
  const pieces = level.dungeon!.pieces;
  const trees = treeLine(walls, pieces);
  assert.deepEqual(trees, treeLine(walls, pieces), 'every browser grows the same wood');
  assert.ok(trees.length > 40, `a wood, not a few trees (${trees.length})`);
  for (const t of trees) assert.ok(!pieces.some((p) => t.x > p.bounds.minX && t.x < p.bounds.maxX && t.z > p.bounds.minZ && t.z < p.bounds.maxZ), 'no tree stands on the road');
  assert.equal(buildTreeLine(trees, m, m).children.length, 2);
  console.log(`ok    ${trees.length} trees line the first stretch, none on the road, the same each time, in two meshes`);
}
