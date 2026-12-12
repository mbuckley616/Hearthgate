// Rebindable controls (Michael, 7 Dec: "allow for players to customize their controls in the pause
// menu"), the first part: overrides of the play actions, checked, kept and written into the live tables.
// Run by `npm run check`.
import assert from 'node:assert/strict';
import { gamepadBindings, keyboardBindings } from '../client/src/input/bindings';
import { applyOverrides, loadOverrides, readOverrides, rebind, saveOverrides, type ControlOverrides } from '../client/src/input/rebind';

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);
const none: ControlOverrides = { keyboard: {}, pad: {} };

// Michael's case: dodge off Ctrl, onto Alt.
const alt = rebind(none, 'keyboard', 'dodge', 'AltLeft')!;
assert.deepEqual(alt.keyboard.dodge, ['AltLeft']);
applyOverrides(alt);
assert.deepEqual(keyboardBindings.dodge, ['AltLeft']);
assert.deepEqual(keyboardBindings.sprint, ['ShiftLeft']);
ok('dodge moves off Ctrl onto Alt in the live table, sprint untouched');

// One key, one play action: F taken for dodge leaves interact with none.
const f = rebind(alt, 'keyboard', 'dodge', 'KeyF')!;
assert.deepEqual(f.keyboard.dodge, ['KeyF']);
assert.deepEqual(f.keyboard.interact, []);
const q = rebind(none, 'keyboard', 'drink', 'KeyQ')!;
assert.deepEqual(q.keyboard.ability1, ['Digit1']);
ok('a key taken leaves the play action that had it; the others keep their second key');

assert.equal(rebind(none, 'keyboard', 'dodge', 'Escape'), null);
assert.equal(rebind(none, 'keyboard', 'dodge', 'KeyW'), null);
assert.equal(rebind(none, 'keyboard', 'menuBack', 'KeyP'), null);
assert.equal(rebind(none, 'pad', 'dodge', 9), null);
assert.equal(rebind(none, 'pad', 'dodge', 17), null);
ok('Escape, the walk, Start and the menus\' own actions can never be bound away');

// The pad: dodge onto A takes it from interact among play actions; the menus' sharing stays.
const pad = rebind(none, 'pad', 'dodge', 0)!;
applyOverrides(pad);
assert.deepEqual(gamepadBindings.dodge, [0]);
assert.deepEqual(gamepadBindings.interact, []);
assert.deepEqual(gamepadBindings.menuBack, [1]);
ok('on the pad dodge takes A from interact, and B still backs out of a menu');

applyOverrides(none);
assert.deepEqual(keyboardBindings.dodge, ['ControlLeft']);
assert.deepEqual(gamepadBindings.interact, [0]);
ok('no overrides puts every table back to the defaults');

saveOverrides(alt);
assert.deepEqual(loadOverrides(), readOverrides(alt));
assert.deepEqual(loadOverrides().keyboard.dodge, ['AltLeft']);
store.set('hearthgate.controls.v1', '{not json');
assert.deepEqual(loadOverrides(), none);
const odd = readOverrides({ keyboard: { dodge: ['KeyK', 'Escape', 7, 'KeyK'], debugPanel: ['KeyP'] }, pad: { block: [6, 9, -1, 2.5] } });
assert.deepEqual(odd, { keyboard: { dodge: ['KeyK'] }, pad: { block: [6] } });
ok('a stored copy is checked: bad codes, Start, duplicates and non-play actions dropped; junk reads as none');
