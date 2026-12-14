import type { ButtonAction } from './actions';

/**
 * Device bindings. Keys are KeyboardEvent.code values; mouse buttons and wheel
 * use the pseudo-codes below. Matches the control table in docs/brief.md.
 */
export const keyboardBindings: Record<ButtonAction, string[]> = {
  // Sprint held on Shift again and dodge on Ctrl (Michael, 3 Dec: "Shift is better for sprint"); a
  // double W still starts a sprint (`sprintToggle`, the 16 Nov toggle, now with no key of its own).
  // Ctrl with W is Ctrl+W, which closes the tab: full screen locks the keys (`GAME_KEYS`) so it
  // reaches the game, and windowed `Game` asks before leaving mid-play. Space is `jumpOrUse`.
  dodge: ['ControlLeft'],
  jump: [],
  sprint: ['ShiftLeft'],
  sprintToggle: [],
  // J and L (and the arrows below) are Hearthgate's keyboard-only keys (decision 10A, CLAUDE.md rule 4).
  attack: ['Mouse0', 'KeyJ'],
  // Not in the brief's table; added with the guard after M4.
  block: ['Mouse2', 'KeyL'],
  // One weapon set per outing (C3; Michael, 28 Oct): 1 and 2 are the abilities, beside Q and E; 3 waits for the off-hand's.
  ability1: ['KeyQ', 'Digit1'],
  ability2: ['KeyE', 'Digit2'],
  // The off-hand's ability (C4): 3, or R beside Q and E.
  ability3: ['KeyR', 'Digit3'],
  // A health potion (D4): G, or 4 after the three abilities.
  drink: ['KeyG', 'Digit4'],
  // A blue (Magicka) potion: V beside the red's G, or 5 after it.
  drinkBlue: ['KeyV', 'Digit5'],
  tab1: ['Digit1'],
  tab2: ['Digit2'],
  // [ and ] step through the hero screen's tabs, as LB and RB do.
  tabPrev: ['BracketLeft'],
  tabNext: ['BracketRight'],
  menuUp: [],
  menuDown: [],
  menuLeft: [],
  menuRight: [],
  menuTake: [],
  // C for companions: whose gear the bag and body tab shows (Michael, 4 Dec).
  wearerNext: ['KeyC'],
  // T for target: Tab is the hero screen's (Michael, 28 Oct).
  lockOn: ['KeyT', 'Mouse1'],
  interact: ['KeyF'],
  debugPanel: ['Backquote'],
  slowMo: ['Backslash'],
  hitboxes: ['KeyH'],
  inventory: ['Tab'],
  bag: ['KeyB'],
  nextWeapon: ['KeyX'],
  jumpOrUse: ['Space'],
  // The minimap: the corner or the whole floor (T4).
  map: ['KeyM'],
  zoomIn: ['WheelUp', 'Equal'],
  zoomOut: ['WheelDown', 'Minus'],
  zoomCycle: [],
  menuBack: ['Escape'],
  pause: [],
};

export const keyboardMove = {
  forward: ['KeyW'],
  back: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
};

/** Keyboard-only camera: the arrows turn and tilt it at the right stick's rates (decision 10A). */
export const keyboardLook = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
};

/** Standard-mapping gamepad button indices. */
// Michael's layout (31 Oct, A): RT attacks, X the off-hand's ability, Start pauses, d-pad right the map.
export const gamepadBindings: Partial<Record<ButtonAction, number[]>> = {
  attack: [7], // RT / R2
  block: [6], // LT / L2
  dodge: [1], // B / Circle
  // B also steps back out of a menu (Michael, 30 Oct); Game keeps that press from dodging.
  menuBack: [1],
  sprint: [10], // left stick click
  jump: [3], // Y / Triangle
  interact: [0], // A / Cross
  inventory: [8], // View / Select
  pause: [9], // Menu / Start
  map: [15], // d-pad right, off the hero screen
  ability1: [4], // LB
  ability2: [5], // RB
  ability3: [2], // X / Square, the off-hand's
  drink: [14], // d-pad left, off the hero screen (D4)
  // d-pad up, in play: the pad's zoom in then waits on d-pad down's turn (`Game`); the menus keep d-pad up.
  drinkBlue: [12],
  lockOn: [11], // right stick click
  // The hero screen (Michael, 2 Nov): LB and RB (also the abilities) change its tab, the d-pad
  // (also drink, zoom and the map) moves its cursor, X drops, Y twice resets a board.
  tabPrev: [4],
  tabNext: [5],
  menuUp: [12],
  menuDown: [13],
  menuLeft: [14],
  menuRight: [15],
  menuTake: [2],
  // LT on the hero screen (it blocks in a fight, where the screen is shut): whose gear, in turn.
  wearerNext: [6],
  // Off the hero screen d-pad up is the blue potion in play (still zoom in on the menus that read it) and
  // d-pad down steps the zoom through near, middle and far and back round (Michael, 6 Dec, A).
  zoomIn: [12],
  zoomCycle: [13],
};

export const gamepadAxes = { moveX: 0, moveY: 1, lookX: 2, lookY: 3 };

/**
 * The keys full screen takes from the browser (`navigator.keyboard.lock`): the move keys and every
 * letter or digit the game binds, so Ctrl+W, Ctrl+T and the rest reach the game while Ctrl dodges.
 * Escape is left to the browser, so it still lets go of the pointer and of full screen.
 */
export const GAME_KEYS: string[] = [];

/** `GAME_KEYS` again from the live tables, in place: a rebind (`ControlsList`) can bring a new letter in. */
export function refreshGameKeys(): void {
  const keys = [
    ...new Set([
      // Ctrl+N and Ctrl+T as well as Ctrl+W: a dodge must never open a window or a tab either.
      'KeyN',
      ...Object.values(keyboardMove).flat(),
      ...Object.values(keyboardBindings)
        .flat()
        .filter((c) => /^(Key|Digit)/.test(c) || c === 'Tab'),
    ]),
  ];
  GAME_KEYS.splice(0, GAME_KEYS.length, ...keys);
}
refreshGameKeys();
