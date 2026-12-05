// The death card's lost and kept rows (menus 9): the bag's lost items and the pocket's kept ones as icons, with
// the lumber and stone lost and the coin kept. Run by `npm run check`.
import assert from 'node:assert/strict';
import type { GearItem } from '../shared/src/sim/catalogue';
import { FALL_ROW_ITEMS, emptyFall, fallRowsHtml } from '../client/src/ui/fallCost';

const item = (n: number): GearItem => ({ uid: `u${n}`, id: 'iron-sword', rarity: n % 2 ? 'rare' : 'common', perk: null }) as GearItem;
const icon = () => 'data:x';
assert.equal(fallRowsHtml(emptyFall(), icon), '', 'nothing lost or kept: no rows');

const html = fallRowsHtml({ lost: [item(1), item(2), item(3)], lumber: 12, stone: 0, kept: [item(4)], coin: 40 }, icon);
const lost = html.slice(html.indexOf('fall-row lost'), html.indexOf('fall-row kept'));
const kept = html.slice(html.indexOf('fall-row kept'));
assert.equal(lost.match(/<img class="fall-item/g)?.length, 3, 'lost: each item an icon');
assert.ok(lost.includes('res-lumber') && lost.includes('>12<'), 'lost: the lumber in the bag, with its count');
assert.ok(!lost.includes('res-stone'), 'lost: no stone shown when none was lost');
assert.equal(kept.match(/<img class="fall-item/g)?.length, 1, 'kept: the pocket item');
assert.ok(kept.includes('res-coin') && kept.includes('>40<'), 'kept: the coin, safe');
assert.ok(kept.includes('lock-icon'), 'kept: under a lock, as the pocket is drawn');
assert.ok(!/[A-Za-z]{4,} [a-z]{3,}/.test(html.replace(/<[^>]*>/g, ' ')), 'no sentence on the rows');

const many = fallRowsHtml({ ...emptyFall(), lost: Array.from({ length: 13 }, (_, i) => item(i)) }, icon);
assert.equal(many.match(/<img class="fall-item/g)?.length, FALL_ROW_ITEMS, 'a long row shows the first few');
assert.ok(many.includes(`+${13 - FALL_ROW_ITEMS}`), 'and the rest as a count');
assert.ok(!many.includes('fall-row kept'), 'nothing kept: no kept row');
console.log('ok    death card: the lost and kept rows as icons');
