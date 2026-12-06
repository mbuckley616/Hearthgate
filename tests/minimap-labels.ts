// The minimap's words (critic, 19 Nov): every boss hall said WARDEN, the Gravehand's, Grubnose's,
// the Mason's and the King's too. Run by `npm run check`.
import assert from 'node:assert/strict';
import { heightMarks, pieceLabel } from '../client/src/ui/Minimap';
import { floorLevel } from '@hearthgate/shared/level/floor';
import { floorSpecFor, readRunPlan } from '@hearthgate/shared/game/runPlan';

assert.equal(pieceLabel('boss'), 'BOSS');
assert.equal(pieceLabel('entrance'), 'IN');
assert.equal(pieceLabel('rest'), 'REST');
console.log('ok    a boss hall reads BOSS on the map, whoever waits in it');

// Dungeon scale 5: a room with height marks its gallery pale, its stair with the climb's arrow, its pit black.
{
  const spec = { ...floorSpecFor(readRunPlan({ seed: 1051, floors: 3, size: 'medium', difficulty: 1, type: 'hauntedCrypt' }), 1), heights: 'gallery' as const };
  const h = floorLevel(spec).dungeon!.heights!;
  const marks = heightMarks(h, false);
  const lum = (fill: string) => fill.match(/\d+/g)!.slice(0, 3).reduce((a, b) => a + Number(b), 0);
  assert.equal(marks.length, 3);
  const [ledge, stair, pit] = marks;
  assert.ok(lum(ledge.fill) > lum(stair.fill) && lum(stair.fill) > lum(pit.fill));
  assert.equal(stair.up, h.stairs[0].up);
  assert.ok(pit.edge);
  console.log('ok    a room with height marks its gallery, its stair\'s climb and its pit on the map');
}
