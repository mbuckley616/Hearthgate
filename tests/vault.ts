// Rooms that rise (dungeon scale 2): a rising room's vault arches under its own walls' tops, the
// halls have none, and the view hides it once the camera is above where it springs. Run by `npm run check`.
import assert from 'node:assert/strict';
import { floorLevel } from '@hearthgate/shared/level/floor';
import { WALL_H } from '@hearthgate/shared/level/kit';
import { buildVault } from '../client/src/render/FloorView';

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
