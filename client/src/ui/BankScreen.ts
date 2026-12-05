import { PromptStrip } from './prompts';
import { stashSpaces } from '@hearthgate/shared/game/villageSave';
import { entryOf, type GearItem } from '@hearthgate/shared/sim/catalogue';
import type { ActionFrame } from '../input/actions';
import type { Profile, Space } from '../game/Profile';
import { gearIconUrl } from './gearIcons';
import { HeldGhost, POCKET_HEAD } from './heldItem';
import { gearLine, nameOf } from './gearText';
import { gearMarks } from './gearCompare';

/** The stash's width, as a bank's: wide and short, the bag beside it four across as on the hero screen. */
const STASH_COLS = 8;
const BAG_COLS = 4;
/** Two clicks on one space this close together are a double click, as on the hero screen. */
const DOUBLE_CLICK_MS = 400;

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * Marta's stash (P9; Michael, 28 Oct: "closer to a RuneScape bank"). The Storehouse's spaces in a
 * wide grid, the bag beside it with its safe pocket marked (D5). Pick up and put down with F or A
 * (or a click), which swaps with what is there; J or RT (or a double click) wears a bag item; X (or Q, or a shift-click) sends an item straight to
 * the other side. Esc, Tab or B puts a held item back, then leaves. The stash is the owner's, in their
 * browser with the village until Phase 3's ledger.
 */
export class BankScreen {
  private root = document.createElement('div');
  private body = document.createElement('div');
  private at: Space = { area: 'stash', i: 0 };
  private held: Space | null = null;
  private repeat = 0;
  private lastDir = '';
  private note = '';
  /** The last click on a space, for a double click: timed here, as every click redraws the grid. */
  private lastClick = { key: '', at: 0 };
  private readonly ghost: HeldGhost;
  visible = false;
  /** Back on the prompt strip (a click or a tap): Game closes the screen as Esc would. */
  onBack: () => void = () => {};

  constructor(
    private profile: Profile,
    /** An item set down in the bag or the stash, for its sound. */
    private onPut: (item: GearItem) => void = () => {},
    /** An item worn from the bag here: Game sends the new loadout, as the hero screen does. */
    private onWear: (item: GearItem) => void = () => {},
  ) {
    this.root.className = 'equip bank';
    const card = document.createElement('div');
    card.className = 'equip-card';
    const head = document.createElement('div');
    head.className = 'equip-head';
    head.innerHTML = '<h2>Marta’s Storehouse</h2>';
    // The prompt strip (menus 1) in place of the head's and foot's sentences of keys.
    const strip = new PromptStrip([
      { actions: ['menuUp', 'menuDown', 'menuLeft', 'menuRight'], word: 'Choose' },
      { actions: ['interact'], word: 'Lift or put', run: () => this.pickOrPut() },
      { actions: ['attack'], word: 'Wear', run: () => this.wear() },
      { actions: ['ability1'], word: 'Send across', run: () => this.quick() },
      { actions: ['menuBack'], word: 'Back', run: () => this.onBack() },
    ]);
    card.append(head, this.body, strip.el);
    this.root.appendChild(card);
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.onClick(e, true);
    });
    this.ghost = new HeldGhost(this.root);
    document.body.appendChild(this.root);
    this.setVisible(false);
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'flex' : 'none';
    if (v) {
      this.held = null;
      this.note = '';
      this.render();
    }
  }

  /** Esc, Tab or B: a held item goes back where it was first; true when the screen should close. */
  back(): boolean {
    if (this.held) {
      this.held = null;
      this.render();
      return false;
    }
    return true;
  }

  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    const x = actions.move.x + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const y = actions.move.y + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
    const dir = Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : Math.abs(y) > 0.5 ? (y > 0 ? 'up' : 'down') : actions.tapY ? (actions.tapY > 0 ? 'up' : 'down') : '';
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      this.step(dir);
      this.ghost.followCursor();
      this.render();
      this.repeat = dir === this.lastDir ? 0.12 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) this.pickOrPut();
    else if (actions.pressed.has('attack')) this.wear();
    else if (actions.pressed.has('ability1')) this.quick();
  }

  private size(area: Space['area']): number {
    return area === 'bag' ? this.profile.data.bag.length : this.profile.stash().length;
  }

  /** A bag space's column and row as drawn: the pocket's rows first, the rest from a fresh row. */
  private bagAt(i: number): [number, number] {
    const p = this.profile.pocketSize();
    const k = i < p ? i : i - p;
    return [k % BAG_COLS, (i < p ? 0 : Math.ceil(p / BAG_COLS)) + Math.floor(k / BAG_COLS)];
  }

  /** The bag space nearest that way from a column and row as drawn, or -1. */
  private bagToward(col: number, row: number, dx: number, dy: number): number {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.size('bag'); i++) {
      const [c, r] = this.bagAt(i);
      const along = (c - col) * dx + (r - row) * dy;
      if (along <= 0) continue;
      const score = along + Math.abs(dx ? r - row : c - col) * 3;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  /** Move the cursor; right off the stash's edge is the bag, left off the bag's is the stash. */
  private step(dir: string): void {
    const { area, i } = this.at;
    const [dx, dy] = dir === 'left' ? [-1, 0] : dir === 'right' ? [1, 0] : dir === 'up' ? [0, -1] : [0, 1];
    if (area === 'bag') {
      const [col, row] = this.bagAt(i);
      if (dir === 'left' && col === 0) {
        this.at = { area: 'stash', i: Math.min(this.size('stash') - 1, row * STASH_COLS + STASH_COLS - 1) };
        return;
      }
      const to = this.bagToward(col, row, dx, dy);
      if (to >= 0) this.at = { area, i: to };
      return;
    }
    const col = i % STASH_COLS;
    const row = Math.floor(i / STASH_COLS);
    const n = this.size(area);
    if (dir === 'up' && row > 0) this.at = { area, i: i - STASH_COLS };
    else if (dir === 'down' && i + STASH_COLS < n) this.at = { area, i: i + STASH_COLS };
    else if (dir === 'left' && col > 0) this.at = { area, i: i - 1 };
    else if (dir === 'right' && col < STASH_COLS - 1 && i + 1 < n) this.at = { area, i: i + 1 };
    else if (dir === 'right') {
      // Into the bag's first column, on the row drawn level with this one or the last.
      const to = this.bagToward(-1, row, 1, 0);
      if (to >= 0) this.at = { area: 'bag', i: to };
    }
  }

  /** F or A: pick up what is here, or put the held item down here (swapping with what is there). */
  private pickOrPut(): void {
    if (!this.held) {
      if (this.profile.itemIn(this.at)) this.held = { ...this.at };
    } else {
      const item = this.profile.itemIn(this.held);
      if (this.held.area !== this.at.area || this.held.i !== this.at.i) this.profile.swap(this.held, this.at);
      if (item) this.onPut(item);
      this.held = null;
    }
    this.note = '';
    this.render();
  }

  /** J or RT (or a double click), as on the hero screen: wear the chosen bag item; what it replaces takes its space. */
  private wear(): void {
    this.held = null;
    const item = this.at.area === 'bag' ? this.profile.itemIn(this.at) : null;
    if (!item) {
      this.note = this.at.area === 'stash' ? 'Take it into your bag to wear it.' : '';
    } else {
      this.profile.wear(this.at.i);
      this.note = '';
      this.onWear(item);
    }
    this.render();
  }

  /** X (or Q): straight to the first free space on the other side. */
  private quick(): void {
    this.held = null;
    const item = this.profile.itemIn(this.at);
    if (!item) return;
    if (!this.profile.quickMove(this.at)) this.note = this.at.area === 'bag' ? 'The stash is full: Marta needs a bigger storehouse.' : 'Your bag is full.';
    else {
      this.note = '';
      this.onPut(item);
    }
    this.render();
  }

  private onClick(e: MouseEvent, quick = false): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-area]');
    if (!el) return;
    this.at = { area: el.dataset.area as Space['area'], i: Number(el.dataset.i) };
    const key = `${this.at.area}:${this.at.i}`;
    const double = key === this.lastClick.key && e.timeStamp - this.lastClick.at < DOUBLE_CLICK_MS;
    this.lastClick = double ? { key: '', at: 0 } : { key, at: e.timeStamp };
    if (quick || e.shiftKey) this.quick();
    // A double click on a bag item wears it (Michael, 3 Dec): the first click lifted it, so the second wears instead of putting it back.
    else if (double && this.at.area === 'bag' && this.profile.itemIn(this.at)) this.wear();
    else this.pickOrPut();
  }

  private cellHtml(item: GearItem | null, area: Space['area'], i: number, pocket: boolean): string {
    const chosen = this.at.area === area && this.at.i === i ? ' chosen' : '';
    const held = this.held && this.held.area === area && this.held.i === i ? ' held' : '';
    const lock = pocket ? ' pocket' : '';
    if (!item) return `<button class="gear-cell empty${lock}${chosen}" data-area="${area}" data-i="${i}"></button>`;
    const e = entryOf(item);
    const icon = gearIconUrl(e);
    const picture = icon
      ? `<img class="pixel-art gear-icon" src="${icon}" alt="">`
      : `<span class="gear-swatch" style="background:linear-gradient(135deg, ${hex(e.material.colors.base)} 55%, ${hex(e.material.colors.trim)})"></span>`;
    return `<button class="gear-cell ${item.rarity}${lock}${chosen}${held}" data-area="${area}" data-i="${i}" title="${nameOf(item)}">${picture}<span class="gear-short">${e.shape.name}</span>${gearMarks(item, this.profile.data.worn)}</button>`;
  }

  private render(): void {
    const stash = this.profile.stash();
    const used = stash.filter(Boolean).length;
    const room = stashSpaces(this.profile.village.tiers.storehouse);
    const pocket = this.profile.pocketSize();
    const stashCells = stash.map((it, i) => this.cellHtml(it, 'stash', i, false)).join('');
    const bag = this.profile.data.bag.map((it, i) => this.cellHtml(it, 'bag', i, i < pocket));
    // The safe pocket is its own row, set apart under a lock (Michael, 3 Dec).
    const bagCells = `${pocket > 0 ? `<div class="pocket-box">${POCKET_HEAD}<div class="bank-grid bag-grid">${bag.slice(0, pocket).join('')}</div></div>` : ''}<div class="bank-grid bag-grid">${bag.slice(pocket).join('')}</div>`;
    const shown = this.profile.itemIn(this.held ?? this.at);
    const detail = shown
      ? `<div class="item-name ${shown.rarity}">${nameOf(shown)}${this.held ? ' <span class="muted">(held)</span>' : ''}</div><div class="muted">${gearLine(shown)}</div>`
      : '<div class="muted">An empty space.</div>';
    this.body.innerHTML = `
      <div class="bank-cols">
        <section><h3>The stash <span class="muted">${used} of ${room}</span></h3><div class="bank-grid stash-grid">${stashCells}</div></section>
        <section><h3>Your bag</h3><div class="bank-bag">${bagCells}</div></section>
      </div>
      <div class="bank-detail">${detail}</div>
      <div class="store-note">${this.note}</div>
      <div class="muted talent-note">On a run a wipe takes the bag, all but its pocket; the stash and what you wear are safe</div>`;
    this.ghost.update();
  }
}
