import type { ActionFrame } from '../input/actions';
import type { Card, CardKind } from '@hearthgate/shared/sim/cards';
import { PromptStrip } from './prompts';

/** The kind's mark, on the card's corner and large as its picture until the cards have art of their own. */
export const KIND_MARK: Record<CardKind, string> = {
  ability: '✦',
  upgrade: '▲',
  passive: '●',
  move: '➶',
  attunement: '◆',
};

export const KIND_WORD: Record<CardKind, string> = {
  ability: 'Ability',
  upgrade: 'Upgrade',
  passive: 'Passive',
  move: 'Move',
  attunement: 'Attunement',
};

/**
 * The card screen (`docs/progression.md`, "The screens"; `docs/menus.md`, the level-up card screen):
 * two or three cards side by side, each its kind's mark as a picture and in its corner, a name and
 * one line. Left and right (or up and down) choose, F or A takes the one chosen, a click or a tap
 * takes it at once (rule 4: keys and a pad first, nothing on hover, 48 px and more). Later puts the
 * choice off until the next fight ends; a card passed by comes back at the next choice anyway.
 * Focus starts on the first card. The pick is the page's to make: the browser keeps the save's
 * cards and the server checks them on the loadout (rule 1's save half), as it does the gear.
 */
export class CardScreen {
  private root = document.createElement('div');
  private head = document.createElement('div');
  private row = document.createElement('div');
  private cards: Card[] = [];
  private at = 0;
  private repeat = 0;
  private lastDir = '';
  visible = false;

  constructor(
    private onPick: (id: string) => void,
    private onLater: () => void,
  ) {
    this.root.className = 'card-screen';
    this.head.className = 'card-screen-head';
    this.row.className = 'card-screen-row';
    const foot = document.createElement('div');
    foot.className = 'card-screen-foot';
    foot.append(
      new PromptStrip([
        { actions: ['menuLeft', 'menuRight'], word: 'Choose' },
        { actions: ['interact'], word: 'Learn', run: () => this.pick() },
        { actions: ['menuBack'], word: 'Later', run: () => this.later() },
      ]).el,
    );
    this.root.append(this.head, this.row, foot);
    this.row.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-at]');
      if (!el) return;
      this.at = Number(el.dataset.at);
      this.pick();
    });
    this.root.style.display = 'none';
    document.body.appendChild(this.root);
  }

  /** Open on a choice: the first card chosen. */
  open(level: number, cards: Card[]): void {
    this.cards = cards;
    this.at = 0;
    this.visible = true;
    this.head.textContent = `Level ${level}: learn one`;
    this.root.style.display = 'flex';
    this.draw();
  }

  close(): void {
    this.visible = false;
    this.root.style.display = 'none';
  }

  /** Per frame while up: the screen takes the keys and the pad. */
  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    const x = actions.move.x + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const y = actions.move.y + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
    const dir =
      actions.pressed.has('menuLeft') || actions.pressed.has('menuUp') ? 'back'
      : actions.pressed.has('menuRight') || actions.pressed.has('menuDown') ? 'on'
      : Math.abs(x) > 0.5 ? (x > 0 ? 'on' : 'back') : Math.abs(y) > 0.5 ? (y > 0 ? 'back' : 'on') : '';
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      const n = this.cards.length;
      this.at = (this.at + (dir === 'on' ? 1 : n - 1)) % n;
      this.draw();
      this.repeat = dir === this.lastDir ? 0.15 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) this.pick();
    // Esc (menuBack) is the game's, which calls `later`; B (dodge) is the screen's.
    else if (actions.pressed.has('dodge')) this.later();
  }

  /** Esc, B or the Later button: off until the next fight ends. */
  later(): void {
    if (!this.visible) return;
    this.close();
    this.onLater();
  }

  private pick(): void {
    const c = this.cards[this.at];
    if (!c || !this.visible) return;
    this.close();
    this.onPick(c.id);
  }

  private draw(): void {
    this.row.innerHTML = this.cards
      .map(
        (c, i) => `<button class="learn-card kind-${c.kind}${i === this.at ? ' chosen' : ''}" data-at="${i}" data-card="${c.id}">
          <span class="learn-card-kind" aria-label="${KIND_WORD[c.kind]}">${KIND_MARK[c.kind]}</span>
          <span class="learn-card-pic" aria-hidden="true">${KIND_MARK[c.kind]}</span>
          <b class="learn-card-name">${c.name}</b>
          <span class="learn-card-line">${c.text}</span>
        </button>`,
      )
      .join('');
  }
}
