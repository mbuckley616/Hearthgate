// The crossed crest (the classes item): another class's piece in the hero's bag is marked with a crest of
// a class that may wear it, and the hero screen names who can; nothing before a class is picked, and
// nothing on what the class may wear (a cape is anyone's). Run by `npm run check`.
import assert from 'node:assert/strict';
import { crestFor, crestHtml, crestLine } from '../client/src/ui/classCrest';

const item = (id: string) => ({ uid: id, id, rarity: 'common' as const, perk: null, bonus: null });
assert.equal(crestFor(item('ash-shortbow'), 'knight'), 'ranger');
assert.equal(crestFor(item('bronze-daggers'), 'knight'), 'rogue');
assert.equal(crestFor(item('ash-staff'), 'ranger'), 'sorceress');
assert.equal(crestFor(item('iron-platebody'), 'sorceress'), 'knight');
assert.equal(crestFor(item('bronze-sword'), 'knight'), null);
assert.equal(crestFor(item('ash-shortbow'), undefined), null);
console.log('ok    a bow is the Ranger\'s to a Knight, daggers the Rogue\'s, plate the Knight\'s; nothing before a class');

assert.match(crestHtml(item('ash-shortbow'), 'knight'), /gear-crest class-ranger/);
assert.equal(crestHtml(item('bronze-sword'), 'knight'), '');
console.log('ok    the crest is drawn in the owner class\'s colour, and only on what cannot be worn');

const line = crestLine(item('iron-platebody'), 'rogue');
assert.match(line, /Knight's: a Rogue cannot wear it/);
assert.match(crestLine(item('ash-shortbow'), 'sorceress'), /Ranger's/);
assert.equal(crestLine(item('bronze-sword'), 'knight'), '');
console.log('ok    the hero screen says whose it is and what to do with it');
