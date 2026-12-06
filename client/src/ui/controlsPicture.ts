import type { ButtonAction } from '../input/actions';
import { gamepadBindings, keyboardBindings, keyboardLook, keyboardMove } from '../input/bindings';
import { keyGlyph, padGlyph } from './prompts';

/**
 * Controls as a picture (menus 10): the keyboard and the pad drawn with an icon on each key or button the game
 * uses, built from `bindings.ts`, so a binding changed there changes the picture. In place of the 22-row table.
 * Plain data and markup, so a node check reads it (`tests/controls-picture.ts`).
 */
export type ControlIcon =
  | 'move'
  | 'camera'
  | 'attack'
  | 'guard'
  | 'dodge'
  | 'sprint'
  | 'jump'
  | 'ability'
  | 'offhand'
  | 'potion'
  | 'bluePotion'
  | 'lock'
  | 'use'
  | 'hero'
  | 'bag'
  | 'swap'
  | 'map'
  | 'zoom'
  | 'pause';

/** The actions a player is shown, each with its icon; the menus' own moves and the debug keys are left out. */
const ACTION_ICON: Partial<Record<ButtonAction, ControlIcon>> = {
  attack: 'attack',
  block: 'guard',
  dodge: 'dodge',
  sprint: 'sprint',
  jump: 'jump',
  jumpOrUse: 'jump',
  ability1: 'ability',
  ability2: 'ability',
  ability3: 'offhand',
  drink: 'potion',
  drinkBlue: 'bluePotion',
  lockOn: 'lock',
  interact: 'use',
  inventory: 'hero',
  bag: 'bag',
  nextWeapon: 'swap',
  map: 'map',
  zoomIn: 'zoom',
  zoomOut: 'zoom',
  zoomCycle: 'zoom',
  pause: 'pause',
  menuBack: 'pause',
};

/** Each icon's name, for a reader and a long press; the picture is what is seen. */
export const ICON_NAME: Record<ControlIcon, string> = {
  move: 'Move',
  camera: 'Camera',
  attack: 'Attack, hold for a heavy',
  guard: 'Guard, just before a hit to parry',
  dodge: 'Dodge',
  sprint: 'Sprint',
  jump: 'Jump, or use what the prompt shows',
  ability: 'Ability',
  offhand: "The off-hand's ability",
  potion: 'Health potion',
  bluePotion: 'Magicka potion',
  lock: 'Lock on',
  use: 'Talk, doors, rings, revive',
  hero: 'Hero screen',
  bag: 'Bag',
  swap: 'Next weapon',
  map: 'Map',
  zoom: 'Zoom',
  pause: 'Pause, back',
};

/** Drawn on a 16-unit box in the panel's ink, so each reads at 20 px. */
const ICON_SVG: Record<ControlIcon, string> = {
  move: '<path d="M8 1 L11 4 H9 V7 H12 V5 L15 8 L12 11 V9 H9 V12 H11 L8 15 L5 12 H7 V9 H4 V11 L1 8 L4 5 V7 H7 V4 H5 Z"/>',
  camera: '<path d="M1 8 Q8 1 15 8 Q8 15 1 8 Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2.5"/>',
  attack: '<path d="M14 1 L15 2 L6 11 L5 10 Z"/><path d="M3 9 L7 13 M4 12 L2 14" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  guard: '<path d="M8 1 L14 3 V8 Q14 13 8 15 Q2 13 2 8 V3 Z"/>',
  dodge: '<path d="M2 12 Q6 3 14 4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 1 L15 4 L11 7 Z"/><path d="M1 14 H5 M1 10 H3" stroke="currentColor" stroke-width="1.2"/>',
  sprint: '<path d="M2 3 L7 8 L2 13 Z M8 3 L13 8 L8 13 Z"/>',
  jump: '<path d="M8 1 L13 6 H10 V10 H6 V6 H3 Z"/><path d="M2 14 Q5 11 8 14 Q11 11 14 14" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  ability: '<path d="M8 1 L9.6 6.4 L15 8 L9.6 9.6 L8 15 L6.4 9.6 L1 8 L6.4 6.4 Z"/>',
  offhand: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4 L9 7 L12 8 L9 9 L8 12 L7 9 L4 8 L7 7 Z"/>',
  potion: '<path d="M6 1 H10 V5 Q14 7 13 11 Q12 15 8 15 Q4 15 3 11 Q2 7 6 5 Z"/>',
  bluePotion: '<path d="M6 1 H10 V5 Q14 7 13 11 Q12 15 8 15 Q4 15 3 11 Q2 7 6 5 Z"/>',
  lock: '<circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1 V5 M8 11 V15 M1 8 H5 M11 8 H15" stroke="currentColor" stroke-width="1.5"/>',
  use: '<path d="M2 3 H14 V11 H7 L3 14 V11 H2 Z"/>',
  hero: '<circle cx="8" cy="4" r="3"/><path d="M2 15 Q2 8 8 8 Q14 8 14 15 Z"/>',
  bag: '<path d="M3 6 H13 L14 15 H2 Z"/><path d="M5.5 6 V4 a2.5 2.5 0 0 1 5 0 V6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  swap: '<path d="M2 5 H11 V2 L15 6 L11 10 V7 H2 Z M14 11 H5 V14 L1 10 L5 6 V9 H14 Z" opacity="0.95"/>',
  map: '<path d="M1 3 L5 1 L11 3 L15 1 V13 L11 15 L5 13 L1 15 Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 1 V13 M11 3 V15" stroke="currentColor" stroke-width="1.2"/>',
  zoom: '<circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 10 L15 15" stroke="currentColor" stroke-width="2.2"/>',
  pause: '<path d="M4 2 H7 V14 H4 Z M9 2 H12 V14 H9 Z"/>',
};

export function controlIconSvg(icon: ControlIcon): string {
  return `<svg class="ctl-icon" viewBox="0 0 16 16" width="20" height="20" fill="currentColor" role="img" aria-label="${ICON_NAME[icon]}"><title>${ICON_NAME[icon]}</title>${ICON_SVG[icon]}</svg>`;
}

export interface Cap {
  /** The keyboard code or pad button it stands for. */
  code: string;
  glyph: string;
  icons: ControlIcon[];
  /** Wider caps (Shift, Ctrl, Space, Tab), in key widths. */
  wide?: number;
}

/** A real keyboard's rows, cut to the part the game uses, and the mouse's buttons beside it. */
const KEY_ROWS: string[][] = [
  ['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Minus', 'Equal'],
  ['Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'],
  ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'],
  ['ControlLeft', 'Space', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'],
];
const MOUSE: [string, string][] = [
  ['Mouse0', 'Left'],
  ['Mouse1', 'Middle'],
  ['Mouse2', 'Right'],
  ['WheelUp', 'Wheel'],
];
const WIDE: Record<string, number> = { Tab: 1.5, ShiftLeft: 2, ControlLeft: 1.5, Space: 4 };

function iconsFor(code: string, kb: Record<ButtonAction, string[]>): ControlIcon[] {
  const out: ControlIcon[] = [];
  const add = (i: ControlIcon | undefined) => i && !out.includes(i) && out.push(i);
  if (Object.values(keyboardMove).some((c) => c.includes(code))) add('move');
  if (Object.values(keyboardLook).some((c) => c.includes(code))) add('camera');
  for (const [action, codes] of Object.entries(kb) as [ButtonAction, string[]][]) {
    // The wheel turns both ways; its down is the same picture as its up.
    if (codes.includes(code) || (code === 'WheelUp' && codes.includes('WheelDown'))) add(ACTION_ICON[action]);
  }
  return out;
}

/** The keyboard as rows of caps and the mouse's buttons, each with the icons of what it does. */
export function keyboardPicture(kb: Record<ButtonAction, string[]> = keyboardBindings): { rows: Cap[][]; mouse: Cap[] } {
  return {
    rows: KEY_ROWS.map((row) => row.map((code) => ({ code, glyph: keyGlyph(code) ?? code, icons: iconsFor(code, kb), ...(WIDE[code] ? { wide: WIDE[code] } : {}) }))),
    mouse: MOUSE.map(([code, glyph]) => ({ code, glyph, icons: iconsFor(code, kb) })),
  };
}

/** The pad's buttons in its own shape: shoulders, the d-pad and the face buttons, the sticks, View and Menu. */
const PAD_GROUPS: [string, number[]][] = [
  ['shoulders', [6, 4, 5, 7]],
  ['dpad', [12, 14, 15, 13]],
  ['middle', [8, 9]],
  ['face', [3, 2, 1, 0]],
  ['sticks', [10, 11]],
];

export function padPicture(device: 'xbox' | 'playstation', pad: Partial<Record<ButtonAction, number[]>> = gamepadBindings): { group: string; caps: Cap[] }[] {
  return PAD_GROUPS.map(([group, buttons]) => ({
    group,
    caps: buttons.map((b) => {
      const icons: ControlIcon[] = [];
      // The sticks themselves move and look; their clicks are buttons 10 and 11.
      if (b === 10) icons.push('move');
      if (b === 11) icons.push('camera');
      for (const [action, list] of Object.entries(pad) as [ButtonAction, number[]][]) {
        const i = ACTION_ICON[action];
        if (list.includes(b) && i && !icons.includes(i)) icons.push(i);
      }
      return { code: `pad${b}`, glyph: padGlyph(b, device), icons };
    }),
  }));
}

function capHtml(c: Cap): string {
  const style = c.wide ? ` style="flex-grow:${c.wide}"` : '';
  return `<div class="ctl-cap${c.icons.length ? '' : ' idle'}" data-code="${c.code}"${style}><span class="ctl-glyph">${c.glyph}</span><span class="ctl-icons">${c.icons.map(controlIconSvg).join('')}</span></div>`;
}

/** The whole picture's markup: the keyboard and mouse, then the pad as the device names its buttons. */
export function controlsPictureHtml(device: 'xbox' | 'playstation' = 'xbox'): string {
  const kb = keyboardPicture();
  const keys = kb.rows.map((r) => `<div class="ctl-row">${r.map(capHtml).join('')}</div>`).join('');
  const mouse = `<div class="ctl-row ctl-mouse">${kb.mouse.map(capHtml).join('')}</div>`;
  const pad = padPicture(device)
    .map((g) => `<div class="ctl-pad-group ${g.group}">${g.caps.map(capHtml).join('')}</div>`)
    .join('');
  return `<div class="ctl-picture"><div class="ctl-keyboard" aria-label="Keyboard and mouse">${keys}${mouse}</div><div class="ctl-pad" aria-label="Pad">${pad}</div></div>`;
}
