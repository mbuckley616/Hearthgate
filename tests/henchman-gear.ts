// Gear for henchmen in the browser's save (Michael, 4 Dec: "allow you to place your items on your
// henchmen"): a piece goes from the bag onto a henchman and back, a henchman wears only its own kit's
// weapons (strict classes), a carried find on one is lost in a wipe as it would be on you, the bag's
// loss never touches what they wear, and it all survives a reload. Run by `npm run check`.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';

// Profile reads the save only when made, so the stub is in place in time.
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);

const p = new Profile();
const sword = { uid: 'g-sword', id: 'steel-sword', rarity: 'common' as const, perk: null, bonus: null };
const bow = { uid: 'g-bow', id: 'elm-shortbow', rarity: 'common' as const, perk: null, bonus: null };
const plate = { uid: 'g-plate', id: 'iron-platebody', rarity: 'common' as const, perk: null, bonus: null };
p.data.bag = p.data.bag.map(() => null);
p.data.bag[0] = sword;
p.data.bag[1] = bow;
p.data.bag[2] = plate;

assert.equal(p.wear(1, 'sword'), false);
assert.equal(p.data.bag[1], bow);
assert.deepEqual(p.henchWorn('sword'), {});
ok('a bow will not go on Garrick: he fights only with a sword');

assert.equal(p.wear(0, 'sword'), true);
assert.equal(p.wear(2, 'sword'), true);
assert.equal(p.data.bag[0], null);
assert.deepEqual(p.henchWorn('sword'), { weapon: sword, body: plate });
assert.notEqual(p.data.worn.weapon?.uid, 'g-sword');
ok('the sword and the platebody go from your bag onto Garrick, and you keep your own');

assert.equal(p.takeOffTo('body', 5, 'sword'), true);
assert.equal(p.data.bag[5], plate);
assert.equal(p.takeOff('weapon', 'sword'), true);
assert.deepEqual(p.henchWorn('sword'), {});
assert.equal(p.wear(5, 'sword') && p.wear(p.data.bag.findIndex((i) => i?.uid === 'g-sword'), 'sword'), true);
ok("his weapon comes off (he keeps the Tavern's plain one), unlike yours, and goes back on");

const fresh = new Profile();
assert.deepEqual(fresh.henchWorn('sword'), { weapon: sword, body: plate });
ok('a reload finds Garrick dressed');

// A find carried on this run (D3) put on Bryn is lost in a wipe, as it would be on you.
const found = { uid: 'found-cap', id: 'leather-coif', rarity: 'common' as const, perk: null, bonus: null };
p.data.bag[7] = found;
p.data.carried = ['found-cap'];
assert.equal(p.wear(7, 'bow'), true);
assert.equal(p.loseCarried(), 1);
assert.deepEqual(p.henchWorn('bow'), {});
assert.equal(p.loseBag() >= 0, true);
assert.deepEqual(p.henchWorn('sword'), { weapon: sword, body: plate });
ok('a carried find on Bryn goes with a wipe; what Garrick wears is never lost with the bag');
