// Costs as icons (menus 4): have over need, the short ones marked, the unasked left out. Run by `npm run check`.
import assert from 'node:assert/strict';
import { canPay, costRow, shortBy } from '../client/src/ui/costIcons';

const need = { lumber: 20, stone: 10, coin: 0 };
const row = costRow(need, { lumber: 0, stone: 12, coin: 5 });
assert.match(row, /cost-part short" data-res="lumber"/, 'no lumber is short');
assert.match(row, /cost-part ok" data-res="stone"/, 'enough stone is ok');
assert.doesNotMatch(row, /data-res="coin"/, 'a price with no coin shows no coin');
assert.match(row, /<span class="have">0<\/span>\/20/, 'have over need');
assert.match(row, /res-icon res-lumber/);
assert.doesNotMatch(costRow(need), /short|ok"/, 'a later tier: the need alone, unmarked');
assert.deepEqual(shortBy(need, { lumber: 5, stone: 10, coin: 0 }), { lumber: 15, stone: 0, coin: 0 });
assert.equal(canPay(need, { lumber: 20, stone: 10, coin: 0 }), true);
assert.equal(canPay(need, { lumber: 19, stone: 10, coin: 0 }), false);
console.log('ok    costs as icons: have over need, short ones marked');
