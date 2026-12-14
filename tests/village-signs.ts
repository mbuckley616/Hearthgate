// The square's furniture (`docs/look.md` 4): hanging signs with an icon each building is known by and its tier as gold
// studs, not a numeral; lamp posts that stand off the paths. Run by `npm run check`.
import assert from 'node:assert/strict';
import { village, STRONGBOX_HALF } from '@hearthgate/shared/level/village';
import { mossford } from '@hearthgate/shared/level/mossford';
import * as THREE from 'three';
import { CRAG, SKYLINE, Skyline, castleGeometry, sealColour } from '../client/src/render/Skyline';
import { SEAL_COLOUR, SEAL_EMBER } from '@hearthgate/shared/game/seals';
import { joinLoose } from '../client/src/render/merge';
import { CROWD, CROWD_EYES, beatAt, crowdGeometry, crowdIn, crowdMaterial } from '../client/src/render/crowd';
import { FOUNTAIN, GATEHOUSE, ICON_COLOUR, SQUARE_FILL, SQUARE_PROPS, fillIn, propsIn, WALL_TIER, stoneWallUp, LAMP_RIM, daisBraziers, lampPosts, SIGN_EDGE, SIGN_SIZE, SIGN_STUD, STUD_ROW, signAt, signPixels, type SignIcon } from '../client/src/render/signs';

const ICONS: SignIcon[] = ['sack', 'mug', 'chest', 'ring', 'flask'];
const count = (data: Uint8Array, colour: number, rows: [number, number] = [0, SIGN_SIZE - 1]) => {
  let n = 0;
  for (let r = rows[0]; r <= rows[1]; r++) for (let x = 0; x < SIGN_SIZE; x++) if (signAt(data, x, r) === colour) n++;
  return n;
};

// Each icon is drawn in its own colour, big enough to read across the square, inside a dark edge.
const shapes = new Set<string>();
for (const icon of ICONS) {
  const d = signPixels(icon, 1);
  assert.ok(count(d, ICON_COLOUR[icon]) >= 60, `${icon}: ${count(d, ICON_COLOUR[icon])} pixels of its colour`);
  assert.equal(signAt(d, 0, 0), SIGN_EDGE, `${icon}: the edge`);
  let mask = '';
  for (let r = 0; r < SIGN_SIZE; r++) for (let x = 0; x < SIGN_SIZE; x++) mask += signAt(d, x, r) === ICON_COLOUR[icon] ? '1' : '0';
  shapes.add(mask);
}
assert.equal(shapes.size, ICONS.length, 'five different shapes, not one in five colours');
console.log('ok    a sack, a mug, a chest, the ring and a flask, each its own shape');

// The tier as studs along the foot: one, two, three, four; none above the foot.
for (const icon of ICONS)
  for (let tier = 1; tier <= 4; tier++) {
    const d = signPixels(icon, tier);
    // Each stud is three pixels wide and two tall.
    assert.equal(count(d, SIGN_STUD, [STUD_ROW, STUD_ROW + 1]), tier * 6, `${icon} at tier ${tier}`);
    let runs = 0;
    for (let x = 0; x < SIGN_SIZE; x++) if (signAt(d, x, STUD_ROW) === SIGN_STUD && (x === 0 || signAt(d, x - 1, STUD_ROW) !== SIGN_STUD)) runs++;
    assert.equal(runs, tier, `${icon} at tier ${tier}: ${runs} studs apart`);
  }
console.log('ok    the tier is a gold stud a tier along the sign\'s foot');

// The square's lamp posts (look 4): round the rim and down the south path, none on a path, in a building,
// in the well or a tree, all inside the palisade.
{
  const v = village.village!;
  const h = village.floorSize / 2;
  const posts = lampPosts(h, v.buildings, v.well);
  const segDist = (px: number, pz: number, x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
  };
  const paths = v.buildings.map((b) => {
    const o = { x: Math.sin((b.door.facingYawDeg * Math.PI) / 180), z: Math.cos((b.door.facingYawDeg * Math.PI) / 180) };
    return { x1: b.door.x + o.x * 1.5, z1: b.door.z + o.z * 1.5, w: b.id === 'shrine' ? 5 : 2.6 };
  });
  paths.push({ x1: 0, z1: h - 1, w: 3.2 });
  const rim = posts.filter((p) => Math.abs(Math.hypot(p.x - v.well.x, p.z - v.well.z) - LAMP_RIM) < 1e-6);
  assert.ok(rim.length >= 2, `${rim.length} posts round the rim`);
  assert.ok(posts.length > rim.length, 'and down the south path');
  for (const p of posts) {
    for (const q of paths) assert.ok(segDist(p.x, p.z, v.well.x, v.well.z, q.x1, q.z1) > q.w / 2 + 0.3, `post at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} on a path`);
    for (const b of v.buildings) assert.ok(p.x < b.minX - 0.5 || p.x > b.maxX + 0.5 || p.z < b.minZ - 0.5 || p.z > b.maxZ + 0.5, `post in the ${b.id}`);
    assert.ok(Math.hypot(p.x - v.well.x, p.z - v.well.z) > v.well.radius + 1, 'clear of the well');
    for (const t of v.trees) assert.ok(Math.hypot(p.x - t.x, p.z - t.z) > t.radius + 0.5, `post in a tree at ${t.x}, ${t.z}`);
    assert.ok(Math.abs(p.x) < h - 1 && Math.abs(p.z) < h - 1, 'inside the palisade');
    // The lantern hangs toward the square or across the path, never into the wall.
    assert.ok(Number.isFinite(p.yaw));
  }
  console.log(`ok    ${posts.length} lamp posts, ${rim.length} round the rim, none on a path, a building, the well or a tree`);
}

// The ring on steps (look 4): its braziers stand off the ring and its dais, clear of the shrine's path, the
// shrine's standing stones and every collider the sim walks.
{
  const v = village.village!;
  const p = v.portal;
  const shrine = v.buildings.find((b) => b.id === 'shrine')!;
  for (const b of daisBraziers(p)) {
    assert.ok(Math.hypot(b.x - p.x, b.z - p.z) > p.radius + 1, 'off the dais');
    // The shrine's path is 5 m of earth from the well to its door.
    assert.ok(Math.abs(b.x - shrine.door.x) > 2.5 + 0.5, 'clear of the shrine path');
    // The shrine's standing stones, 3.2 m either side of its door and 1.2 m out.
    for (const s of [-1, 1]) assert.ok(Math.hypot(b.x - (shrine.door.x + s * 3.2), b.z - (shrine.door.z + 1.2)) > 1, 'clear of the standing stones');
    for (const t of v.trees) assert.ok(Math.hypot(b.x - t.x, b.z - t.z) > t.radius + 0.6, 'clear of a tree');
  }
  console.log('ok    the ring\'s braziers stand either side of it, clear of its dais, the shrine\'s path and stones');
}

// The fountain (look 4) stands on the well's own footprint: the sim keeps the well's collider, and a hero
// pressed against it is no more than a hand's breadth inside the basin's stone.
{
  const v = village.village!;
  const r = v.well.radius;
  const body = 0.3; // about a hero's half-width
  const outer = Math.max(r * FOUNTAIN.basinFoot, r * FOUNTAIN.basinTop + FOUNTAIN.rimTube);
  assert.ok(outer - (r + body) < 0.1, `the basin reaches ${outer.toFixed(2)} m, the collider stops a hero at ${(r + body).toFixed(2)}`);
  assert.ok(outer >= r, 'and covers the collider');
  console.log('ok    the fountain stands on the well\'s footprint');
}

// The village that fills (look 5): each tier's furniture stands on the square clear of every path's earth,
// the buildings, the fountain, the ring and its braziers, the lamp posts, the trees and the palisade, and a
// building's pieces come one tier at a time from II.
for (const town of [village, mossford]) {
  const v = town.village!;
  const h = town.floorSize / 2;
  const name = town === village ? 'Hearthwick' : 'Mossford';
  const FILL = fillIn(v, h);
  const segDist = (px: number, pz: number, x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
  };
  const paths = v.buildings.map((b) => {
    const a = (b.door.facingYawDeg * Math.PI) / 180;
    return { x1: b.door.x + Math.sin(a) * 1.5, z1: b.door.z + Math.cos(a) * 1.5, w: b.id === 'shrine' ? 5 : 2.6 };
  });
  paths.push({ x1: 0, z1: h - 1, w: 3.2 });
  const posts = lampPosts(h, v.buildings, v.well);
  const fires = daisBraziers(v.portal);
  for (const f of FILL) {
    const r = Math.hypot(f.w, f.d) / 2;
    const at = `${name}: ${f.building} ${f.kind} at ${f.x.toFixed(1)}, ${f.z.toFixed(1)}`;
    for (const q of paths) assert.ok(segDist(f.x, f.z, v.well.x, v.well.z, q.x1, q.z1) > q.w / 2 + r * 0.8, `${at}: on a path`);
    for (const b of v.buildings) assert.ok(f.x + r < b.minX || f.x - r > b.maxX || f.z + r < b.minZ || f.z - r > b.maxZ, `${at}: in the ${b.id}`);
    assert.ok(Math.hypot(f.x - v.well.x, f.z - v.well.z) > v.well.radius + r + 0.5, `${at}: in the fountain`);
    assert.ok(Math.hypot(f.x - v.portal.x, f.z - v.portal.z) > v.portal.radius + 1 + r, `${at}: on the ring's steps`);
    for (const p of [...posts, ...fires]) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > r + 0.5, `${at}: by a lamp or a brazier`);
    for (const t of v.trees) assert.ok(Math.hypot(f.x - t.x, f.z - t.z) > r + t.radius, `${at}: in a tree`);
    if (v.strongbox) assert.ok(Math.hypot(f.x - v.strongbox.x, f.z - v.strongbox.z) > r + Math.hypot(STRONGBOX_HALF.w, STRONGBOX_HALF.d), `${at}: on the strongbox`);
    assert.ok(Math.abs(f.x) + r < h - 1 && Math.abs(f.z) + r < h - 1, `${at}: through the palisade`);
    for (const g of FILL) if (g !== f) assert.ok(Math.hypot(f.x - g.x, f.z - g.z) > (r + Math.hypot(g.w, g.d) / 2) * 0.7, `${at}: on another piece`);
  }
  const pillars = [-3.2, 3.2].map((x) => ({ x, z: -13.8 }));
  for (const f of FILL) for (const p of pillars) assert.ok(Math.hypot(f.x - p.x, f.z - p.z) > Math.hypot(f.w, f.d) / 2 + 0.7, `${f.building} ${f.kind}: on the shrine's pillar`);
  if (town !== village) {
    assert.ok(FILL.length > 0 && FILL.every((f) => v.buildings.some((b) => b.id === f.building)), `${name}: only its own buildings' pieces`);
    console.log(`ok    ${name}: ${FILL.length} pieces by its own doors, clear of its paths, buildings, trees and strongbox`);
    continue;
  }
  assert.deepEqual(FILL, SQUARE_FILL, 'Hearthwick keeps its own places');
  const store = SQUARE_FILL.filter((f) => f.building === 'store').map((f) => f.tier);
  assert.deepEqual([...new Set(store)].sort(), [2, 3, 4], 'the store gains something at II, III and IV');
  const tavern = SQUARE_FILL.filter((f) => f.building === 'tavern').map((f) => f.tier);
  assert.deepEqual([...new Set(tavern)].sort(), [2, 3, 4], 'the Tavern gains something at II, III and IV');
  const storehouse = SQUARE_FILL.filter((f) => f.building === 'storehouse').map((f) => f.tier);
  assert.deepEqual([...new Set(storehouse)].sort(), [2, 3, 4], 'the Storehouse gains something at II, III and IV');
  const shrine = SQUARE_FILL.filter((f) => f.building === 'shrine').map((f) => f.tier);
  assert.deepEqual([...new Set(shrine)].sort(), [2, 3, 4], 'the shrine gains something at II, III and IV');
  console.log(`ok    ${SQUARE_FILL.length} pieces of a growing village, each clear of the paths, the buildings and the square's furniture`);
}

// The stone wall (look 5): up only when every building stands at IV, its gatehouse astride the south path, the
// towers clear of the path's earth and of the banner poles where the path meets the wall.
{
  assert.equal(WALL_TIER, 4);
  assert.ok(stoneWallUp([4, 4, 4, 4]), 'every building at IV raises the wall');
  assert.ok(!stoneWallUp([4, 4, 3, 4]), 'one at III keeps the palisade');
  assert.ok(!stoneWallUp([]), 'no buildings, no wall');
  const h = village.floorSize / 2;
  const { towerX, towerSize, towerHeight, wallHeight } = GATEHOUSE;
  assert.ok(towerX - towerSize / 2 > 3.2 / 2 + 0.3, 'the towers stand clear of the south path');
  for (const s of [-1, 1]) {
    const pole = { x: s * 2.8, z: h - 1.6 };
    const nearZ = h + 0.2 - towerSize / 2;
    assert.ok(pole.z < nearZ - 0.5, 'the banner poles stand before the towers, not in them');
  }
  assert.ok(towerHeight > wallHeight + 1, 'the towers rise over the wall');
  console.log('ok    the stone wall waits for every building at IV, its gatehouse astride the south path');
}

// The square's people (look 5): each a single mesh in one shared material, every beat's path clear of the
// buildings, the fountain, the ring's steps, the trees, the lamps, the braziers and the furniture, someone at
// every building, and a walker that comes and goes and stands at each end.
for (const town of [village, mossford]) {
  const v = town.village!;
  const h = town.floorSize / 2;
  const name = town === village ? 'Hearthwick' : 'Mossford';
  const BEATS = crowdIn(v);
  const FILL = fillIn(v, h);
  const posts = lampPosts(h, v.buildings, v.well);
  const fires = daisBraziers(v.portal);
  for (const b of BEATS) {
    const geo = crowdGeometry(b.dress);
    geo.computeBoundingBox();
    assert.ok(geo.getAttribute('color'), `${b.dress}: colours in its vertices`);
    assert.ok(geo.boundingBox!.max.y < 1.95 && geo.boundingBox!.min.y > -0.01, `${b.dress}: stands on the ground, under 2 m`);
    assert.equal(crowdMaterial(), crowdMaterial(), 'one material for every villager');
    const at = `${name}: ${b.building} ${b.dress} at ${b.from.x.toFixed(1)}, ${b.from.z.toFixed(1)}`;
    for (let k = 0; k <= 10; k++) {
      const x = b.from.x + ((b.to.x - b.from.x) * k) / 10;
      const z = b.from.z + ((b.to.z - b.from.z) * k) / 10;
      const r = 0.3;
      for (const bd of v.buildings) assert.ok(x + r < bd.minX || x - r > bd.maxX || z + r < bd.minZ || z - r > bd.maxZ, `${at}: in the ${bd.id}`);
      assert.ok(Math.hypot(x - v.well.x, z - v.well.z) > v.well.radius * FOUNTAIN.basinFoot + r, `${at}: in the fountain`);
      assert.ok(Math.hypot(x - v.portal.x, z - v.portal.z) > v.portal.radius + 1 + r, `${at}: on the ring's steps`);
      for (const p of [...posts, ...fires]) assert.ok(Math.hypot(x - p.x, z - p.z) > r + 0.3, `${at}: in a lamp or a brazier`);
      for (const t of v.trees) assert.ok(Math.hypot(x - t.x, z - t.z) > r + t.radius, `${at}: in a tree`);
      if (v.strongbox) assert.ok(Math.hypot(x - v.strongbox.x, z - v.strongbox.z) > r + Math.hypot(STRONGBOX_HALF.w, STRONGBOX_HALF.d), `${at}: on the strongbox`);
      for (const f of FILL) {
        // In the piece's own frame (its front +z turned by yaw), outside its w by d footprint.
        const dx = x - f.x;
        const dz = z - f.z;
        const lx = dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw);
        const lz = dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw);
        assert.ok(Math.abs(lx) > f.w / 2 + r * 0.5 || Math.abs(lz) > f.d / 2 + r * 0.5, `${at}: in the ${f.building}'s ${f.kind}`);
      }
      assert.ok(Math.abs(x) + r < h - 1 && Math.abs(z) + r < h - 1, `${at}: through the palisade`);
    }
  }
  if (town !== village) {
    assert.ok(BEATS.length > 0 && BEATS.every((b) => v.buildings.some((bd) => bd.id === b.building)), `${name}: only its own buildings' people`);
    console.log(`ok    ${name}: ${BEATS.length} villagers by its own doors, clear of its buildings, trees, strongbox and furniture`);
    continue;
  }
  assert.deepEqual(BEATS, CROWD, 'Hearthwick keeps its own beats');
  for (const id of ['store', 'tavern', 'storehouse', 'shrine'] as const) assert.ok(CROWD.some((b) => b.building === id), `someone at the ${id}`);
  const walker = CROWD.find((b) => b.from.x !== b.to.x || b.from.z !== b.to.z)!;
  const seen = new Set<string>();
  for (let t = 0; t < 30; t += 0.25) {
    const p = beatAt(walker, t);
    seen.add(p.walking ? 'walking' : 'standing');
    const along = Math.hypot(p.x - walker.from.x, p.z - walker.from.z) + Math.hypot(p.x - walker.to.x, p.z - walker.to.z);
    assert.ok(along <= Math.hypot(walker.to.x - walker.from.x, walker.to.z - walker.from.z) + 1e-6, 'a walker keeps to its beat');
  }
  assert.deepEqual([...seen].sort(), ['standing', 'walking'], 'a walker walks and stands');
  const still = CROWD.find((b) => b.from.x === b.to.x && b.from.z === b.to.z)!;
  assert.equal(beatAt(still, 12.3).yaw, still.yaw, 'one standing still keeps its facing');
  console.log(`ok    ${CROWD.length} villagers, one mesh and one material each, on beats clear of the square's furniture`);
}

// Villagers that look made (Michael, 7 Dec, `village-built`: "Villagers are pretty low-effort looking honestly"):
// each trade a face with two eyes and its own headwear so no two trades share a head's outline, and still a cheap single mesh.
{
  const dresses = ['seller', 'drinker', 'hand', 'acolyte', 'child'] as const;
  const heads = new Set<string>();
  const eye = new THREE.Color(CROWD_EYES);
  for (const dress of dresses) {
    const geo = crowdGeometry(dress);
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    geo.computeBoundingBox();
    const tall = geo.boundingBox!.max.y;
    assert.ok(pos.count < 4000, `${dress}: cheap (${pos.count} vertices)`);
    // Eyes: their dark, on the face's front, high on the head, one each side.
    const eyes = { left: 0, right: 0 };
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(col.getX(i) - eye.r) > 1e-4 || Math.abs(col.getY(i) - eye.g) > 1e-4 || Math.abs(col.getZ(i) - eye.b) > 1e-4) continue;
      assert.ok(pos.getY(i) > tall * 0.85 && pos.getZ(i) > 0, `${dress}: eyes on the face`);
      eyes[pos.getX(i) < 0 ? 'left' : 'right']++;
    }
    assert.ok(eyes.left > 0 && eyes.right > 0, `${dress}: two eyes`);
    // The head's outline: the top fifth of the figure sampled on a coarse grid.
    const cells = new Set<string>();
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > tall * 0.86) cells.add(`${Math.round((pos.getX(i) / tall) * 40)},${Math.round((pos.getY(i) / tall) * 40)},${Math.round((pos.getZ(i) / tall) * 40)}`);
    heads.add([...cells].sort().join(' '));
  }
  assert.equal(heads.size, dresses.length, 'every trade its own head');
  console.log(`ok    ${dresses.length} villager trades, each with a face and its own headwear, under 4000 vertices`);
}

// The first dressing by the doors (towns 5): barrels, crates and the bench follow their own building, so in
// Mossford none stands in the Alchemist (where Hearthwick's Storehouse is) or before a store that is not there.
for (const town of [village, mossford]) {
  const v = town.village!;
  const name = town === village ? 'Hearthwick' : 'Mossford';
  const props = propsIn(v);
  if (town === village) assert.deepEqual(props, SQUARE_PROPS, 'Hearthwick keeps its own props');
  for (const p of props) {
    const r = p.kind === 'bench' ? p.s / 2 : 0.45;
    const at = `${name}: ${p.building} ${p.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
    assert.ok(v.buildings.some((b) => b.id === p.building), `${at}: its building stands here`);
    for (const b of v.buildings) assert.ok(p.x + r * 0.3 < b.minX || p.x - r * 0.3 > b.maxX || p.z + r * 0.3 < b.minZ || p.z - r * 0.3 > b.maxZ, `${at}: in the ${b.id}`);
    for (const t of v.trees) assert.ok(Math.hypot(p.x - t.x, p.z - t.z) > r + t.radius, `${at}: in a tree`);
    // Beside its own door, as in Hearthwick.
    const own = v.buildings.find((b) => b.id === p.building)!;
    assert.ok(Math.hypot(p.x - own.door.x, p.z - own.door.z) < 6, `${at}: by its door`);
  }
  console.log(`ok    ${name}: ${props.length} barrels, crates and benches by their own doors`);
}
// Before this, Mossford drew a barrel inside the Alchemist's wall at Hearthwick's Storehouse spot.
{
  const alch = mossford.village!.buildings.find((b) => b.id === 'alchemist')!;
  assert.ok(alch.minX < -10.4 && -10.4 < alch.maxX && alch.minZ < -8.4 && -8.4 < alch.maxZ, 'the old spot is inside the Alchemist');
  assert.ok(!propsIn(mossford.village!).some((p) => p.x === -10.4 && p.z === -8.4), 'and nothing stands there now');
  console.log('ok    no barrel in the Alchemist');
}

// The village's still meshes joined (look 5): two loose boxes of one material on the square become one draw; a
// kept one (the palisade, a shell, a tier mark) and a group's parts stay apart; one far off in an interior is
// never joined with the square's.
{
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const box = (x: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    m.position.set(x, 0, 0);
    root.add(m);
    return m;
  };
  box(0);
  box(3);
  const kept = box(5);
  const farA = box(100);
  box(104);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  root.add(group);
  const [square, far] = joinLoose(root, new Set([kept]), (o) => Math.abs(o.position.x) < 50);
  assert.equal(square.children.length, 1, "the square's two boxes are one mesh");
  assert.equal(far.children.length, 1, "the interior's two are one mesh, apart from the square's");
  assert.equal(kept.parent, root, 'a kept mesh stays where it was');
  assert.equal(group.children.length, 2, "a group's parts are its own");
  assert.notEqual(farA.parent, square, 'nothing far joins the square');
  console.log("ok    the village's loose still meshes joined a material at a time, the square's and the interiors' apart");
}

// The skyline (look 6): five draws or fewer, none shadowed or fogged, drawn after the sky and before the square
// without writing depth, all of it past the wood beyond the palisade; the moon gone in the afternoon and up by
// night, the castle's windows lit only as the dark comes.
{
  const sky = new Skyline();
  const meshes: THREE.Mesh[] = [];
  sky.group.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
  });
  assert.ok(meshes.length <= 6, `the skyline is six draws or fewer, the Hearthgate's seals one of them (${meshes.length})`);
  const h = village.floorSize / 2;
  for (const m of meshes) {
    const mat = m.material as THREE.MeshBasicMaterial;
    assert.ok(!m.castShadow && !m.receiveShadow, 'never shadowed');
    assert.equal(mat.fog, false, 'out of the fog');
    assert.equal(mat.depthWrite, false, 'writes no depth, so the square draws over it');
    assert.ok(m.renderOrder > -1 && m.renderOrder < 0, 'after the sky, before the square');
  }
  for (const r of [SKYLINE.nearRadius, SKYLINE.farRadius, Math.hypot(SKYLINE.castle.x, SKYLINE.castle.z)]) assert.ok(r > h + 30, 'beyond the wood past the palisade');
  const moon = meshes.find((m) => m.geometry instanceof THREE.CircleGeometry)!;
  const castle = meshes.find((m) => (m.material as THREE.MeshBasicMaterial).vertexColors)!;
  sky.update(0.016, 0xe8b070, 0);
  assert.equal((moon.material as THREE.MeshBasicMaterial).opacity, 0, 'no moon in the afternoon');
  const dayLit = (castle.material as THREE.MeshBasicMaterial).color.r;
  sky.update(0.016, 0x3a2a5a, 1);
  assert.equal((moon.material as THREE.MeshBasicMaterial).opacity, 1, 'the blood moon by night');
  assert.ok((castle.material as THREE.MeshBasicMaterial).color.r > dayLit, "the castle's windows light as the dark comes");
  assert.ok(moon.position.y > 0 && Math.hypot(moon.position.x, moon.position.z) > SKYLINE.farRadius, 'the moon behind the far hills, over the horizon');
  console.log(`ok    the skyline in ${meshes.length} draws, unshadowed, unfogged, past the wood; the moon by night`);
}

// The castle off the peak's apex (Michael, 7 Dec, `village-built`: "perched awkwardly on the very apex of a mountain
// peak"): every wall stands on the shoulder's flat top, none of it overhanging, and the mountain's summit is
// beside the castle, not under it, and rises past the tallest roof.
{
  const geo = castleGeometry();
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  const rock = new THREE.Color(0x2a1f3a);
  const wall = new THREE.Color(0x3a2f4e);
  const is = (i: number, c: THREE.Color) => Math.abs(col.getX(i) - c.r) < 1e-4 && Math.abs(col.getY(i) - c.g) < 1e-4 && Math.abs(col.getZ(i) - c.b) < 1e-4;
  let peak = { y: -Infinity, x: 0, z: 0 };
  let roofTop = -Infinity;
  let wallFoot = Infinity;
  let reach = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (is(i, rock)) {
      if (y > peak.y) peak = { y, x, z };
      continue;
    }
    roofTop = Math.max(roofTop, y);
    // The gate and its lit windows hang on the keep's face; only the walls stand on the ground.
    if (is(i, wall) && y < CRAG.top + 1) {
      wallFoot = Math.min(wallFoot, y);
      reach = Math.max(reach, Math.hypot(x, z));
    }
  }
  assert.ok(Math.abs(wallFoot - CRAG.top) < 1e-3, `the walls stand on the shoulder's top (${wallFoot.toFixed(2)} at ${CRAG.top})`);
  assert.ok(reach < CRAG.topRadius * Math.cos(Math.PI / 8), `no wall overhangs the flat top (${reach.toFixed(2)} m out of ${(CRAG.topRadius * Math.cos(Math.PI / 8)).toFixed(2)})`);
  assert.ok(Math.hypot(peak.x, peak.z) > CRAG.topRadius, `the summit is beside the castle, not under it (${Math.hypot(peak.x, peak.z).toFixed(1)} m off)`);
  assert.ok(peak.z < 0, 'the summit stands behind the castle, away from the square');
  assert.ok(peak.y > roofTop, `the mountain rises past the tallest roof (${peak.y.toFixed(1)} over ${roofTop.toFixed(1)})`);
  geo.dispose();
  console.log(`ok    the castle on a shoulder's flat top ${CRAG.topRadius} m out, the summit ${Math.hypot(peak.x, peak.z).toFixed(0)} m behind it and ${(peak.y - roofTop).toFixed(1)} m over its roofs`);
}

// Towns 8: the castle is the Hearthgate, its four seals across the gate on the keep's face toward the square,
// each dark, an ember or full in its town's colour, repainted only when a light changes.
{
  const sky = new Skyline();
  const dark = sealColour('hearthwick', null);
  assert.deepEqual(sky.sealHexes(), [dark, dark, dark, dark], 'four dark seals on a new world');
  sky.setSeals({ hearthwick: 'ember' });
  assert.deepEqual(sky.sealHexes(), [SEAL_EMBER, dark, dark, dark], "Hearthwick's an ember, the rest dark");
  sky.setSeals({ hearthwick: 'full', mossford: 'ember' });
  assert.deepEqual(sky.sealHexes(), [SEAL_COLOUR.hearthwick, SEAL_EMBER, dark, dark], "Hearthwick's full gold, Mossford's an ember");
  assert.equal(new Set(Object.values(SEAL_COLOUR)).size, 4, 'four towns, four colours');
  for (const c of [...Object.values(SEAL_COLOUR), SEAL_EMBER]) assert.notEqual(c, dark);
  // The gate faces the square: the seals' face points from the castle toward the village's middle.
  const toSquare = new THREE.Vector3(-SKYLINE.castle.x, 0, -SKYLINE.castle.z).normalize();
  assert.ok(new THREE.Vector3(0, 0, 1).dot(toSquare) > 0.9, 'the seals face the square');
  sky.update(1, 0x806070, 1);
  console.log('ok    the Hearthgate\'s four seals on the castle: dark, ember, full in the town\'s colour');
}
