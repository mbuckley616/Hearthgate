import type { ButtonAction } from '../input/actions';
import { gamepadBindings, keyboardBindings, refreshGameKeys } from '../input/bindings';
import { REBINDABLE, applyOverrides, loadOverrides, rebind, saveOverrides, type ControlOverrides, type Device } from '../input/rebind';
import { keyGlyph, padGlyph, promptDevice } from './prompts';

/**
 * Rebindable controls, part two (Michael, 7 Dec): the Controls list under the controls picture. Each play
 * action is a row with its key and its pad button, each a 48 px button (rule 5); F, Enter or A on one waits
 * for the next key, mouse button or pad button, Esc or Start lets it be. Keys and a pad reach every row
 * (rule 4): the page's own focus walks it through `MenuFocus` like the rest of the pause card.
 */
export const ACTION_LABEL: Partial<Record<ButtonAction, string>> = {
  attack: 'Attack',
  block: 'Guard',
  dodge: 'Dodge',
  sprint: 'Sprint',
  jumpOrUse: 'Jump, or use',
  interact: 'Talk, doors, revive',
  ability1: 'First ability',
  ability2: 'Second ability',
  ability3: "Off-hand's ability",
  drink: 'Health potion',
  drinkBlue: 'Magicka potion',
  lockOn: 'Lock on',
  bag: 'Bag',
  inventory: 'Hero screen',
  nextWeapon: 'Next weapon',
  map: 'Map',
};

const label = (a: ButtonAction): string => ACTION_LABEL[a] ?? a;

const MOUSE_NAMES: Record<string, string> = { Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', WheelUp: 'Wheel up', WheelDown: 'Wheel down' };

/** One input as a player reads it. */
export function inputName(device: Device, input: string | number, pad: 'xbox' | 'playstation' = 'xbox'): string {
  if (device === 'pad') return padGlyph(input as number, pad);
  const code = input as string;
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'ShiftRight') return 'Right Shift';
  if (code === 'ControlRight') return 'Right Ctrl';
  return MOUSE_NAMES[code] ?? keyGlyph(code) ?? code;
}

/** What a row's button reads: every key bound, or a dash when the action has none on that device. */
export function bindingText(device: Device, action: ButtonAction, pad: 'xbox' | 'playstation' = 'xbox'): string {
  let list: (string | number)[] = device === 'keyboard' ? keyboardBindings[action] : (gamepadBindings[action] ?? []);
  // A pad jumps on its own `jump` button (Y); the row shows it until the player gives Jump, or use one.
  if (device === 'pad' && action === 'jumpOrUse' && !list.length) list = gamepadBindings.jump ?? [];
  return list.length ? list.map((i) => inputName(device, i, pad)).join(' / ') : '—';
}

/**
 * The pad presses every menu with `interact` (A), so a pad change that leaves it no button is refused: a
 * pad alone could not press anything after it, this list included. The keyboard keeps Enter whatever F does.
 */
export function padKeepsUse(o: ControlOverrides): boolean {
  return (o.pad.interact ?? gamepadBindings.interact ?? []).length > 0;
}

/** A pad button newly down since listening began: buttons already held when it began count only once let go. */
export function newPadPress(held: Set<number>, down: boolean[]): number | null {
  for (const b of [...held]) if (!down[b]) held.delete(b);
  for (let i = 0; i < down.length; i++) if (down[i] && !held.has(i)) return i;
  return null;
}

/** The change a pressed input makes, or the words to show for one that is refused. */
export function tryRebind(o: ControlOverrides, device: Device, action: ButtonAction, input: string | number): ControlOverrides | string {
  const next = rebind(o, device, action, input);
  if (!next) return `${inputName(device, input)} can't be bound.`;
  if (device === 'pad' && !padKeepsUse(next)) return 'A pad needs a button for Talk: it presses the menus.';
  return next;
}

interface Waiting {
  device: Device;
  action: ButtonAction;
  button: HTMLButtonElement;
  since: number;
  held: Set<number>;
}

export class ControlsList {
  readonly el: HTMLElement;
  private overrides: ControlOverrides = loadOverrides();
  private waiting: Waiting | null = null;
  private readonly buttons: { device: Device; action: ButtonAction; button: HTMLButtonElement }[] = [];
  private readonly status: HTMLElement;

  /** `changed` runs after a binding changes: the picture redraws and full screen's key lock follows. */
  constructor(private readonly changed: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'controls-list';
    const head = document.createElement('h2');
    head.textContent = 'Change a control';
    this.status = document.createElement('p');
    this.status.className = 'controls-status';
    this.status.setAttribute('aria-live', 'polite');
    this.status.textContent = 'Pick a key or pad button, then press the new one. Esc or Start keeps the old.';
    const table = document.createElement('div');
    table.className = 'controls-rows';
    for (const word of ['', 'Keyboard', 'Pad']) {
      const h = document.createElement('span');
      h.className = 'controls-head';
      h.textContent = word;
      table.appendChild(h);
    }
    for (const action of REBINDABLE) {
      const row = document.createElement('div');
      row.className = 'controls-row';
      const name = document.createElement('span');
      name.className = 'controls-label';
      name.textContent = label(action);
      row.appendChild(name);
      for (const device of ['keyboard', 'pad'] as const) {
        const b = document.createElement('button');
        b.className = 'menu-btn controls-bind';
        b.dataset.action = action;
        b.dataset.device = device;
        b.addEventListener('click', () => this.listen(device, action, b));
        this.buttons.push({ device, action, button: b });
        row.appendChild(b);
      }
      table.appendChild(row);
    }
    const reset = document.createElement('button');
    reset.className = 'menu-btn controls-reset';
    reset.textContent = 'Reset to defaults';
    reset.addEventListener('click', () => this.commit({ keyboard: {}, pad: {} }, 'Every control is back to its default.'));
    this.el.append(head, this.status, table, reset);
    this.el.addEventListener('click', (e) => e.stopPropagation());
    // Capture, ahead of the game's own key and mouse listeners: the press that rebinds is never also played.
    window.addEventListener('keydown', this.onKey, true);
    document.addEventListener('mousedown', this.onMouse, true);
    this.redraw();
  }

  /** Waiting for the next press: the game takes no input meanwhile (`Game` empties its frame). */
  get listening(): boolean {
    return this.waiting !== null;
  }

  /** Per frame while listening: a pad's next button, Start letting it be. */
  poll(): void {
    const w = this.waiting;
    if (!w || w.device !== 'pad') return;
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    if (!pad) return;
    const b = newPadPress(w.held, pad.buttons.map((x) => x.pressed));
    if (b === null) return;
    if (b === 9) this.stop('Kept as it was.');
    else this.take(b);
  }

  /** Every button's words from the live tables, as the device last used names a pad's buttons. */
  redraw(): void {
    const pad = promptDevice() === 'playstation' ? 'playstation' : 'xbox';
    for (const { device, action, button } of this.buttons) {
      if (this.waiting?.button === button) continue;
      const text = bindingText(device, action, pad);
      button.textContent = text;
      button.setAttribute('aria-label', `${label(action)}, ${device === 'pad' ? 'pad' : 'keyboard'}: ${text}`);
    }
  }

  private listen(device: Device, action: ButtonAction, button: HTMLButtonElement): void {
    if (this.waiting) this.stop();
    const pad = Array.from(navigator.getGamepads?.() ?? []).find((p) => p && p.connected);
    // The A that pressed this row is still down: it counts only once let go and pressed again.
    const held = new Set<number>();
    pad?.buttons.forEach((x, i) => x.pressed && held.add(i));
    this.waiting = { device, action, button, since: performance.now(), held };
    button.textContent = device === 'pad' ? 'Press a pad button…' : 'Press a key…';
    button.classList.add('waiting');
    this.status.textContent = `${label(action)}: press the new ${device === 'pad' ? 'button (Start keeps the old)' : 'key or mouse button (Esc keeps the old)'}.`;
  }

  private onKey = (e: KeyboardEvent): void => {
    const w = this.waiting;
    if (!w) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape' || w.device === 'pad') {
      this.stop('Kept as it was.');
      return;
    }
    this.take(e.code);
  };

  private onMouse = (e: MouseEvent): void => {
    const w = this.waiting;
    // The click that opened the row is not the press that binds it.
    if (!w || w.device !== 'keyboard' || performance.now() - w.since < 200) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.take(`Mouse${e.button}`);
  };

  private take(input: string | number): void {
    const w = this.waiting!;
    const next = tryRebind(this.overrides, w.device, w.action, input);
    if (typeof next === 'string') {
      this.status.textContent = next;
      return;
    }
    this.stop();
    this.commit(next, `${label(w.action)} is now ${inputName(w.device, input, promptDevice() === 'playstation' ? 'playstation' : 'xbox')}.`);
  }

  private commit(next: ControlOverrides, words: string): void {
    this.overrides = next;
    saveOverrides(next);
    applyOverrides(next);
    refreshGameKeys();
    this.status.textContent = words;
    this.redraw();
    this.changed();
  }

  private stop(words?: string): void {
    const w = this.waiting;
    if (!w) return;
    this.waiting = null;
    w.button.classList.remove('waiting');
    if (words) this.status.textContent = words;
    this.redraw();
    w.button.focus({ focusVisible: true } as FocusOptions);
  }
}
