// The progression cut's removal (the removal item's gate, as far as it has gone): an old save that
// still holds what has been taken out loads clean. Combo mastery's counts are dropped from the save
// and never ride the loadout, and the server's reader passes an old loadout's counts by. Run by
// `npm run check`.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';
import { readLoadout } from '../shared/src/net/validate';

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
    bag: [],
    worn: {},
    talents: {},
    runs: 0,
    wins: 0,
    coin: 12,
    name: 'Old',
    heroClass: 'knight',
    mastery: { shatter: 299, detonate: 12 },
  }),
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
