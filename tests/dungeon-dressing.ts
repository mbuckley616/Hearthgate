// Each dungeon's one dressing (Michael, 4 Dec, A on "Dungeons that look different"): every story
// dungeon and open type gets one, it stays inside its rooms, the upright kinds keep clear of
// doorways and pillars, and a floor's dressing is a draw or two. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import { STORY } from '@hearthgate/shared/game/portalChoice';
import { floorLevel, insidePiece, pieceAt } from '@hearthgate/shared/level/floor';
import { buildDressing, dressingKind, dressingSpots } from '../client/src/render/dressing';
import { dungeonLookKey } from '../client/src/render/look';

const keys = [...STORY.map((s) => dungeonLookKey({ story: s.id, type: s.type })), 'hauntedCrypt', 'goblinWarrens'];
const kinds = new Set(keys.map((k) => dressingKind(k)));
assert.ok(!kinds.has(null));
assert.equal(kinds.size, 6);
console.log(`ok    ${keys.length} looks dressed in ${kinds.size} kinds: ${[...kinds].join(', ')}`);

for (const seed of [11, 202, 3003]) {
  const layout = floorLevel({ seed, floor: 1, floors: 3, pieces: 18 }).dungeon!;
  for (const kind of kinds) {
    const spots = dressingSpots(layout, kind!);
    assert.ok(spots.length >= layout.pieces.length / 3, `${kind} on seed ${seed}: ${spots.length} for ${layout.pieces.length} pieces`);
    for (const s of spots) {
      const i = pieceAt(layout, s.x, s.z);
      assert.ok(i >= 0 && insidePiece(layout.pieces[i], s.x, s.z), `${kind} at ${s.x},${s.z} is inside a piece`);
      const p = layout.pieces[i];
      if (kind === 'skulls' || kind === 'candles' || kind === 'crystals') {
        for (const d of p.doors) assert.ok(Math.hypot(d.x - s.x, d.z - s.z) >= 2.2, 'clear of a doorway');
        for (const pl of p.pillars) assert.ok(Math.hypot(pl.x - s.x, pl.z - s.z) >= pl.radius + 1.3, 'clear of a pillar');
      }
    }
    const g = buildDressing(layout, keys.find((k) => dressingKind(k) === kind)!);
    assert.ok(g.children.length >= 1 && g.children.length <= 2, `${kind} is ${g.children.length} meshes`);
  }
}
console.log('ok    on three seeds each kind lies inside its rooms, the upright ones clear of doors and pillars, in one or two meshes');

tuning.dungeonLook.dressing = false;
assert.equal(buildDressing(floorLevel({ seed: 11, floor: 1, floors: 3, pieces: 18 }).dungeon!, 'mossgate').children.length, 0);
tuning.dungeonLook.dressing = true;
console.log('ok    the switch takes it all away');
