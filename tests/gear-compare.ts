// Better or worse at a glance (menus 4): an item against what is worn in its slot. Run by `npm run check`.
import assert from 'node:assert/strict';
import { CATALOGUE, type GearItem } from '@hearthgate/shared/sim/catalogue';
import { compareToWorn, gearMarks } from '../client/src/ui/gearCompare';

const item = (uid: string, id: string, rarity: 'common' | 'rare' = 'common'): GearItem => ({ uid, id, rarity, perk: null, bonus: null });
for (const id of ['bronze-sword', 'steel-sword', 'oak-shortbow', 'iron-medHelm']) assert.ok(CATALOGUE.has(id), id);
const bronze = item('a', 'bronze-sword');
const steel = item('b', 'steel-sword');
assert.equal(compareToWorn(steel, { weapon: bronze }), 'up', 'steel over worn bronze');
assert.equal(compareToWorn(bronze, { weapon: steel }), 'down');
assert.equal(compareToWorn(item('c', 'bronze-sword', 'rare'), { weapon: bronze }), 'up', 'a rare breaks a tie');
assert.equal(compareToWorn(item('d', 'bronze-sword'), { weapon: bronze }), null, 'the same is neither');
assert.equal(compareToWorn(bronze, { weapon: bronze }), null, 'what is worn gets no arrow');
assert.equal(compareToWorn(item('e', 'oak-shortbow'), { weapon: bronze }), null, 'another style is another way to fight');
assert.equal(compareToWorn(item('f', 'iron-medHelm'), {}), 'up', 'anything betters an empty slot');
assert.equal(compareToWorn(item('g', 'steel-sword'), { weapon: bronze }), 'up', 'a shelf item (no uid yet) compares too');
assert.match(gearMarks(steel, { weapon: bronze }), /gear-cmp up/);
assert.match(gearMarks(item('h', 'steel-sword', 'rare'), { weapon: bronze }), /gear-gem rare/);
assert.doesNotMatch(gearMarks(steel, { weapon: bronze }), /gear-gem/, 'a common has no gem');
console.log('ok    better or worse than worn: an arrow by tier, rarity breaking a tie; a rare gem');
