// The class on the browser's save (the classes item): a hero with no class has the class screen still
// to open, an old save's suggestion comes from its highest weapon, taking a class moves what it may not
// wear into the bag (or Marta's stash) and puts one of its weapons in hand, the class rides on the
// loadout and the server's reader takes it, the bag will not put another class's piece on, and it all
// survives a reload. Run by `npm run check`.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';
import { readLoadout } from '../shared/src/net/validate';
import { entryOf } from '../shared/src/sim/catalogue';
import { xpForLevel } from '../shared/src/sim/gear';

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);
const item = (uid: string, id: string) => ({ uid, id, rarity: 'common' as const, perk: null, bonus: null });

// An old save: staff the highest weapon, a sword in hand and a platebody on.
store.set(
  'hearthgate.profile.v2',
  JSON.stringify({
    version: 2,
    xp: { sword: 400, bow: 0, staff: 900 },
    bag: [item('b-bow', 'ash-shortbow'), item('b-staff', 'ash-staff')],
    worn: { weapon: item('w-sword', 'steel-sword'), body: item('w-plate', 'iron-platebody') },
    talents: {},
    runs: 0,
    wins: 0,
    coin: 0,
    name: 'Old',
  }),
);
const p = new Profile();
assert.equal(p.needsClass(), true);
assert.equal(p.suggestedClass(), 'sorceress');
assert.equal(p.loadout().heroClass, undefined);
ok('an old save with no class still has the class screen to open, the Sorceress suggested from its staff');

p.chooseClass('sorceress');
assert.equal(p.needsClass(), false);
assert.equal(p.data.worn.weapon?.uid, 'b-staff');
assert.equal(p.data.worn.body, undefined);
const bagIds = p.data.bag.filter(Boolean).map((i) => i!.uid).sort();
assert.deepEqual(bagIds, ['b-bow', 'w-plate', 'w-sword']);
ok('taking the Sorceress puts the staff in hand and the sword and platebody in the bag');

const lo = p.loadout();
assert.equal(lo.heroClass, 'sorceress');
assert.equal(readLoadout(JSON.parse(JSON.stringify(lo)))?.heroClass, 'sorceress');
ok('the class rides on the loadout and the server reads it back');

const swordAt = p.data.bag.findIndex((i) => i?.uid === 'w-sword');
assert.equal(p.wear(swordAt), false);
assert.equal(p.readyWeapon('sword'), false);
assert.equal(p.readyWeapon('bow'), false);
assert.equal(p.nextWeapon(), null);
assert.equal(p.data.worn.weapon?.uid, 'b-staff');
ok('a Sorceress cannot put on the sword, and 1, 2 and X pass the sword and bow by');

const again = new Profile();
assert.equal(again.data.heroClass, 'sorceress');
assert.equal(again.needsClass(), false);
ok('the class survives a reload');

// A Rogue with no daggers in the bag gets the plain pair; a full bag sends the rest to the stash.
const r = new Profile();
r.data.bag = r.data.bag.map((_, i) => item(`fill-${i}`, 'ash-staff'));
r.data.worn = { weapon: item('w-sword2', 'steel-sword'), body: item('w-plate2', 'iron-platebody') };
r.chooseClass('rogue');
assert.equal(entryOf(r.data.worn.weapon!).shape.id, 'daggers');
const stashed = r.stash().filter(Boolean).map((i) => i!.uid).sort();
assert.deepEqual(stashed, ['w-plate2', 'w-sword2']);
assert.equal(readLoadout(JSON.parse(JSON.stringify(r.loadout())))?.heroClass, 'rogue');
ok('a Rogue with a full bag gets the plain daggers, and the sword and plate go to the stash, nothing lost');

// An edited save whose class cannot wear its weapon is put right on load.
store.set('hearthgate.profile.v2', JSON.stringify({ ...JSON.parse(store.get('hearthgate.profile.v2')!), heroClass: 'knight', worn: { weapon: item('x-bow', 'ash-shortbow') }, bag: [item('x-sword', 'bronze-sword')] }));
const k = new Profile();
assert.equal(k.data.heroClass, 'knight');
assert.equal(k.data.worn.weapon?.uid, 'x-sword');
assert.notEqual(readLoadout(JSON.parse(JSON.stringify(k.loadout()))), null);
ok('a Knight saved with a bow in hand loads with the sword in hand instead, a loadout the server takes');

store.set('hearthgate.profile.v2', JSON.stringify({ ...JSON.parse(store.get('hearthgate.profile.v2')!), heroClass: 'wizard' }));
assert.equal(new Profile().needsClass(), true);
ok('an unknown class reads as none, so the class screen opens');

// The cards learned (the cards item): a Knight at level 9 learns two, the loadout carries them and the
// server takes it; another class's or one past the level is refused; a new class keeps only the shared
// list's; an edited save drops what it could not have.
{
  const x = xpForLevel(9);
  store.set('hearthgate.profile.v2', JSON.stringify({ version: 2, xp: { sword: x, bow: x, staff: x }, bag: [], worn: { weapon: item('c-sword', 'bronze-sword') }, talents: {}, runs: 0, wins: 0, coin: 0, name: 'Card', heroClass: 'knight' }));
  const c = new Profile();
  assert.equal(c.learnCard('rogue.smoke-bomb'), false);
  assert.equal(c.learnCard('knight.blade-tempest'), false);
  assert.equal(c.learnCard('knight.shield-rush'), true);
  assert.equal(c.learnCard('shared.full-chain'), true);
  assert.deepEqual(readLoadout(JSON.parse(JSON.stringify(c.loadout())))?.cards, ['knight.shield-rush', 'shared.full-chain']);
  assert.deepEqual(new Profile().cards, ['knight.shield-rush', 'shared.full-chain']);
  ok('a Knight learns Shield Rush and Full Chain, refused a Rogue card and a level-50 one; the server takes the loadout and a reload keeps them');

  c.chooseClass('ranger');
  assert.deepEqual(c.cards, ['shared.full-chain']);
  ok('taking another class keeps only the shared list\'s cards');

  store.set('hearthgate.profile.v2', JSON.stringify({ ...JSON.parse(store.get('hearthgate.profile.v2')!), cards: ['shared.full-chain', 'ranger.wildwood', 'knight.mercy', 42] }));
  const e = new Profile();
  assert.deepEqual(e.cards, ['shared.full-chain']);
  assert.notEqual(readLoadout(JSON.parse(JSON.stringify(e.loadout()))), null);
  ok('an edited save drops cards past its level, another class\'s and junk, so the server takes it');
}

// Slots 1 and 2 and the attunement (the cards item): a learned ability card goes on a slot, swapping
// with the other when it is already there; the loadout carries it and the server takes it; a reload
// keeps it; an edited save's slot it does not know goes back to the class's two.
{
  const x = xpForLevel(10);
  store.set('hearthgate.profile.v2', JSON.stringify({ version: 2, xp: { sword: x, bow: x, staff: x }, bag: [], worn: { weapon: item('s-staff', 'oak-staff') }, talents: {}, runs: 0, wins: 0, coin: 0, name: 'Slot', heroClass: 'sorceress' }));
  const s = new Profile();
  assert.deepEqual(s.slots, ['frostRing', 'blink']);
  assert.equal(s.slotAbility(0, 'sorceress.thorn-ring'), false);
  assert.equal(s.learnCard('sorceress.thorn-ring'), true);
  assert.equal(s.learnCard('sorceress.curse-ring'), true);
  assert.equal(s.learnCard('sorceress.fire-bolts'), true);
  assert.equal(s.slotAbility(0, 'sorceress.thorn-ring'), true);
  assert.deepEqual(s.slots, ['sorceress.thorn-ring', 'blink']);
  assert.equal(s.slotAbility(1, 'sorceress.thorn-ring'), true);
  assert.deepEqual(s.slots, ['blink', 'sorceress.thorn-ring']);
  assert.equal(s.attune('sorceress.frost-bolts'), false);
  assert.equal(s.attune('sorceress.fire-bolts'), true);
  const l = readLoadout(JSON.parse(JSON.stringify(s.loadout())));
  assert.deepEqual(l?.slotted, ['blink', 'sorceress.thorn-ring']);
  assert.equal(l?.attunement, 'sorceress.fire-bolts');
  const again = new Profile();
  assert.deepEqual(again.slots, ['blink', 'sorceress.thorn-ring']);
  assert.equal(again.attunement, 'sorceress.fire-bolts');
  ok('a Sorceress slots Thorn Ring, swaps it to slot 2 and wears Fire Bolts; the server takes it and a reload keeps it');

  assert.equal(again.slotAbility(0, 'frostRing'), true);
  assert.equal(again.slotAbility(1, 'blink'), true);
  assert.equal(again.data.slotted, undefined);
  ok('the class\'s own two in their places leave nothing slotted on the save');

  store.set('hearthgate.profile.v2', JSON.stringify({ ...JSON.parse(store.get('hearthgate.profile.v2')!), slotted: ['sorceress.grave-call', 'blink'], attunement: 'sorceress.storm-bolts' }));
  const e = new Profile();
  assert.deepEqual(e.slots, ['frostRing', 'blink']);
  assert.equal(e.attunement, undefined);
  assert.notEqual(readLoadout(JSON.parse(JSON.stringify(e.loadout()))), null);
  ok('an edited save\'s unknown slot and attunement go back to the class\'s two and plain bolts');
}
