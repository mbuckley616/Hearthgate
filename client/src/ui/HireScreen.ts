import { PromptStrip } from './prompts';
import { tuning } from '@hearthgate/shared/config/tuning';
import { HENCH_KITS, type HenchKit } from '@hearthgate/shared/sim/classes';
import { tavernHenchmen } from '@hearthgate/shared/game/villageSave';
import { HIRES } from '@hearthgate/shared/sim/henchman';
import { CATALOGUE } from '@hearthgate/shared/sim/catalogue';
import type { ActionFrame } from '../input/actions';
import { gearIconUrl } from './gearIcons';
import { roman } from './villageWords';

/** Each kit's colour on its card, as the mockup's: a sellsword's red, an archer's green, a mage's violet, the Rogue's crimson. */
const KIT_COLOUR: Record<HenchKit, string> = { sword: '#e05a4a', bow: '#7ac860', staff: '#a07aff', rogue: '#c0304a' };
const KIT_WORDS: Record<HenchKit, string> = {
  sword: 'Closes in and guards.',
  bow: 'Shoots from range, steps back.',
  staff: 'Casts from range, sets up combos.',
  rogue: 'Daggers; steps behind and strikes.',
};

/** A weapon of the kit's for the card's picture, as the bag draws it. */
function kitIcon(kit: HenchKit): string {
  for (const e of CATALOGUE.values()) {
    if (e.slot !== 'weapon' || e.tier !== 1 || (kit === 'rogue' ? e.shape.id !== 'daggers' : e.shape.style !== kit || e.shape.id === 'daggers')) continue;
    const url = gearIconUrl(e);
    if (url) return `<img class="pixel-art" src="${url}" alt="">`;
  }
  return '';
}

/**
 * Old Fenn's hiring board at the Rusted Stag (P10; Michael's mockup): the hires stand in the room
 * behind, each with a card along the bottom, its name, kit, picture and price. As many may follow the
 * party at once as the Tavern's tier allows. Keys and pad first: left and right choose, F or A hires,
 * X or Q lets one go, Esc, Tab or B leave. Clicking works too. The village's room says yes.
 */
export class HireScreen {
  private root = document.createElement('div');
  private body = document.createElement('div');
  private at = 0;
  private hired = new Set<HenchKit>();
  private tier = 1;
  private coin = 0;
  private note = '';
  /** The board as last drawn. */
  private shown = '';
  private repeat = 0;
  private lastDir = '';
  visible = false;
  /** Back on the prompt strip (a click or a tap): Game closes the screen as Esc would. */
  onBack: () => void = () => {};

  constructor(
    private onHire: (kit: HenchKit) => void,
    private onDismiss: (kit: HenchKit) => void,
  ) {
    this.root.className = 'hire';
    const head = document.createElement('div');
    head.className = 'hire-head';
    head.innerHTML = '<h2>The Rusted Stag</h2><span>Hire companions</span>';
    // The prompt strip (menus 1) in place of the foot's sentence of keys.
    const strip = new PromptStrip([
      { actions: ['menuLeft', 'menuRight'], word: 'Choose' },
      { actions: ['interact'], word: 'Hire', run: () => this.hire(HENCH_KITS[this.at]!) },
      { actions: ['ability1'], word: 'Let go', run: () => this.dismiss(HENCH_KITS[this.at]!) },
      { actions: ['menuBack'], word: 'Back', run: () => this.onBack() },
    ]);
    strip.el.classList.add('hire-strip');
    // The board keeps to the foot (the root spaces its children apart), the strip under its cards.
    const low = document.createElement('div');
    low.className = 'hire-low';
    low.append(this.body, strip.el);
    this.root.append(head, low);
    this.root.addEventListener('click', (e) => this.onClick(e));
    document.body.appendChild(this.root);
    this.setVisible(false);
  }

  /** Open with who is already in the party, the Tavern's tier and the coin the player holds. */
  open(hired: readonly HenchKit[], tier: number, coin: number): void {
    this.update(hired, tier, coin);
    this.note = '';
    this.setVisible(true);
  }

  update(hired: readonly HenchKit[], tier: number, coin: number): void {
    this.hired = new Set(hired);
    this.tier = tier;
    this.coin = coin;
    if (this.visible) this.render();
  }

  say(text: string): void {
    this.note = text;
    if (this.visible) this.render();
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'flex' : 'none';
    if (v) this.render();
  }

  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    const x = actions.move.x + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const dir = Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : '';
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      this.at = (this.at + (dir === 'right' ? 1 : HENCH_KITS.length - 1)) % HENCH_KITS.length;
      this.render();
      this.repeat = dir === this.lastDir ? 0.15 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) this.hire(HENCH_KITS[this.at]!);
    else if (actions.pressed.has('attack') || actions.pressed.has('ability1')) this.dismiss(HENCH_KITS[this.at]!);
  }

  private hire(kit: HenchKit): void {
    if (this.hired.has(kit)) return this.say(`${HIRES[kit].name} is with you already.`);
    const room = tavernHenchmen(this.tier);
    if (room === 0) return this.say(`A tier I tavern has no one to send yet. Raise it to tier II with Old Fenn.`);
    if (this.hired.size >= room) return this.say(`A tier ${roman(this.tier)} tavern sends ${room} at a time. Raise it with Old Fenn for more.`);
    if (this.coin < tuning.village.hireCoin) return this.say(`${HIRES[kit].name} asks ${tuning.village.hireCoin} coin; you have ${this.coin}.`);
    this.onHire(kit);
  }

  private dismiss(kit: HenchKit): void {
    if (this.hired.has(kit)) this.onDismiss(kit);
  }

  private onClick(e: MouseEvent): void {
    // A phone shows one card at a time (menus 7); its arrows step through them as left and right do.
    const step = (e.target as HTMLElement).closest<HTMLElement>('[data-step]');
    if (step) {
      this.at = (this.at + Number(step.dataset.step) + HENCH_KITS.length) % HENCH_KITS.length;
      this.render();
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-kit]');
    if (!el) return;
    const kit = el.dataset.kit as HenchKit;
    this.at = HENCH_KITS.indexOf(kit);
    if (el.dataset.act === 'dismiss') this.dismiss(kit);
    else this.hire(kit);
    this.render();
  }

  private render(): void {
    const room = tavernHenchmen(this.tier);
    const cards = HENCH_KITS.map((kit, i) => {
      const h = HIRES[kit];
      const with_ = this.hired.has(kit);
      const action = with_
        ? `<button class="hire-act" data-kit="${kit}" data-act="dismiss">With you · let go <kbd>J</kbd> <kbd>RT</kbd></button>`
        : `<button class="hire-act" data-kit="${kit}">Hire · ${tuning.village.hireCoin} coin <kbd>F</kbd></button>`;
      return `<div class="hire-card${i === this.at ? ' chosen' : ''}${with_ ? ' with' : ''}" data-kit="${kit}">
          <b>${h.name}</b>
          <span class="hire-kit" style="color:${KIT_COLOUR[kit]}">${h.title}</span>
          <span class="hire-icon">${kitIcon(kit)}</span>
          <small>${KIT_WORDS[kit]}</small>
          ${action}
        </div>`;
    }).join('');
    const html = `
      <div class="hire-cards"><button class="hire-step" data-step="-1" aria-label="Previous">◀</button>${cards}<button class="hire-step" data-step="1" aria-label="Next">▶</button></div>
      <div class="hire-foot">
        <span>Tavern tier ${roman(this.tier)}: ${room} at a time · ${this.hired.size} with you · you have <b>${this.coin}</b> coin</span>
        <span class="store-note">${this.note}</span>
        <span class="muted">They follow you through every ring and take no loot</span>
      </div>`;
    // Game updates the board every frame: rebuilt each time, a button pressed in one frame was gone by
    // the release, so a click never landed (3 Dec playtest: "You cannot click with the mouse to hire").
    if (html === this.shown) return;
    this.shown = html;
    this.body.innerHTML = html;
  }
}
