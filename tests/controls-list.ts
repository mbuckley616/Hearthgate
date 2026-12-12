// Rebindable controls, part two: the Controls list's rules (Michael, 7 Dec). The row words, the pad's
// fresh press, the change that would leave a pad no way to press a menu, and full screen's key lock
// following a new letter. Run by `npm run check`.
import assert from 'node:assert/strict';
import { GAME_KEYS, refreshGameKeys } from '../client/src/input/bindings';
import { applyOverrides, type ControlOverrides } from '../client/src/input/rebind';
import { ACTION_LABEL, bindingText, inputName, newPadPress, padKeepsUse, tryRebind } from '../client/src/ui/ControlsList';
import { REBINDABLE } from '../client/src/input/rebind';

const ok = (what: string) => console.log(`ok    ${what}`);
const none: ControlOverrides = { keyboard: {}, pad: {} };

for (const a of REBINDABLE) assert.ok(ACTION_LABEL[a], `${a} has a row label`);
assert.equal(new Set(REBINDABLE.map((a) => ACTION_LABEL[a])).size, REBINDABLE.length);
ok('every play action has its own row label');

applyOverrides(none);
assert.equal(bindingText('keyboard', 'dodge'), 'Ctrl');
assert.equal(bindingText('keyboard', 'attack'), 'Left mouse / J');
assert.equal(bindingText('pad', 'dodge'), 'B');
assert.equal(bindingText('pad', 'dodge', 'playstation'), '○');
assert.equal(inputName('keyboard', 'AltLeft'), 'Alt');
ok('rows read Ctrl, Left mouse / J, B and ○ for the defaults');

// Michael's case through the list: dodge onto Alt, then F taken from interact leaves it a dash.
const alt = tryRebind(none, 'keyboard', 'dodge', 'AltLeft');
assert.ok(typeof alt !== 'string');
applyOverrides(alt);
assert.equal(bindingText('keyboard', 'dodge'), 'Alt');
const f = tryRebind(alt, 'keyboard', 'dodge', 'KeyF');
assert.ok(typeof f !== 'string');
applyOverrides(f);
assert.equal(bindingText('keyboard', 'interact'), '—');
ok('dodge onto Alt, then onto F: interact reads a dash (Enter still presses the menus)');

assert.equal(tryRebind(none, 'keyboard', 'dodge', 'Escape'), "Esc can't be bound.");
assert.equal(tryRebind(none, 'keyboard', 'dodge', 'KeyW'), "W can't be bound.");
assert.equal(tryRebind(none, 'pad', 'dodge', 9), "Menu can't be bound.");
ok('Esc, W and Start are refused with words');

// A pad must keep a button for interact: it presses every menu, this list included.
const aOff = tryRebind(none, 'pad', 'drink', 0);
assert.equal(typeof aOff, 'string');
const aToX = tryRebind(none, 'pad', 'interact', 2);
assert.ok(typeof aToX !== 'string' && padKeepsUse(aToX));
const thenA = tryRebind(aToX as ControlOverrides, 'pad', 'drink', 0);
assert.ok(typeof thenA !== 'string', 'A is free once interact has moved to X');
ok('a pad change that leaves Talk no button is refused; moving Talk first frees A');

const held = new Set([0]);
assert.equal(newPadPress(held, [true, false, false]), null, 'the A that opened the row is still down');
assert.equal(newPadPress(held, [false, false, false]), null);
assert.equal(held.size, 0);
assert.equal(newPadPress(held, [false, false, true]), 2);
assert.equal(newPadPress(new Set([0]), [true, true]), 1, 'another button while A is still held');
ok('a pad press counts only once the opening button is let go, or another is pressed');

applyOverrides(none);
refreshGameKeys();
assert.ok(!GAME_KEYS.includes('KeyP'));
const keys = GAME_KEYS;
const p = tryRebind(none, 'keyboard', 'map', 'KeyP') as ControlOverrides;
applyOverrides(p);
refreshGameKeys();
assert.ok(GAME_KEYS.includes('KeyP') && GAME_KEYS === keys, 'the same array, refreshed in place');
assert.ok(GAME_KEYS.includes('KeyN') && GAME_KEYS.includes('KeyW'));
applyOverrides(none);
refreshGameKeys();
ok("full screen's key lock takes a newly bound letter, in place");

assert.equal(bindingText('pad', 'jumpOrUse'), 'Y');
ok("the pad's Jump row reads Y, its own jump button");
