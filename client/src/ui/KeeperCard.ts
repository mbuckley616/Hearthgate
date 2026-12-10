import type { ActionFrame } from '../input/actions';
import { choiceIcon, type ChoiceIcon } from './choiceIcons';
import { costRow, LOCK_ICON, type Amounts } from './costIcons';
import { PromptStrip } from './prompts';

/**
 * Up, down or neither for a menu this frame: a held stick or key first, then a tap that came and went
 * since the last frame (as `interact`'s press is kept), then the zoom keys and d-pad.
 */
export function menuDir(actions: ActionFrame): 'up' | 'down' | '' {
  const y = actions.move.y + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
  if (Math.abs(y) > 0.5) return y > 0 ? 'up' : 'down';
  if (actions.tapY) return actions.tapY > 0 ? 'up' : 'down';
  return actions.pressed.has('zoomIn') ? 'up' : actions.pressed.has('zoomOut') || actions.pressed.has('zoomCycle') ? 'down' : '';
}

/** One of a keeper's buttons: what it does, and why it cannot be pressed now, if it cannot. */
export interface KeeperChoice {
  id: string;
  label: string;
  /** A second line under the label: a price, what a tier brings. */
  detail?: string;
  /** Shown greyed with this reason instead of acting. */
  blocked?: string;
  /** A price as icons (menus 4): have over need, each short one in ember; the need alone without `have`. */
  cost?: { need: Amounts; have?: Amounts };
  /** Its picture beside the two or three words (menus 5). */
  icon?: ChoiceIcon;
  /** Locked with no words: the cost row says why (menus 4). A press plays the "no" sound and does nothing. */
  locked?: boolean;
}

/** One tier on a building's path (the upgrade ceremony; Michael, 30 Oct, A): what it gives and costs, and where the village is on it. */
export interface TierStep {
  tier: string;
  gives: string;
  /** Its price as icons (menus 4). */
  cost?: Amounts;
  state: 'built' | 'current' | 'next' | 'later';
  /** The next tier only: what the village and its owner hold, so the price reads have over need. */
  have?: Amounts;
}

/**
 * A keeper's card (P11; Michael, 29 Oct: "We need to add clear buttons/choices"): F (or A) by Wren,
 * Aldous, Marta or Fenn opens it at once, their line on top and their choices as buttons under it,
 * 48 px tall. Up and down choose, F or A takes the one chosen, Esc or B leaves; a click works too.
 * Nothing is held and nothing is timed: building a tier is one button, and the card opens on the
 * keeper's own menu, so a second F never spends anything.
 */
export class KeeperCard {
  private root = document.createElement('div');
  private name = document.createElement('div');
  private line = document.createElement('div');
  private path = document.createElement('div');
  private list = document.createElement('div');
  private foot = document.createElement('div');
  private choices: KeeperChoice[] = [];
  private at = 0;
  private shown = '';
  /** Words above the choices for one keeper alone: the gate-warden's Hearthgate seals (towns 8). */
  private readonly banner = document.createElement('div');
  private repeat = 0;
  private lastDir = '';
  private steps: TierStep[] | undefined;
  /** The villager the card is for, by id. */
  keeper: string | null = null;
  visible = false;

  constructor(
    private onChoose: (id: string) => void,
    /** A locked choice pressed: the "no" sound (menus 4). */
    private onRefused: () => void = () => {},
  ) {
    this.root.className = 'keeper-card';
    this.name.className = 'keeper-name';
    this.line.className = 'keeper-line';
    this.path.className = 'keeper-path';
    this.banner.className = 'keeper-banner';
    this.banner.style.display = 'none';
    this.list.className = 'keeper-choices';
    this.foot.className = 'keeper-foot';
    // The prompt strip (menus 1) in place of a sentence of keys: Take and Back are buttons a click or tap presses.
    this.foot.append(
      new PromptStrip([
        { actions: ['menuUp', 'menuDown'], word: 'Choose' },
        { actions: ['interact'], word: 'Take', run: () => this.choose() },
        { actions: ['menuBack'], word: 'Back', run: () => this.onChoose('leave') },
      ]).el,
    );
    this.root.append(this.name, this.line, this.banner, this.path, this.list, this.foot);
    this.list.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-at]');
      if (!el) return;
      this.at = Number(el.dataset.at);
      this.choose();
    });
    document.body.appendChild(this.root);
    this.root.style.display = 'none';
  }

  /** Open for a keeper: the first choice (their menu) is the one chosen; `banner` (HTML, read only) under their line. */
  open(keeper: string, name: string, line: string, choices: KeeperChoice[], banner = ''): void {
    this.keeper = keeper;
    this.banner.innerHTML = banner;
    this.banner.style.display = banner ? 'block' : 'none';
    this.at = 0;
    this.visible = true;
    this.root.style.display = 'block';
    this.update(name, line, choices);
  }

  /** A new page of the card (its tier path, or back): the first choice is the one chosen again. */
  turn(name: string, line: string, choices: KeeperChoice[], path?: TierStep[]): void {
    this.at = 0;
    this.update(name, line, choices, path);
  }

  /** Keep the card true while it is up (a tier built, coin spent): redrawn only when something changed. */
  update(name: string, line: string, choices: KeeperChoice[], path?: TierStep[]): void {
    this.choices = choices;
    this.at = Math.min(this.at, choices.length - 1);
    const key = JSON.stringify([name, line, choices, this.at, path]);
    if (key === this.shown) return;
    this.shown = key;
    this.steps = path;
    this.name.textContent = name;
    this.line.textContent = line;
    this.path.style.display = path ? 'grid' : 'none';
    this.path.innerHTML = (path ?? [])
      .map(
        (t) => `<div class="keeper-tier ${t.state}">
          <b>Tier ${t.tier}</b><span>${t.gives}</span>${t.cost ? costRow(t.cost, t.have) : ''}
        </div>`,
      )
      .join('');
    this.list.innerHTML = choices
      .map(
        (c, i) => `<button class="keeper-choice${i === this.at ? ' chosen' : ''}${c.blocked || c.locked ? ' blocked' : ''}" data-at="${i}"${c.locked ? ' aria-disabled="true"' : ''}>
          ${c.icon ? choiceIcon(c.icon) : ''}<span class="choice-words"><b>${c.blocked || c.locked ? LOCK_ICON : ''}${c.label}</b>${c.cost ? costRow(c.cost.need, c.cost.have) : ''}${c.detail ? `<small>${c.detail}</small>` : ''}${c.blocked ? `<small class="why">${c.blocked}</small>` : ''}</span>
        </button>`,
      )
      .join('');
  }

  /** Stand aside while the ceremony plays at the building, and come back after it. */
  veil(on: boolean): void {
    this.root.style.visibility = on ? 'hidden' : '';
  }

  close(): void {
    this.visible = false;
    this.keeper = null;
    this.shown = '';
    this.steps = undefined;
    this.root.style.display = 'none';
  }

  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    const dir = menuDir(actions);
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      const n = this.choices.length;
      this.at = (this.at + (dir === 'down' ? 1 : n - 1)) % n;
      this.update(this.name.textContent ?? '', this.line.textContent ?? '', this.choices, this.steps);
      this.repeat = dir === this.lastDir ? 0.15 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) this.choose();
    // Esc (menuBack) is the game's, with Tab, so one press steps back once; B (dodge) is the card's.
    else if (actions.pressed.has('dodge')) this.onChoose('leave');
  }

  private choose(): void {
    const c = this.choices[this.at];
    if (!c) return;
    if (c.blocked || c.locked) this.onRefused();
    else this.onChoose(c.id);
  }
}
