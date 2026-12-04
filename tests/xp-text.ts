// The hero screen's progress to the next level in numbers (Michael, 4 Dec), the player's and each
// henchman's. Run by `npm run check`.
import assert from 'node:assert/strict';
import { maxLevel, xpForLevel } from '@hearthgate/shared/sim/gear';
import { xpToNext } from '../client/src/ui/xpText';

const step = xpForLevel(4) - xpForLevel(3);
assert.equal(xpToNext(xpForLevel(3) + 10), `10 / ${step.toLocaleString('en-US')} XP to level 4`);
assert.equal(xpToNext(0), `0 / ${xpForLevel(2).toLocaleString('en-US')} XP to level 2`);
assert.equal(xpToNext(xpForLevel(maxLevel()) + 999), 'Max level');
assert.equal(xpToNext(xpForLevel(12) + 5, 12), 'Held at level 12 by the Tavern');
assert.match(xpToNext(xpForLevel(11) + 5, 12), /XP to level 12$/);
console.log('ok    XP to the next level, max, and the Tavern\'s cap');
