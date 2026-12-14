import { PromptStrip, promptDevice, promptGlyph } from './prompts';
import { enemyPortrait } from './enemyPortraits';
import type { ButtonAction } from '../input/actions';
import { DIFFICULTIES, MAX_FLOORS, MODIFIERS, MODIFIER_IDS, SIZES, SIZE_IDS, STORY, maxDifficulty, randomOpen, type ModifierId, type PortalChoice, type SizeId, type StoryDungeon } from '@hearthgate/shared/game/portalChoice';
import { BODY_SLOT_NAMES, CATALOGUE, type BodySlot } from '@hearthgate/shared/sim/catalogue';
import { tuning } from '@hearthgate/shared/config/tuning';
import { DUNGEON_TYPES, DUNGEON_TYPE_IDS, type DungeonType } from '@hearthgate/shared/level/dungeonTypes';
import { dressing } from '@hearthgate/shared/sim/roles';
import type { HandDungeon } from '@hearthgate/shared/level/handmade';
import type { ActionFrame } from '../input/actions';
import { gearIconUrl } from './gearIcons';
import { roman } from './villageWords';
import { sealRowHtml } from './sealRow';
import type { TownId } from '@hearthgate/shared/game/towns';
import type { SealLight } from '@hearthgate/shared/game/worldSave';

type Tab = 'story' | 'random';
/** A padlock, drawn in the card's ink: a locked dungeon and the locked Random tab. */
const LOCK = '<svg class="portal-lock" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M6 9 V6 a4 4 0 0 1 8 0 V9" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="9" width="12" height="9" rx="1.5" fill="currentColor"/></svg>';
/** The Random tab's rows, in order. */
const ROWS = ['floors', 'size', 'type', 'difficulty', 'modifier'] as const;
/** The modifier row's choices (P8): none, then each twist. */
const MODIFIER_CHOICES: readonly (ModifierId | null)[] = [null, ...MODIFIER_IDS];

/** The design doc's eight dungeon types (E1a): those with a roster open, the rest shown locked. */
const OPEN_TYPES = DUNGEON_TYPE_IDS.filter((t) => DUNGEON_TYPES[t].open);

/** One icon for each reward slot: its first catalogue entry, as the bag would draw it. */
function slotIcon(slot: BodySlot): string {
  for (const e of CATALOGUE.values()) {
    if (e.slot !== slot) continue;
    const url = gearIconUrl(e);
    if (url) return `<img class="pixel-art" src="${url}" alt="">`;
  }
  return '';
}

/**
 * Keeper Wren's portal menu (P7; Michael's mockup, 28 Oct): two tabs. Story lists the curated dungeons
 * in order, each opening when the one before is cleared, with its levels, words, rewards and key
 * enemies; the player's own hand-built dungeons follow. Random shapes a run: floors, size and a
 * difficulty the shrine's tier caps; the dungeon type, of the eight those with a roster (E1a). Keys and pad first (rule 4): Q and E (LB, RB)
 * change tab, up and down choose, left and right change a setting, F or A opens the portal, Esc, Tab
 * or B leave. Clicking works too.
 */
export class PortalScreen {
  private root = document.createElement('div');
  private body = document.createElement('div');
  private tab: Tab = 'story';
  private storyAt = 0;
  private row = 0;
  private floors = 3;
  private size: SizeId = 'medium';
  private difficulty = 1;
  private modifier: ModifierId | null = null;
  private type: DungeonType = OPEN_TYPES[0];
  private repeat = 0;
  private lastDir = '';
  private cleared = new Set<string>();
  private shrineTier = 1;
  private own: HandDungeon[] = [];
  /** The one main action, kept at the card's foot (menus 6: pinned in view on a phone). */
  private foot = document.createElement('div');
  /** The Hearthgate's four seals in the header (towns 8). */
  private seals = document.createElement('div');
  visible = false;
  /** Back on the prompt strip (a click or a tap): Game closes the screen as Esc would. */
  onBack: () => void = () => {};

  constructor(
    private onChoose: (choice: PortalChoice) => void,
    private onHand: (dungeon: HandDungeon) => void,
  ) {
    this.root.className = 'equip portal-menu';
    const card = document.createElement('div');
    card.className = 'equip-card portal-card';
    const keeper = document.createElement('div');
    keeper.className = 'portal-keeper';
    keeper.innerHTML = '<h2>The Portal Keeper</h2><p>“Every gate leads somewhere. Tell me where you seek to go.”</p>';
    keeper.append(this.seals);
    // The prompt strip (menus 1) in place of the tabs' sentence of keys; the tab keys sit on the tabs (menus 6)
    // and Open's on the Open button, so the strip keeps only what has no button of its own.
    const strip = new PromptStrip([
      { actions: ['menuUp', 'menuDown'], word: 'Choose' },
      { actions: ['menuBack'], word: 'Back', run: () => this.onBack() },
    ]);
    this.foot.className = 'portal-foot';
    const open = document.createElement('div');
    open.className = 'portal-foot-action';
    this.foot.append(open, strip.el);
    card.append(keeper, this.body, this.foot);
    this.root.appendChild(card);
    this.root.addEventListener('click', (e) => this.onClick(e));
    document.body.appendChild(this.root);
    this.setVisible(false);
  }

  /** Open with what the player has cleared, the shrine's tier, their own hand-built dungeons and the Hearthgate's seals. */
  open(cleared: readonly string[], shrineTier: number, own: readonly HandDungeon[], seals: Partial<Record<TownId, SealLight | null>> = {}): void {
    this.seals.innerHTML = sealRowHtml(seals);
    this.cleared = new Set(cleared);
    this.shrineTier = shrineTier;
    this.own = own.filter((d) => !STORY.some((s) => 'hand' in s.run && s.run.hand.name === d.name));
    this.difficulty = Math.min(this.difficulty, maxDifficulty(shrineTier));
    if (!randomOpen(shrineTier)) this.tab = 'story';
    // Start on the first story dungeon not yet cleared.
    const next = STORY.findIndex((s) => !this.cleared.has(s.id));
    this.storyAt = next < 0 ? 0 : next;
    this.setVisible(true);
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'flex' : 'none';
    if (v) this.render();
  }

  private isOpen(i: number): boolean {
    return i === 0 || this.cleared.has(STORY[i - 1].id);
  }

  private entries(): number {
    return STORY.length + this.own.length;
  }

  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    if (actions.pressed.has('ability1') || actions.pressed.has('ability2')) return this.switchTab();
    const x = actions.move.x + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const y = actions.move.y + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
    const dir = Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : Math.abs(y) > 0.5 ? (y > 0 ? 'up' : 'down') : actions.tapY ? (actions.tapY > 0 ? 'up' : 'down') : '';
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      this.step(dir);
      this.render();
      this.repeat = dir === this.lastDir ? 0.12 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (actions.pressed.has('interact')) this.choose();
  }

  /** The Random tab is drawn locked until the Portal's third tier and cannot be chosen (menus 6). */
  private switchTab(): void {
    if (this.tab === 'story' && !randomOpen(this.shrineTier)) return;
    this.tab = this.tab === 'story' ? 'random' : 'story';
    this.render();
  }

  private step(dir: string): void {
    if (this.tab === 'story') {
      if (dir === 'up') this.storyAt = Math.max(0, this.storyAt - 1);
      if (dir === 'down') this.storyAt = Math.min(this.entries() - 1, this.storyAt + 1);
      return;
    }
    if (dir === 'up') this.row = Math.max(0, this.row - 1);
    if (dir === 'down') this.row = Math.min(ROWS.length - 1, this.row + 1);
    if (dir === 'left' || dir === 'right') this.change(ROWS[this.row], dir === 'right' ? 1 : -1);
  }

  private change(row: (typeof ROWS)[number], by: 1 | -1): void {
    if (row === 'floors') this.floors = Math.max(1, Math.min(MAX_FLOORS, this.floors + by));
    if (row === 'size') this.size = SIZE_IDS[Math.max(0, Math.min(SIZE_IDS.length - 1, SIZE_IDS.indexOf(this.size) + by))];
    if (row === 'difficulty') this.difficulty = Math.max(0, Math.min(maxDifficulty(this.shrineTier), this.difficulty + by));
    if (row === 'type') this.type = OPEN_TYPES[Math.max(0, Math.min(OPEN_TYPES.length - 1, OPEN_TYPES.indexOf(this.type) + by))];
    if (row === 'modifier') this.modifier = MODIFIER_CHOICES[Math.max(0, Math.min(MODIFIER_CHOICES.length - 1, MODIFIER_CHOICES.indexOf(this.modifier) + by))];
  }

  /** F or A: open the chosen portal (a locked story dungeon stays shut). */
  private choose(): void {
    if (this.tab === 'random') {
      if (!randomOpen(this.shrineTier)) return;
      this.onChoose({ kind: 'random', floors: this.floors, size: this.size, difficulty: this.difficulty, modifier: this.modifier, type: this.type });
      return;
    }
    if (this.storyAt >= STORY.length) {
      this.onHand(this.own[this.storyAt - STORY.length]);
      return;
    }
    if (this.isOpen(this.storyAt)) this.onChoose({ kind: 'story', id: STORY[this.storyAt].id });
  }

  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act!;
    if (act === 'tab' && (el.dataset.tab === 'story' || randomOpen(this.shrineTier))) this.tab = el.dataset.tab as Tab;
    if (act === 'story') this.storyAt = Number(el.dataset.i);
    if (act === 'set') {
      this.row = ROWS.indexOf(el.dataset.row as (typeof ROWS)[number]);
      const row = ROWS[this.row];
      if (row === 'size') this.size = el.dataset.value as SizeId;
      if (row === 'difficulty' && Number(el.dataset.value) <= maxDifficulty(this.shrineTier)) this.difficulty = Number(el.dataset.value);
      if (row === 'floors') this.change('floors', el.dataset.value === '+' ? 1 : -1);
      if (row === 'modifier') this.modifier = el.dataset.value ? (el.dataset.value as ModifierId) : null;
      if (row === 'type' && OPEN_TYPES.includes(el.dataset.value as DungeonType)) this.type = el.dataset.value as DungeonType;
    }
    if (act === 'open') this.choose();
    this.render();
  }

  private storyRow(s: StoryDungeon, i: number): string {
    const open = this.isOpen(i);
    const done = this.cleared.has(s.id);
    // A locked row shows what opens it: the lock, and the number of the dungeon before it (menus 6).
    const mark = done ? '✓' : open ? '' : `${LOCK}<span class="portal-needs-num">${String(i).padStart(2, '0')}</span>`;
    return `<button class="portal-entry${i === this.storyAt ? ' chosen' : ''}${open ? '' : ' locked'}" data-act="story" data-i="${i}">
        <span class="portal-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="portal-entry-name"><b>${s.name}</b><small>Lv. ${s.levels[0]}–${s.levels[1]}</small></span>
        <span class="portal-mark">${mark}</span>
      </button>`;
  }

  private storyDetail(): string {
    if (this.storyAt >= STORY.length) {
      const d = this.own[this.storyAt - STORY.length];
      return `<h3>${d.name}</h3><div class="muted">Your own dungeon, from the editor · ${d.floors.length} floor${d.floors.length === 1 ? '' : 's'}</div>
        <p>Laid out by your hand. Every floor as you left it.</p>`;
    }
    const s = STORY[this.storyAt];
    const open = this.isOpen(this.storyAt);
    const floors = 'hand' in s.run ? s.run.hand.floors.length : s.run.floors;
    const rewards = s.rewards.map((slot) => `<span class="portal-reward" title="${BODY_SLOT_NAMES[slot]}">${slotIcon(slot)}<small>${BODY_SLOT_NAMES[slot]}</small></span>`).join('');
    // Key enemies as portraits with their names under (menus 6), the concept art's row of faces.
    const enemies = s.enemies.map((k) => `<span class="portal-enemy">${enemyPortrait(k, s.type)}<small>${dressing(k, s.type).name}</small></span>`).join('');
    // Locked: what opens it, as a picture (the lock, the dungeon before it crossed out until beaten), no sentence.
    const before = STORY[this.storyAt - 1];
    const action = open
      ? ''
      : `<div class="portal-locked">${LOCK}<span class="portal-arrow">←</span><span class="portal-needs"><span class="portal-num">${String(this.storyAt).padStart(2, '0')}</span><b>${before.name}</b></span></div>`;
    const twist = s.run.modifier ? ` · <span class="portal-twist">${MODIFIERS[s.run.modifier].name}: ${MODIFIERS[s.run.modifier].words}</span>` : '';
    return `<h3>${s.name}</h3><div class="muted">${DUNGEON_TYPES[s.type].name} · Lv. ${s.levels[0]}–${s.levels[1]} · ${floors} floor${floors === 1 ? '' : 's'} · ${DIFFICULTIES[s.run.difficulty].name}${twist}</div>
      <p>${s.blurb}</p>
      <h4>Potential rewards</h4><div class="portal-rewards">${rewards}</div>
      <h4>Key enemies</h4><div class="portal-enemies">${enemies}</div>
      ${action}`;
  }

  private randomHtml(): string {
    const cap = maxDifficulty(this.shrineTier);
    const chosen = (r: (typeof ROWS)[number]) => (ROWS[this.row] === r ? ' chosen' : '');
    const sizes = SIZE_IDS.map(
      (id) => `<button class="portal-opt${this.size === id ? ' on' : ''}" data-act="set" data-row="size" data-value="${id}">${SIZES[id].name}<small>${SIZES[id].rooms}</small></button>`,
    ).join('');
    // Every type is listed so the eight are known; a locked one says why instead of its flavour.
    const types = DUNGEON_TYPE_IDS.map((t) => {
      const d = DUNGEON_TYPES[t];
      const why = d.open ? d.flavour : d.region === 'any' ? 'not yet' : `${d.region} only`;
      return `<button class="portal-opt portal-type${this.type === t ? ' on' : ''}${d.open ? '' : ' locked'}" data-act="set" data-row="type" data-value="${t}">${d.name}<small>${why}</small></button>`;
    }).join('');
    const mods = MODIFIER_CHOICES.map(
      (m) => `<button class="portal-opt${this.modifier === m ? ' on' : ''}" data-act="set" data-row="modifier" data-value="${m ?? ''}">${m ? MODIFIERS[m].name : 'None'}<small>${m ? MODIFIERS[m].words : 'as it comes'}</small></button>`,
    ).join('');
    const diffs = DIFFICULTIES.map((d, i) => {
      const locked = i > cap;
      const pct = Math.round((d.mult - 1) * 100);
      return `<button class="portal-opt${this.difficulty === i ? ' on' : ''}${locked ? ' locked' : ''}" data-act="set" data-row="difficulty" data-value="${i}">${d.name}<small>${locked ? `shrine tier ${i}` : pct === 0 ? 'as it comes' : `${pct > 0 ? '+' : ''}${pct}%`}</small></button>`;
    }).join('');
    return `<p class="muted">Let the portal reshape itself. No two runs the same.</p>
      <div class="portal-row${chosen('floors')}"><h4>1. Floor count</h4><div class="portal-floors">
        <button class="portal-step" data-act="set" data-row="floors" data-value="-">◀</button><b>${this.floors}</b><button class="portal-step" data-act="set" data-row="floors" data-value="+">▶</button><small>1 – ${MAX_FLOORS}</small></div></div>
      <div class="portal-row${chosen('size')}"><h4>2. Dungeon size</h4><div class="portal-opts">${sizes}</div></div>
      <div class="portal-row${chosen('type')}"><h4>3. Dungeon type</h4><div class="portal-opts portal-types">${types}</div></div>
      <div class="portal-row${chosen('difficulty')}"><h4>4. Difficulty <span class="muted">stronger enemies, better rewards</span></h4><div class="portal-opts">${diffs}</div></div>
      <div class="portal-row${chosen('modifier')}"><h4>5. Modifier <span class="muted">a twist on the run</span></h4><div class="portal-opts">${mods}</div></div>
`;
  }

  /** The foot's Open button: Reshape on the Random tab, Open on a story or own dungeon, locked on a shut one. */
  private footHtml(): string {
    const key = `<kbd class="glyph glyph-${promptDevice()}">${promptGlyph('interact', promptDevice())}</kbd>`;
    if (this.tab === 'random') return `<button class="portal-open" data-act="open">${key}Reshape portal</button>`;
    if (this.storyAt < STORY.length && !this.isOpen(this.storyAt)) return `<button class="portal-open locked" data-act="open" disabled>${LOCK}Open portal</button>`;
    return `<button class="portal-open" data-act="open">${key}Open portal</button>`;
  }

  private render(): void {
    // The tab keys as glyphs on the tabs themselves (menus 6); Random locked until the Portal's third tier
    // (Michael, 31 Oct, A), its padlock and the tier on the tab, not chosen until then.
    const glyph = (a: ButtonAction) => `<kbd class="glyph glyph-${promptDevice()}">${promptGlyph(a, promptDevice())}</kbd>`;
    const shut = !randomOpen(this.shrineTier);
    const tabs = `<div class="portal-tabs">
        <button class="portal-tab${this.tab === 'story' ? ' on' : ''}" data-act="tab" data-tab="story">${glyph('ability1')}Story dungeons</button>
        <button class="portal-tab${this.tab === 'random' ? ' on' : ''}${shut ? ' locked' : ''}" data-act="tab" data-tab="random"${shut ? ' aria-disabled="true"' : ''}>${shut ? `${LOCK}<span class="portal-tier">${roman(tuning.village.randomFromTier)}</span>` : ''}Random dungeon${glyph('ability2')}</button>
      </div>`;
    // Unchanged, the button stays, so a press and its release land on the same one.
    const footEl = this.foot.firstElementChild as HTMLElement;
    const foot = this.footHtml();
    if (footEl.dataset.shown !== foot) {
      footEl.dataset.shown = foot;
      footEl.innerHTML = foot;
    }
    if (this.tab === 'random') {
      this.body.innerHTML = `${tabs}<div class="portal-random">${this.randomHtml()}</div>`;
      return;
    }
    const list = STORY.map((s, i) => this.storyRow(s, i)).join('');
    const own = this.own
      .map(
        (d, n) =>
          `<button class="portal-entry${STORY.length + n === this.storyAt ? ' chosen' : ''}" data-act="story" data-i="${STORY.length + n}"><span class="portal-num">✎</span><span class="portal-entry-name"><b>${d.name}</b><small>your own</small></span></button>`,
      )
      .join('');
    this.body.innerHTML = `${tabs}<div class="portal-story">
        <div class="portal-list">${list}${own ? `<h4>Your dungeons</h4>${own}` : ''}</div>
        <div class="portal-detail">${this.storyDetail()}</div>
      </div>`;
    this.body.querySelector('.portal-entry.chosen')?.scrollIntoView({ block: 'nearest' });
  }
}
