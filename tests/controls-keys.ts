// The controls from the playtest with Nick (Michael, 15 Nov, A): Space is jump-or-interact (Game
// decides by the prompt), B opens the bag, X takes the next kind of weapon from the bag, through the
// styles and their families in turn and the best of each kind. Run by `npm run check`.
import assert from 'node:assert/strict';
import { GAME_KEYS, gamepadBindings, keyboardBindings } from '../client/src/input/bindings';
import { BUTTON_ACTIONS } from '../client/src/input/actions';
import { Profile } from '../client/src/game/Profile';
import { SprintToggle } from '../client/src/input/sprintToggle';
import { tuning } from '../shared/src/config/tuning';
import { nextZoomStop } from '../client/src/camera/zoomStops';

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);

const keysOf = (code: string) => BUTTON_ACTIONS.filter((a) => keyboardBindings[a].includes(code));
assert.deepEqual(keysOf('Space'), ['jumpOrUse']);
assert.deepEqual(keysOf('KeyB'), ['bag']);
assert.deepEqual(keysOf('KeyX'), ['nextWeapon']);
assert.deepEqual(keysOf('KeyF'), ['interact']);
ok('Space, B and X each have one action, and F still interacts');
assert.deepEqual(gamepadBindings.jump, [3]);
assert.deepEqual(gamepadBindings.interact, [0]);
assert.equal(gamepadBindings.bag, undefined);
ok('the pad plays as before: Y jumps, A interacts');

// Sprint held on Shift and dodge on Ctrl again (Michael, 3 Dec); a double W still toggles a sprint.
assert.deepEqual(keysOf('ShiftLeft'), ['sprint']);
assert.deepEqual(keysOf('ControlLeft'), ['dodge']);
assert.deepEqual(keyboardBindings.sprintToggle, []);
assert.deepEqual(gamepadBindings.sprint, [10]);
assert.deepEqual(gamepadBindings.dodge, [1]);
ok('Shift holds sprint and Ctrl dodges; the pad still holds its stick click and dodges on B');
for (const code of ['KeyW', 'KeyT', 'KeyN', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyF', 'Digit1', 'Tab']) assert.ok(GAME_KEYS.includes(code), code);
assert.ok(!GAME_KEYS.includes('Escape'), 'Escape stays the browser\'s');
assert.ok(GAME_KEYS.every((c) => !c.startsWith('Mouse') && !c.startsWith('Wheel')));
ok('full screen locks W, the move keys and every bound letter, and leaves Escape to the browser');
{
  const F = 1000 / 60;
  const s = new SprintToggle();
  let now = 0;
  // A frame: W's keydowns since the last one (their event times), then the frame itself.
  const frame = (toggle: boolean, taps: number[], moving: boolean, dt = F) => {
    for (const at of taps) s.forwardDown(at);
    now += dt;
    return s.step(toggle, moving, dt);
  };
  assert.equal(frame(true, [], false), true);
  for (let i = 0; i < 30; i++) assert.equal(frame(false, [], false), true);
  ok('a toggle while standing waits for the first step');
  for (let i = 0; i < 30; i++) assert.equal(frame(false, [], true), true);
  assert.equal(frame(false, [], false), true);
  ok('a frame between letting go of one key and pressing the next keeps it');
  for (let i = 0; i < Math.ceil(tuning.input.sprintStopGraceMs / F) + 1; i++) frame(false, [], false);
  assert.equal(s.on, false);
  ok('stopping ends it');
  frame(true, [], true);
  assert.equal(frame(true, [], true), false);
  ok('a second toggle ends it while moving');
  s.reset();
  now = 0;
  frame(false, [now], true);
  frame(false, [], false);
  assert.equal(frame(false, [now], true), true);
  ok('two W taps inside the window start it');
  s.reset();
  frame(false, [now], true);
  for (let i = 0; i < Math.ceil(tuning.input.sprintDoubleTapMs / F) + 2; i++) frame(false, [], i < 5);
  assert.equal(frame(false, [now], true), false);
  ok('two W taps further apart do not');

  // The critic's case (16 Nov): a page at 5 fps. Taps are stamped by their own events, not the frame.
  const slow = 200;
  for (const gap of [0, 40, 80, 150, 250]) {
    s.reset();
    now = 0;
    const t0 = now + 30;
    const t1 = t0 + gap;
    // Both taps inside one frame when the gap is short; across a frame boundary otherwise.
    if (t1 < now + slow) assert.equal(frame(false, [t0, t1], true, slow), true, `gap ${gap} in one frame`);
    else {
      frame(false, [t0], true, slow);
      assert.equal(frame(false, [t1], true, slow), true, `gap ${gap} across frames`);
    }
  }
  ok('at 5 fps, two W taps 0 to 250 ms apart start it, in one frame or across two');
  s.reset();
  now = 0;
  frame(false, [10], true, slow);
  frame(false, [], false, slow);
  assert.equal(frame(false, [10 + tuning.input.sprintDoubleTapMs + 50], true, slow), false);
  ok('at 5 fps, taps further apart than the window still do not');
}

const item = (uid: string, id: string, rarity: 'common' | 'rare' = 'common') => ({ uid, id, rarity, perk: null, bonus: null });
const p = new Profile();
p.data.worn.weapon = item('s1', 'bronze-sword');
p.data.bag = Array(28).fill(null);
p.data.bag[0] = item('st', 'ash-staff');
p.data.bag[1] = item('b1', 'ash-shortbow');
p.data.bag[2] = item('b2', 'elm-shortbow');
p.data.bag[3] = item('h', 'iron-warhammer');
p.data.bag[4] = item('s2', 'steel-sword');
const seen: string[] = [];
for (let i = 0; i < 5; i++) seen.push(p.nextWeapon()!);
assert.deepEqual(seen, ['iron-warhammer', 'elm-shortbow', 'ash-staff', 'steel-sword', 'iron-warhammer']);
ok('X goes sword, warhammer, bow, staff and round, the best of each kind, never the kind in hand');
assert.equal(p.style, 'sword');
assert.equal(p.data.bag.filter(Boolean).length, 5);
ok('what was in hand goes back into the bag');

const lone = new Profile();
lone.data.worn.weapon = item('s1', 'bronze-sword');
lone.data.bag = Array(28).fill(null);
lone.data.bag[0] = item('s2', 'steel-sword');
assert.equal(lone.nextWeapon(), null);
ok('another sword alone is not another kind: X says so and leaves the hand');

// The pad's blue potion (Michael, 6 Dec, A): d-pad up drinks it, d-pad down cycles the zoom; keys unchanged.
const padOf = (button: number) => BUTTON_ACTIONS.filter((a) => gamepadBindings[a]?.includes(button));
assert.ok(padOf(12).includes('drinkBlue'));
assert.ok(padOf(13).includes('zoomCycle'));
assert.ok(!padOf(13).includes('zoomOut'), 'd-pad down cycles, it no longer only zooms out');
assert.deepEqual(keyboardBindings.zoomIn, ['WheelUp', 'Equal']);
assert.deepEqual(keyboardBindings.zoomOut, ['WheelDown', 'Minus']);
assert.deepEqual(keyboardBindings.drinkBlue, ['KeyV', 'Digit5']);
const { zoomNear, zoomFar } = tuning.camera;
let z = zoomNear;
const stops: number[] = [];
for (let i = 0; i < 4; i++) stops.push((z = nextZoomStop(z, zoomNear, zoomFar)));
assert.deepEqual(stops, [1, zoomFar, zoomNear, 1]);
assert.equal(nextZoomStop(1.2, zoomNear, zoomFar), zoomFar, 'a wheel zoom between stops goes on out');
assert.equal(nextZoomStop(tuning.camera.zoomMax, zoomNear, zoomFar), zoomNear, 'past far comes round to near');
assert.ok(zoomNear >= tuning.camera.zoomMin && zoomFar <= tuning.camera.zoomMax, 'the stops sit inside the zoom range');
ok('d-pad up drinks blue, d-pad down steps near, middle, far and round; the keys are as they were');
