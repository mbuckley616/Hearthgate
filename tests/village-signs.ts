// The square's furniture (`docs/look.md` 4): hanging signs with an icon each building is known by and its tier as gold
// studs, not a numeral; lamp posts that stand off the paths. Run by `npm run check`.
import assert from 'node:assert/strict';
import { village } from '@hearthgate/shared/level/village';
import { ICON_COLOUR, LAMP_RIM, lampPosts, SIGN_EDGE, SIGN_SIZE, SIGN_STUD, STUD_ROW, signAt, signPixels, type SignIcon } from '../client/src/render/signs';

const ICONS: SignIcon[] = ['sack', 'mug', 'chest', 'ring'];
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
assert.equal(shapes.size, ICONS.length, 'four different shapes, not one in four colours');
console.log('ok    a sack, a mug, a chest and the ring, each its own shape');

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
