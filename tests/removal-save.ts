// The progression cut's removal (the removal item's gate, as far as it has gone): an old save that
// still holds what has been taken out loads clean. Combo mastery's counts are dropped from the save
// and never ride the loadout, and the server's reader passes an old loadout's counts by. Runes: the
// pouch goes, a socketed weapon comes out bare wherever it lies (worn, bag, stash), and the server
// passes an old page's runes by on a loadout's mods and on an item. The talent board: its ranks are
// dropped (nothing refunded) and an old page's board is passed by. The specializations, their
// elements and trees: dropped from the save, and an old page's passed by. Champion points: refunded
// as coin once, the key removed. Run by `npm run check`.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';
import { readGearItem, readLoadout } from '../shared/src/net/validate';
import { championXpFor } from '../shared/src/sim/champion';
import { tuning } from '../shared/src/config/tuning';

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);

store.set(
  'hearthgate.profile.v2',
  JSON.stringify({
    version: 2,
    xp: { sword: 900, bow: 0, staff: 0 },
    runs: 0,
    wins: 0,
    coin: 12,
    name: 'Old',
    heroClass: 'knight',
    mastery: { shatter: 299, detonate: 12 },
    runes: { blades: 2, drain: 1 },
    talents: { sword: { might: 7, haste: 3 }, bow: {}, staff: {} },
    spec: { sword: 'spellblade', staff: 'necromancer' },
    elements: { sword: 'frost' },
    tree: { sword: ['lingering-flame'], staff: ['marrow'] },
    worn: { weapon: { uid: 'w1', id: 'steel-sword', rarity: 'rare', perk: null, bonus: null, runes: ['blades', 'whip'] } },
    bag: [{ uid: 'b1', id: 'steel-sword', rarity: 'common', perk: null, bonus: null, runes: ['whip'] }],
  }),
);
store.set(
  'hearthgate.village.v1',
  JSON.stringify({ stash: [{ uid: 's1', id: 'steel-sword', rarity: 'rare', perk: null, bonus: null, runes: ['blades'] }] }),
);
const p = new Profile();
assert.equal('mastery' in p.data, false);
assert.equal(p.data.coin, 12);
const lo = p.loadout();
assert.equal('mastery' in lo, false);
ok('an old save with combo mastery loads with none, its coin and class kept');

const read = readLoadout({ ...lo, mastery: { shatter: 299 } });
assert.ok(read, 'an old page sending mastery is not refused');
assert.equal('mastery' in read, false);
ok('a loadout still carrying mastery is read, the counts passed by');

assert.equal('runes' in p.data, false, 'the rune pouch is gone');
assert.equal(p.data.worn.weapon?.uid, 'w1', 'the socketed weapon stays worn');
assert.equal('runes' in p.data.worn.weapon!, false);
assert.equal(p.data.bag[0]?.uid, 'b1');
assert.equal('runes' in p.data.bag[0]!, false);
assert.equal('runes' in (lo.mods ?? {}), false);
ok('an old save with runes loads with its weapons bare and no pouch');

const stashed = p.stash().find((i) => i?.uid === 's1');
assert.ok(stashed, 'the stashed weapon is kept');
assert.equal('runes' in stashed, false);
ok('a stashed weapon comes out of its sockets too');

const oldMods = readLoadout({ ...lo, mods: { ...lo.mods, runes: ['blades'] } });
assert.ok(oldMods, 'an old page sending runes on its mods is not refused');
assert.equal('runes' in (oldMods.mods ?? {}), false);
const item = readGearItem({ uid: 'x', id: 'steel-sword', rarity: 'rare', perk: null, bonus: null, runes: ['blades', 'whip'] });
assert.ok(item && !('runes' in item), 'an old item with runes is read bare');
ok('the server passes runes by on a loadout and on an item');

assert.equal('talents' in p.data, false, 'the talent board is gone from the save');
assert.equal('talents' in lo, false, 'and never rides the loadout');
const oldBoard = readLoadout({ ...lo, talents: { sword: { might: 7 }, bow: {}, staff: {} } });
assert.ok(oldBoard && !('talents' in oldBoard), 'an old page sending a board is read, the board passed by');
ok('an old save with a talent board loads without it, and the server passes an old board by');

for (const key of ['spec', 'elements', 'tree']) {
  assert.equal(key in p.data, false, `${key} is gone from the save`);
  assert.equal(key in lo, false, `${key} never rides the loadout`);
}
const oldSpecs = readLoadout({ ...lo, spec: { sword: 'spellblade' }, elements: { sword: 'frost' }, tree: { sword: ['lingering-flame'] } });
assert.ok(oldSpecs, 'an old page sending specializations is not refused');
for (const key of ['spec', 'elements', 'tree']) assert.equal(key in oldSpecs, false);
ok('an old save with specializations and trees loads without them, and the server passes them by');

// Champion points: an old key's earned points, spent or not, come back as coin once, and the key goes.
{
  const before = new Profile().data.coin;
  const xp = championXpFor(4) + 10;
  store.set('hearthgate.champion.v1', JSON.stringify({ xp, ranks: { precision: 3, vitality: 1 }, slots: ['teamwork'] }));
  const refunded = new Profile();
  assert.equal(refunded.data.coin, before + 4 * tuning.village.championRefundCoinPerPoint, 'four points earned, four refunded');
  assert.equal(store.has('hearthgate.champion.v1'), false, 'the key goes');
  assert.equal('champion' in refunded.loadout(), false, 'no champion points ride the loadout');
  assert.equal(new Profile().data.coin, refunded.data.coin, 'paid once: a reload pays nothing more');
  store.set('hearthgate.champion.v1', '{oops');
  assert.equal(new Profile().data.coin, refunded.data.coin, 'a damaged key pays nothing');
  assert.equal(store.has('hearthgate.champion.v1'), false, 'and goes too');
  ok('an old save with champion points loads with them refunded as coin, once, and the key gone');
}
