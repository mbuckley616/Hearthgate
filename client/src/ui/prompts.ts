import type { ButtonAction } from '../input/actions';
import { gamepadBindings, keyboardBindings } from '../input/bindings';

/**
 * The prompt strip (the menus note's builder item 1): one component for every menu's foot, a key glyph and a
 * word per action in place of a sentence of keys. Each glyph comes from `bindings.ts` for the device last used,
 * and each prompt is a 48 px button that does its action on a click or a tap (rules 4 and 5: the key first,
 * nothing on hover).
 */
export type PromptDevice = 'keyboard' | 'xbox' | 'playstation';

const KEY_NAMES: Record<string, string> = {
  Escape: 'Esc',
  Space: 'Space',
  Tab: 'Tab',
  Enter: 'Enter',
  ShiftLeft: 'Shift',
  ControlLeft: 'Ctrl',
  Backquote: '`',
  Backslash: '\\',
  Equal: '=',
  Minus: '-',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'];
const PLAYSTATION = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'];

/** A pad button's name on that pad (the standard mapping's index). */
export function padGlyph(button: number, device: 'xbox' | 'playstation'): string {
  return (device === 'xbox' ? XBOX : PLAYSTATION)[button] ?? `${button}`;
}

/** A keyboard code as its keycap: KeyF is F, Digit1 is 1, the named keys by their names. Mouse codes have none. */
export function keyGlyph(code: string): string | null {
  if (code.startsWith('Mouse') || code.startsWith('Wheel')) return null;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return KEY_NAMES[code] ?? code;
}

/**
 * An action's glyph for a device: its first key (not a mouse button) or its first pad button, as that pad
 * names it. Menu movement reads as the arrows on a keyboard (`menuUp` and the rest have no keys of their own).
 */
export function promptGlyph(action: ButtonAction, device: PromptDevice): string {
  if (device === 'keyboard') {
    for (const code of keyboardBindings[action] ?? []) {
      const g = keyGlyph(code);
      if (g) return g;
    }
    const arrows: Partial<Record<ButtonAction, string>> = { menuUp: '↑', menuDown: '↓', menuLeft: '←', menuRight: '→', menuTake: 'F', menuBack: 'Esc', pause: 'Esc' };
    return arrows[action] ?? '?';
  }
  const button = gamepadBindings[action]?.[0];
  if (button === undefined) return '?';
  return (device === 'xbox' ? XBOX : PLAYSTATION)[button] ?? `${button}`;
}

/**
 * Which pad a `Gamepad.id` names: Sony's (vendor 054c, or a DualShock or DualSense by name) reads as PlayStation,
 * every other pad as an Xbox pad, the standard mapping's own names.
 */
export function padDevice(id: string): PromptDevice {
  return /054c|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'playstation' : 'xbox';
}

/** The device whose glyphs the strips show: the one last pressed. */
let device: PromptDevice = 'keyboard';
const strips = new Set<PromptStrip>();

export function promptDevice(): PromptDevice {
  return device;
}

/** Called by input on a press: the strips redraw only when the device changes. */
export function setPromptDevice(d: PromptDevice): void {
  if (d === device) return;
  device = d;
  for (const s of strips) s.redraw();
}

export interface Prompt {
  /** The actions whose glyphs show, in order (Up and Down share one prompt). */
  actions: ButtonAction[];
  word: string;
  /** What a click or a tap does; a prompt with none is a label only. */
  run?: () => void;
}

/** A row of prompts at a menu's foot, each a 48 px button showing its glyphs and its word. */
export class PromptStrip {
  readonly el = document.createElement('div');
  private prompts: Prompt[] = [];
  private shown = '';

  constructor(prompts: Prompt[]) {
    this.el.className = 'prompt-strip';
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-prompt]');
      if (!b) return;
      e.stopPropagation();
      this.prompts[Number(b.dataset.prompt)]?.run?.();
    });
    strips.add(this);
    this.set(prompts);
  }

  set(prompts: Prompt[]): void {
    this.prompts = prompts;
    this.redraw();
  }

  redraw(): void {
    // Unchanged, the buttons stay: a screen that sets its prompts on every redraw must not swap a button out
    // between a press and its release, or the click never lands (as the Stag's board once did).
    const html = this.prompts
      .map(
        (p, i) =>
          `<button class="prompt" data-prompt="${i}"${p.run ? '' : ' disabled'}>${p.actions
            .map((a) => `<kbd class="glyph glyph-${device}">${promptGlyph(a, device)}</kbd>`)
            .join('')}<span>${p.word}</span></button>`,
      )
      .join('');
    if (html === this.shown) return;
    this.shown = html;
    this.el.innerHTML = html;
  }

  dispose(): void {
    strips.delete(this);
    this.el.remove();
  }
}
