import type { ActionFrame } from '../input/actions';

/**
 * Keys and a pad on a screen of plain buttons (menus 2): the title, the pause card and the settings and
 * controls they open. The game takes Tab and the arrows for itself, so the page's own focus never moves on
 * them; this moves it instead. Up and down (W and S, the arrows, the stick or d-pad) step through what can
 * be reached, left and right step a slider, F or A presses (Enter and Space press a button as ever).
 * Every element it reaches wears the one focus style (`theme.css`, "One focus style").
 */
const REACHABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

/** What keys and a pad can reach inside a root, in page order, leaving out what is hidden. */
export function reachable(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(REACHABLE)].filter((el) => el.getClientRects().length > 0);
}

/** Focus an element so the focus style shows, as a key's focus does (`focusVisible`, Chrome 117 and Firefox). */
export function focusShown(el: HTMLElement | undefined): void {
  el?.focus({ focusVisible: true, preventScroll: false } as FocusOptions);
}

/** A typed field takes its own keys; up and down still leave it, so a field never traps keys or a pad. */
function isTextField(el: Element | null): el is HTMLInputElement {
  return el instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(el.type) || el instanceof HTMLTextAreaElement;
}

export class MenuFocus {
  private lastDir = '';
  private repeat = 0;

  constructor(private readonly root: () => HTMLElement | null) {
    // In a typed field the game sees no keys (`isTypingInField`), so up and down are caught here.
    window.addEventListener('keydown', (e) => {
      const r = this.root();
      if (!r || !isTextField(document.activeElement) || !r.contains(document.activeElement)) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      this.step(r, e.key === 'ArrowDown' ? 1 : -1);
    });
  }

  /** On open: the main action (or else the first thing) focused. */
  open(main?: HTMLElement | null): void {
    const r = this.root();
    if (!r) return;
    focusShown(main ?? reachable(r)[0]);
  }

  /** Per frame while the screen is up. True when a press was taken here (so nothing else acts on it). */
  handle(actions: ActionFrame, dt: number): boolean {
    const r = this.root();
    if (!r) return false;
    const x = actions.move.x + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const y = actions.move.y + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
    const dir =
      actions.pressed.has('menuUp') ? 'up' : actions.pressed.has('menuDown') ? 'down' : actions.pressed.has('menuLeft') ? 'left' : actions.pressed.has('menuRight') ? 'right'
      : Math.abs(y) > 0.5 ? (y > 0 ? 'up' : 'down') : Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : '';
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      if (dir === 'up' || dir === 'down') this.step(r, dir === 'down' ? 1 : -1);
      else this.slide(dir === 'right' ? 1 : -1);
      this.repeat = dir === this.lastDir ? 0.12 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) {
      const at = document.activeElement as HTMLElement | null;
      if (at && r.contains(at) && !isTextField(at)) {
        at.click();
        return true;
      }
    }
    return false;
  }

  private step(r: HTMLElement, by: number): void {
    const list = reachable(r);
    if (list.length === 0) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    focusShown(list[at < 0 ? 0 : (at + by + list.length) % list.length]);
  }

  /** Left and right on a slider step it, telling its listeners as a drag would. */
  private slide(by: number): void {
    const el = document.activeElement;
    if (!(el instanceof HTMLInputElement) || el.type !== 'range') return;
    if (by > 0) el.stepUp();
    else el.stepDown();
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
