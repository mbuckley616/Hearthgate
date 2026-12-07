// Solo first 5: the save as a file. A hero with a bag, a stash and a village is exported, the browser's
// storage cleared, the file imported, and the same hero, bag and village load; a jump's throwaway keys
// never ride the file; a file that is not a save, is damaged or has no hero is refused and changes nothing.
// Run by `npm run check`. The Settings buttons' round trip in a browser is tests/save-file.e2e.ts.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';
import { exportSave, importSave, readSaveFile, saveFileName, type KeyStore } from '../client/src/game/saveFile';
import { rollGear } from '../shared/src/sim/catalogue';

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const store = new Map<string, string>();
const keyStore: KeyStore = {
  get length() {
    return store.size;
  },
  key: (i) => [...store.keys()][i] ?? null,
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, v),
  removeItem: (k) => void store.delete(k),
};
(globalThis as { localStorage?: unknown }).localStorage = keyStore;
const ok = (what: string) => console.log(`ok    ${what}`);

const p = new Profile();
p.data.name = 'Wren of the Hill';
p.data.coin = 321;
p.chooseClass('ranger');
assert.ok(p.addItem(rollGear(rand, true)), 'a rare piece in the bag');
p.village.lumber = 77;
p.stash()[3] = rollGear(rand);
p.save();
store.set('hearthgate.jump.profile', '{"throwaway":true}');
store.set('combat-slice.settings.v1', '{"master":0.3}');
const saved = new Profile();
const before = { data: JSON.stringify(saved.data), village: JSON.stringify(saved.village) };
assert.ok(saved.village.stash?.[3], 'the stash was saved');

const text = exportSave(keyStore);
const file = JSON.parse(text);
// The village lives in the world save since towns 1 (`hearthgate.world.v1`).
assert.ok(file.keys['hearthgate.profile.v2'] && file.keys['hearthgate.world.v1'], 'the hero and the village are in the file');
assert.ok(!('hearthgate.jump.profile' in file.keys), "a jump's throwaway hero is not");
assert.ok(!('combat-slice.settings.v1' in file.keys), 'nor the settings');
ok('export: the hero and the village, no jump and no settings');

for (const k of [...store.keys()]) if (k.startsWith('hearthgate.') && !k.startsWith('hearthgate.jump.')) store.delete(k);
assert.equal(new Profile().data.coin, 0, 'a cleared browser starts a fresh hero');
const read = readSaveFile(text);
assert.ok(typeof read !== 'string', 'the file reads back');
importSave(keyStore, read);
const after = new Profile();
assert.equal(JSON.stringify(after.data), before.data, 'the same hero, bag and worn');
assert.equal(JSON.stringify(after.village), before.village, 'the same village and stash');
assert.equal(after.data.name, 'Wren of the Hill');
assert.equal(after.data.heroClass, 'ranger');
assert.equal(after.village.lumber, 77);
assert.ok(after.village.stash?.[3], 'the stashed piece');
assert.equal(store.get('hearthgate.jump.profile'), '{"throwaway":true}', "a jump's keys are left alone");
ok('import after a clear: the same hero, bag, class, coin, village and stash');

// An import is the file's game, not a mix of two: a save key this browser has and the file lacks goes.
store.set('hearthgate.champion.v1', '{"points":99}');
const noChampion = readSaveFile(JSON.stringify({ game: 'hearthgate', version: 1, keys: { 'hearthgate.profile.v2': file.keys['hearthgate.profile.v2'] } }));
assert.ok(typeof noChampion !== 'string');
importSave(keyStore, noChampion);
assert.ok(!store.has('hearthgate.champion.v1') && !store.has('hearthgate.world.v1'), "the browser's other save keys go");
ok('import replaces, never mixes');

const snapshot = JSON.stringify([...store]);
assert.equal(readSaveFile('not json'), 'That file is not a Hearthgate save.');
assert.equal(readSaveFile('{"game":"other","version":1,"keys":{}}'), 'That file is not a Hearthgate save.');
assert.equal(readSaveFile('{"game":"hearthgate","version":1,"keys":{"hearthgate.profile.v2":"{oops"}}'), 'That save file is damaged.');
assert.equal(readSaveFile('{"game":"hearthgate","version":1,"keys":{"other.key":"{}","hearthgate.profile.v2":"{}"}}'), 'That save file is damaged.');
assert.equal(readSaveFile('{"game":"hearthgate","version":1,"keys":{"hearthgate.village.v1":"{}"}}'), 'That save file has no hero in it.');
assert.equal(JSON.stringify([...store]), snapshot, 'nothing changed');
ok('a file that is not a save, is damaged, or has no hero is refused');

assert.equal(saveFileName('Wren of the Hill', new Date(Date.UTC(2026, 11, 7))), 'hearthgate-Wren-of-the-Hill-2026-12-07.json');
assert.equal(saveFileName('***', new Date(Date.UTC(2026, 11, 7))), 'hearthgate-hero-2026-12-07.json');
ok("the file's name: the hero's and the day");
