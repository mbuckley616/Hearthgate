/**
 * Pick up and put down (Michael, 3 Dec): an item lifted on the hero screen or at Marta's stash rides
 * along under the pointer, its own space shown empty, until a click (or F or A) puts it down. Keys
 * and a pad move no pointer, so then it sits over the chosen space instead. It never takes a click:
 * the space beneath it does.
 */
export class HeldGhost {
  private readonly el = document.createElement('div');
  /** Where the pointer last was over the screen, or null once keys or a pad have moved the cursor. */
  private pointer: { x: number; y: number } | null = null;

  constructor(private readonly root: HTMLElement) {
    this.el.className = 'held-ghost';
    this.el.setAttribute('aria-hidden', 'true');
    this.el.style.display = 'none';
    root.appendChild(this.el);
    root.addEventListener('pointermove', (e) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      if (this.el.style.display !== 'none') this.place();
    });
  }

  /** Keys or a pad moved the cursor: the held item goes to the chosen space, not the pointer. */
  followCursor(): void {
    this.pointer = null;
  }

  /**
   * After each redraw: copy the held space's picture into the ghost (the space itself draws empty),
   * or hide it when nothing is held.
   */
  update(): void {
    const from = this.root.querySelector<HTMLElement>('.gear-cell.held');
    if (!from) {
      this.el.style.display = 'none';
      return;
    }
    this.el.innerHTML = from.innerHTML;
    this.el.className = `held-ghost ${[...from.classList].filter((c) => c === 'common' || c === 'rare').join(' ')}`;
    this.el.style.display = 'block';
    this.place();
  }

  private place(): void {
    let x: number;
    let y: number;
    if (this.pointer) ({ x, y } = this.pointer);
    else {
      const at = this.root.querySelector<HTMLElement>('.gear-cell.chosen');
      if (!at) return;
      const r = at.getBoundingClientRect();
      // Up and to the right of the chosen space, so the space it will land in stays in view.
      x = r.right - 6;
      y = r.top + 6;
    }
    this.el.style.transform = `translate(${Math.round(x - 26)}px, ${Math.round(y - 26)}px)`;
  }
}

/** The safe pocket's heading (D5): a lock and what it means, over its own row. */
export const POCKET_HEAD = `<div class="pocket-head"><svg class="pocket-lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 0 0-4 0v2z"/></svg><span>Kept if you fall</span></div>`;
