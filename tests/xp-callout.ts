// Michael, 4 Dec: "XP callouts when we defeat enemies". The browser sums its own hits on an enemy,
// capped at its health, and calls out that XP on the killing blow, its own or another's. Run by
// `npm run check`.
import assert from 'node:assert/strict';
import { XpCallouts } from '../client/src/render/xpCallout';

const x = new XpCallouts();
assert.equal(x.hit(1, true, 30, false, 100, 1), 0);
assert.equal(x.hit(1, true, 30, false, 100, 1), 0);
assert.equal(x.hit(1, false, 25, false, 100, 1), 0);
// The ally's last blow kills: the player earned the 60 they dealt.
assert.equal(x.hit(1, false, 15, true, 100, 1), 60);
console.log('ok    an ally\'s killing blow calls out what the player dealt');

// The overkill is not counted: 80 then a 500-point heavy on a 100-health enemy is 100.
x.hit(2, true, 80, false, 100, 2);
assert.equal(x.hit(2, true, 500, true, 100, 2), 200);
console.log('ok    overkill capped at the enemy\'s health, times xpPerDamage');

// An enemy the player never touched gives no callout.
assert.equal(x.hit(3, false, 100, true, 100, 1), 0);
console.log('ok    no hits of the player\'s, no callout');
