import type { ButtonAction } from './actions';
import { gamepadBindings, keyboardBindings } from './bindings';

/**
 * Rebindable controls (Michael, 7 Dec, on dodging with Ctrl while running: "Maybe we allow for players
 * to customize their controls in the pause menu"). A player's changes are kept as overrides of the play
 * actions only, per device, and written into the live tables in place, so the sources, the prompts and
 * the controls picture all read them with no change. The menus' keys and the pad's shared menu buttons
 * stay fixed: a rebind can never lose the way out of a menu.
 */
export const REBINDABLE: readonly ButtonAction[] = [
  'attack', 'block', 'dodge', 'sprint', 'jumpOrUse', 'interact',
  'ability1', 'ability2', 'ability3', 'drink', 'drinkBlue', 'lockOn',
  'bag', 'inventory', 'nextWeapon', 'map',
];

export type Device = 'keyboard' | 'pad';

export interface ControlOverrides {
  keyboard: Partial<Record<ButtonAction, string[]>>;
  pad: Partial<Record<ButtonAction, number[]>>;
}

const KEY = 'hearthgate.controls.v1';
const DEFAULT_KEYBOARD = structuredClone(keyboardBindings);
const DEFAULT_PAD = structuredClone(gamepadBindings);
// Escape and the move and look keys are never taken: the way out of a menu and the walk stay put.
const FIXED_KEYS = new Set(['Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const isCode = (c: unknown): c is string => typeof c === 'string' && /^(Key[A-Z]|Digit\d|Mouse[0-4]|Wheel(Up|Down)|[A-Za-z]{2,16})$/.test(c) && !FIXED_KEYS.has(c);
// The standard mapping's 17 buttons; 8 and 9 (View and Start) are the pad's way to its screens and pause.
const isButton = (b: unknown): b is number => Number.isInteger(b) && (b as number) >= 0 && (b as number) <= 16 && b !== 9;

/** A stored copy checked for shape: unknown actions, bad codes and buttons dropped, never thrown. */
export function readOverrides(raw: unknown): ControlOverrides {
  const out: ControlOverrides = { keyboard: {}, pad: {} };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  for (const [device, ok] of [['keyboard', isCode], ['pad', isButton]] as const) {
    const table = r[device];
    if (!table || typeof table !== 'object') continue;
    for (const action of REBINDABLE) {
      const list = (table as Record<string, unknown>)[action];
      if (!Array.isArray(list)) continue;
      const kept = [...new Set(list.filter(ok as (v: unknown) => boolean))].slice(0, 3);
      (out[device] as Record<string, unknown>)[action] = kept;
    }
  }
  return out;
}

/** The live tables put back to the defaults, then the overrides written over them. */
export function applyOverrides(o: ControlOverrides): void {
  for (const a of REBINDABLE) {
    keyboardBindings[a] = [...(o.keyboard[a] ?? DEFAULT_KEYBOARD[a])];
    const pad = o.pad[a] ?? DEFAULT_PAD[a];
    if (pad) gamepadBindings[a] = [...pad];
    else delete gamepadBindings[a];
  }
}

/**
 * `action` on `device` becomes just `input`, which leaves every other play action that had it (one key,
 * one action, among the play actions; the menus' sharing of pad buttons is untouched). Returns the new
 * overrides, or null when the input may not be bound (Escape, the walk, Start).
 */
export function rebind(o: ControlOverrides, device: Device, action: ButtonAction, input: string | number): ControlOverrides | null {
  if (!REBINDABLE.includes(action)) return null;
  if (device === 'keyboard' ? !isCode(input) : !isButton(input)) return null;
  const next: ControlOverrides = structuredClone(o);
  const live = (a: ButtonAction): (string | number)[] =>
    device === 'keyboard' ? (next.keyboard[a] ?? DEFAULT_KEYBOARD[a]) : (next.pad[a] ?? DEFAULT_PAD[a] ?? []);
  for (const other of REBINDABLE) {
    if (other === action) continue;
    const had = live(other);
    if (!had.includes(input)) continue;
    const left = had.filter((c) => c !== input);
    if (device === 'keyboard') next.keyboard[other] = left as string[];
    else next.pad[other] = left as number[];
  }
  if (device === 'keyboard') next.keyboard[action] = [input as string];
  else next.pad[action] = [input as number];
  return next;
}

export function loadOverrides(): ControlOverrides {
  try {
    const raw = localStorage.getItem(KEY);
    return readOverrides(raw ? JSON.parse(raw) : null);
  } catch {
    return { keyboard: {}, pad: {} };
  }
}

export function saveOverrides(o: ControlOverrides): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(o));
  } catch {
    // A private window's storage may refuse: the change holds for this page alone.
  }
}
