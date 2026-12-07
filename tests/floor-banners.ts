// A dungeon floor shows no gold banners (Michael, 4 Dec: "The Bold Yellow text that pops up at different
// intervals in the dungeons can be discarded"): rooms, clears, the rest room and a boss's roar alike.
// The switch on the panel brings them back. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import type { SimEvent } from '@hearthgate/shared/sim/types';
import { arrivalLine, floorBanners, legOf, runTitle } from '../client/src/ui/RunUi';

const spec = { seed: 1, floor: 3, floors: 3, pieces: 20 } as FloorSpec;
const events = [
  { kind: 'waveStart', wave: 2, title: 'The ossuary' },
  { kind: 'waveCleared', wave: 2 },
  { kind: 'rested' },
  { kind: 'roar', phase: 2 },
  { kind: 'reinforcements' },
  { kind: 'waveStart', wave: 5, boss: true, title: 'x' },
] as unknown as SimEvent[];

assert.equal(tuning.look.floorBanners, false);
assert.deepEqual(floorBanners(events, spec), []);
console.log('ok    a dungeon floor pops up no banners: rooms, clears, the rest room and roars all quiet');

tuning.look.floorBanners = true;
const back = floorBanners(events, spec);
tuning.look.floorBanners = false;
assert.equal(back.length, 6);
assert.equal(back[0][0], tuning.dungeon.shutDoors ? 'Room 2  ·  the doors are shut' : 'Room 2');
assert.deepEqual(back[5], ['The last hall', 'The Warden']);
console.log('ok    with look.floorBanners on they come back as they were');

// A road (towns 3) names itself, counts stretches and ends at a camp or the gatehouse, never the Crypt's Warden.
const road = { seed: 1, floor: 1, floors: 2, pieces: 12, road: true } as FloorSpec;
const lastRoad = { ...road, floor: 2 };
assert.equal(runTitle(road), 'The road to Mossford');
assert.equal(legOf(road), 'stretch 1 of 2');
assert.equal(arrivalLine(road), 'The road to Mossford, stretch 1 of 2  ·  a camp at the far end  ·  M for the map');
assert.equal(arrivalLine(lastRoad), 'The road to Mossford, stretch 2 of 2  ·  the gatehouse at the far end  ·  M for the map');
assert.ok(!/Crypt|Warden|floor/.test(arrivalLine(road) + arrivalLine(lastRoad)));
assert.equal(arrivalLine(spec), 'Haunted Crypt, floor 3 of 3  ·  the Warden waits at the far end  ·  M for the map');
tuning.look.floorBanners = true;
const roadBanners = floorBanners(events, lastRoad);
tuning.look.floorBanners = false;
assert.deepEqual(roadBanners[0], ['Ambush 2  ·  the road is blocked', 'The ossuary']);
assert.deepEqual(roadBanners[5], ['The gatehouse', 'Its guards bar the road']);
console.log('ok    a road names itself: "The road to Mossford, stretch 1 of 2", a camp or the gatehouse at the far end');
