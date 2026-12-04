// Rooms that rise (dungeon scale 2): a rising room's vault arches under its own walls' tops, the
// halls have none; and a fight or rising room's doorways are arched on its own face. Run by `npm run check`.
import assert from 'node:assert/strict';
import { buildFloorWorld, floorLevel } from '@hearthgate/shared/level/floor';
import { WALL_H, type Side } from '@hearthgate/shared/level/kit';
import { buildDoorArch, buildVault } from '../client/src/render/FloorView';

let vaults = 0;
for (const seed of [7, 4242, 90001]) {
  const layout = floorLevel({ seed, floor: 1, floors: 3, pieces: 20 }).dungeon!;
  for (const p of layout.pieces) {
    const v = buildVault(p);
    if (p.wallH === WALL_H || p.ramp) {
      assert.equal(v, null, `${p.kind} has no vault`);
      continue;
    }
    assert.ok(v, `${p.kind} at ${p.wallH} m has a vault`);
    vaults++;
    v.geometry.computeBoundingBox();
    const bb = v.geometry.boundingBox!;
    assert.ok(bb.max.y <= p.top + p.wallH + 0.5, `${p.kind}'s vault stays under its walls' tops`);
    assert.ok(v.springY > p.top + 3.5, `${p.kind}'s vault springs above the doorways`);
    assert.ok(bb.min.x >= p.inner.minX - 0.5 && bb.max.x <= p.inner.maxX + 0.5 && bb.min.z >= p.inner.minZ - 0.5 && bb.max.z <= p.inner.maxZ + 0.5, `${p.kind}'s vault spans only its room`);
  }
}
assert.ok(vaults > 0);
console.log(`ok    ${vaults} rising rooms on three seeds each vaulted under their own walls, no hall vaulted`);

// Doorways that say what is behind them: an arch on a fight or rising room's lintel, none on a hall's.
let arches = 0;
for (const seed of [7, 4242]) {
  const level = floorLevel({ seed, floor: 1, floors: 3, pieces: 20 });
  const layout = level.dungeon!;
  for (const c of buildFloorWorld(level).colliders) {
    const m = c.kind === 'box' ? /^lintel-(\d+)-([nsew])-/.exec(c.id) : null;
    if (!m || c.kind !== 'box') continue;
    const p = layout.pieces[Number(m[1])];
    const g = buildDoorArch(c, m[2] as Side, p);
    if (!(p.fight || p.wallH > WALL_H) || p.ramp) {
      assert.equal(g, null, `${p.kind}'s doorway has no arch`);
      continue;
    }
    if (!g) continue;
    arches++;
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    assert.ok(bb.max.y <= c.max.y + 0.05, `${p.kind}'s arch stays under its wall's top`);
    assert.ok(bb.min.y >= c.min.y - 3.3, `${p.kind}'s arch stands on the floor`);
    // On the room's side of the wall: its middle inside the piece's bounds.
    const cx = (bb.min.x + bb.max.x) / 2;
    const cz = (bb.min.z + bb.max.z) / 2;
    assert.ok(cx > p.bounds.minX && cx < p.bounds.maxX && cz > p.bounds.minZ && cz < p.bounds.maxZ, `${p.kind}'s arch is on its own face`);
    // Clear of the doorway's opening: nothing of it inside the gap below the lintel.
    const along = m[2] === 'n' || m[2] === 's' ? [bb.min.x, bb.max.x, c.min.x, c.max.x] : [bb.min.z, bb.max.z, c.min.z, c.max.z];
    assert.ok(along[0] < along[2] && along[1] > along[3], `${p.kind}'s arch frames the doorway`);
  }
}
assert.ok(arches > 0);
console.log(`ok    ${arches} doorways arched on two seeds, each on its room's face, framing the gap, under the wall's top`);
