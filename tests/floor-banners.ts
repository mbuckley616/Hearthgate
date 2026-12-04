// A dungeon floor shows no gold banners (Michael, 4 Dec: "The Bold Yellow text that pops up at different
// intervals in the dungeons can be discarded"): rooms, clears, the rest room and a boss's roar alike.
// The switch on the panel brings them back. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import type { SimEvent } from '@hearthgate/shared/sim/types';
import { floorBanners } from '../client/src/ui/RunUi';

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
