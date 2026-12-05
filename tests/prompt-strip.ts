// The prompt strip's glyphs (menus 1): generated from bindings.ts for each device, so a menu's foot never names
// a key the bindings do not use. Run by `npm run check`.
import assert from 'node:assert/strict';
import { keyGlyph, padDevice, promptGlyph } from '../client/src/ui/prompts';

assert.equal(keyGlyph('KeyF'), 'F');
assert.equal(keyGlyph('Digit1'), '1');
assert.equal(keyGlyph('Escape'), 'Esc');
assert.equal(keyGlyph('Mouse0'), null, 'a mouse button is no keycap');
assert.equal(promptGlyph('interact', 'keyboard'), 'F');
assert.equal(promptGlyph('interact', 'xbox'), 'A');
assert.equal(promptGlyph('interact', 'playstation'), '✕');
assert.equal(promptGlyph('dodge', 'xbox'), 'B', 'Back on a pad is B, as the cards take it');
assert.equal(promptGlyph('dodge', 'playstation'), '○');
assert.equal(promptGlyph('menuBack', 'keyboard'), 'Esc');
assert.equal(promptGlyph('menuBack', 'xbox'), 'B', "a keeper card's Back: Esc on keys, B on a pad");
assert.equal(promptGlyph('attack', 'keyboard'), 'J', 'the first key, past the mouse');
assert.equal(promptGlyph('menuUp', 'keyboard'), '↑');
assert.equal(promptGlyph('menuUp', 'xbox'), '↑');
assert.equal(promptGlyph('inventory', 'xbox'), 'View');
assert.equal(promptGlyph('pause', 'playstation'), 'Options');
assert.equal(padDevice('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'playstation', 'a DualSense by its vendor');
assert.equal(padDevice('DualShock 4 Wireless Controller'), 'playstation');
assert.equal(padDevice('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 'xbox');
assert.equal(padDevice('8BitDo Pro 2'), 'xbox', 'any other pad names its buttons as the standard mapping does');
console.log('ok    the prompt strip names each action by its binding, keyboard, Xbox and PlayStation');
