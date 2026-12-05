// Controls as a picture (menus 10): the keyboard and the pad drawn from `bindings.ts`, an icon on each key the
// game uses and no table; a binding changed there changes the picture. Run by `npm run check`.
import assert from 'node:assert/strict';
import { gamepadBindings, keyboardBindings } from '../client/src/input/bindings';
import { controlsPictureHtml, keyboardPicture, padPicture, type ControlIcon } from '../client/src/ui/controlsPicture';

const cap = (code: string) => keyboardPicture().rows.flat().find((c) => c.code === code)!;
const html = controlsPictureHtml();
assert.ok(!/<table|<tr|<td/.test(html), 'no table');

assert.deepEqual(cap('KeyW').icons, ['move']);
assert.ok(cap('ArrowUp').icons.includes('camera'));
assert.ok(cap('KeyJ').icons.includes('attack') && keyboardPicture().mouse[0].icons.includes('attack'), 'J and the left button attack');
assert.ok(cap('ControlLeft').icons.includes('dodge') && cap('ShiftLeft').icons.includes('sprint'));
assert.ok(cap('Space').icons.includes('jump') && cap('KeyF').icons.includes('use'));
assert.ok(cap('KeyG').icons.includes('potion') && cap('Digit4').icons.includes('potion'));
assert.equal(cap('KeyH').icons.length, 0, 'H (the debug hitboxes) shows nothing to a player');
assert.equal(cap('KeyZ').icons.length, 0, 'an unbound key is drawn idle');

// Every action a player is shown has a key somewhere on the picture, and a pad button.
const everywhere = new Set<ControlIcon>([...keyboardPicture().rows.flat(), ...keyboardPicture().mouse].flatMap((c) => c.icons));
const onPad = new Set<ControlIcon>(padPicture('xbox').flatMap((g) => g.caps.flatMap((c) => c.icons)));
for (const i of ['move', 'camera', 'attack', 'guard', 'dodge', 'sprint', 'jump', 'ability', 'offhand', 'potion', 'lock', 'use', 'hero', 'bag', 'swap', 'map', 'zoom', 'pause'] as ControlIcon[]) {
  assert.ok(everywhere.has(i), `keyboard: ${i}`);
  if (i !== 'bag' && i !== 'swap') assert.ok(onPad.has(i), `pad: ${i}`);
}
const pad = (b: number, d: 'xbox' | 'playstation' = 'xbox') => padPicture(d).flatMap((g) => g.caps).find((c) => c.code === `pad${b}`)!;
assert.ok(pad(7).icons.includes('attack') && pad(7).glyph === 'RT' && pad(7, 'playstation').glyph === 'R2', 'RT attacks, named as each pad names it');

// A binding changed in bindings.ts changes the picture.
const drink = keyboardBindings.drink;
keyboardBindings.drink = ['KeyH'];
assert.ok(cap('KeyH').icons.includes('potion') && !cap('KeyG').icons.includes('potion'), 'the potion moved from G to H');
keyboardBindings.drink = drink;
const jump = gamepadBindings.jump;
gamepadBindings.jump = [0];
assert.ok(pad(0).icons.includes('jump') && !pad(3).icons.includes('jump'), 'the pad\'s jump moved from Y to A');
gamepadBindings.jump = jump;
console.log('ok    controls as a picture: from the bindings, no table');
