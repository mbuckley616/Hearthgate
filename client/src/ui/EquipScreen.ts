import { PromptStrip, type Prompt } from './prompts';
import { COMBOS, COMBO_NAMES, MASTERY_ROMAN, masteryBonus, masteryRank, masteryThresholds } from '@hearthgate/shared/sim/mastery';
import { ABILITY_NAMES, OFFHAND_ABILITY, STYLES, tuning, type AbilityKind, type Style } from '@hearthgate/shared/config/tuning';
import { cardById, slotKind, slottable } from '@hearthgate/shared/sim/cards';
import { ICONS, iconUrl } from './pixelArt';
import { KIND_MARK, KIND_WORD } from './CardScreen';
import { BODY_SLOTS, BODY_SLOT_NAMES, entryOf, socketsOf, type BodySlot, type GearItem } from '@hearthgate/shared/sim/catalogue';
import { RUNES } from '@hearthgate/shared/sim/runes';
import { levelUnlock, levelFor, levelProgress, maxLevel } from '@hearthgate/shared/sim/gear';
import { TALENT_IDS, maxRanks, talentLevel, talentName, talentText, type TalentId } from '@hearthgate/shared/sim/talents';
import { CRESCENDO_LEVEL, ELEMENT_COLOUR, ELEMENT_NAMES, TREE_LEVELS, elementFor, specInfo, specsFor, type Element, type SpecId } from '@hearthgate/shared/sim/specs';
import {
  CONSTELLATIONS,
  championMaxRanks,
  championName,
  championOpen,
  championPointsEarned,
  championText,
  championXpFor,
  slotCount,
  slottedName,
  slottedText,
  slottedUnlockAt,
  slottedUnlocked,
  type ChampionId,
  type SlottedId,
} from '@hearthgate/shared/sim/champion';
import type { ActionFrame } from '../input/actions';
import type { Profile, Wearer } from '../game/Profile';
import { HIRES, henchmanLoadout } from '@hearthgate/shared/sim/henchman';
import { HeldGhost, POCKET_HEAD } from './heldItem';
import { gearLine, nameOf } from './gearText';
import { gearMarks, rarityGem } from './gearCompare';
import { gearIconUrl } from './gearIcons';
import { crestHtml, crestLine } from './classCrest';
import { HeroPreview } from './HeroPreview';
import { xpToNext } from './xpText';
import { henchmanCap } from '@hearthgate/shared/game/villageSave';

/** The weapon kinds, by the style each fights with (one hero, any weapon: T5). */
const STYLE_NAMES: Record<Style, string> = { sword: 'Sword', bow: 'Bow', staff: 'Staff' };
type Tab = 'gear' | 'abilities' | 'talents' | 'champion';
const TABS: readonly Tab[] = ['gear', 'abilities', 'talents', 'champion'];
/** A row of the Abilities tab: an ability the hero knows (for slot 1 or 2), or an attunement to wear (none is plain bolts). */
type AbilityRow = { kind: 'slot'; id: string } | { kind: 'attune'; id: string | undefined };
/** Where each worn slot sits on the silhouette (column, row), as RuneScape lays out its body. */
const BODY_AT: Record<BodySlot, [number, number]> = {
  head: [1, 0],
  cape: [0, 1],
  neck: [1, 1],
  // RuneScape's ammo slot, right of the neck (C4).
  ammo: [2, 1],
  weapon: [0, 2],
  body: [1, 2],
  shield: [2, 2],
  legs: [1, 3],
  hands: [0, 4],
  feet: [1, 4],
  ring: [2, 4],
};
const matLine = (p: { kind: 'lumber' | 'stone'; n: number }) => `${p.n} ${p.kind} (a stack holds ${tuning.loop.bagStack})`;

/** The bag is four across, seven down, to the right of the body. */
const BAG_COLS = 4;
const BAG_LEFT = 4;

/** A place the cursor can be: a worn slot or a bag space. */
/** Two clicks on one space this close together are a double click: wear it, or take it off. */
const DOUBLE_CLICK_MS = 400;

type Cell = { area: 'worn'; slot: BodySlot; col: number; row: number } | { area: 'bag'; space: number; col: number; row: number };

/**
 * The worn slots and the bag's spaces, where the cursor steps between them. The safe pocket's spaces
 * are rows of their own above the rest (Michael, 3 Dec), so the rest start on a fresh row.
 */
function cells(pocket: number): Cell[] {
  const out: Cell[] = BODY_SLOTS.map((slot) => ({ area: 'worn' as const, slot, col: BODY_AT[slot][0], row: BODY_AT[slot][1] }));
  const pocketRows = Math.ceil(pocket / BAG_COLS);
  for (let i = 0; i < 28; i++) {
    const k = i < pocket ? i : i - pocket;
    const row = (i < pocket ? 0 : pocketRows) + Math.floor(k / BAG_COLS);
    out.push({ area: 'bag', space: i, col: BAG_LEFT + (k % BAG_COLS), row });
  }
  return out;
}

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * The bag and the body (T5b; decisions.md 27 Oct): what the hero wears on RuneScape's ten slots, the
 * 28-space bag, and what the chosen item does; the levels each weapon kind has earned; the talent
 * boards. Keyboard and pad first (rule 4): move (WASD, the arrows or the stick) to choose, F or A to
 * pick up and put down, J or RT to wear or take off, Q or X to drop, 1 to 3 (or LB and RB) for the tabs; the d-pad moves like the stick. Clicking works too. Open
 * between fights (Tab, or View on a pad), on a floor between rooms as well. Each weapon kind's level
 * shows on the Talents tab, and the bag and body tab shows the hero as dressed (Michael, 28 Oct).
 */
export class EquipScreen {
  private root = document.createElement('div');
  private body = document.createElement('div');
  private tab: Tab = 'gear';
  /** The talent board's cursor: a weapon kind's column and a talent in it. */
  private tCol = 0;
  private tRow = 0;
  /** The champion board's cursor: a constellation and a perk in it. */
  private cCol = 0;
  private cRow = 0;
  /** The Abilities tab's cursor: a row of `abilityRows`. */
  private aRow = 0;
  private grid = cells(0);
  private cursor = 0;
  /** Seconds until a held direction moves the cursor again. */
  private repeat = 0;
  private lastDir = '';
  /** Seconds left in which a second E or Y resets the board; moving or changing tab disarms it (Michael, 30 Oct). */
  private resetArmed = 0;
  /** The grid cell whose item is picked up (F or A) to be put down elsewhere (Michael, 30 Oct). */
  private holding: number | null = null;
  /**
   * Whose worn slots the bag and body tab shows (Michael, 4 Dec: "different subtabs in the bag/body tab
   * to flip between henchmen"): the player's own, or a henchman's by kit. The bag is always the player's.
   */
  private who: Wearer = 'me';
  /** The last click on a space, for a double click. */
  private lastClick = { cell: -1, at: 0 };
  /** Why the last put-down was refused, until the next press. */
  private note = '';
  private readonly preview = new HeroPreview();
  private readonly ghost: HeldGhost;
  visible = false;

  constructor(
    private profile: Profile,
    private onChange: () => void,
    /** Whether slotted perks may change here (the village or a rest room, T6c): the server keeps them elsewhere. */
    private canReslot: () => boolean = () => true,
    /** An item put down from the bag (D13): Game asks the server to lay it at the hero's feet. */
    private onDrop: (item: GearItem) => void = () => {},
    /** Whether champion points can be taken back here: at Keeper Wren's shrine (P5; Michael, 28 Oct). */
    private atShrine: () => boolean = () => true,
    /** A stack of lumber or stone put down from the bag: Game asks the server to lay it at the hero's feet. */
    private onDropMats: (kind: 'lumber' | 'stone', n: number) => void = () => {},
    /** The kits of the henchmen whose gear the player manages: those they lead here, and any the save dresses. */
    private henchmen: () => Style[] = () => [],
    /** A henchman's gear changed (Michael, 4 Dec): Game sends the whole set to the server. */
    private onHenchGear: (kit: Style) => void = () => {},
  ) {
    this.root.className = 'equip';
    const card = document.createElement('div');
    card.className = 'equip-card';
    const head = document.createElement('div');
    head.className = 'equip-head';
    head.innerHTML = '<h2>Your hero</h2>';
    card.append(head, this.body, this.strip.el);
    this.root.appendChild(card);
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.ghost = new HeldGhost(this.root);
    document.body.appendChild(this.root);
    this.setVisible(false);
  }

  /** Back on the prompt strip (a click or a tap): Game steps back as Esc would. */
  onBack: () => void = () => {};
  /** The prompt strip (menus 1): what the keys do where the cursor is, in place of the hints' sentences. */
  private readonly strip = new PromptStrip([]);

  /** The strip's prompts for the tab and the space chosen: the bag's moves only where they do something. */
  private prompts(): Prompt[] {
    const back: Prompt = { actions: ['menuBack'], word: this.holding === null ? 'Back' : 'Put back', run: () => this.onBack() };
    const choose: Prompt = { actions: ['menuUp', 'menuDown', 'menuLeft', 'menuRight'], word: 'Choose' };
    if (this.tab === 'abilities') {
      const row = this.abilityRows()[this.aRow];
      const list: Prompt[] = [{ actions: ['menuUp', 'menuDown'], word: 'Choose' }];
      if (row && this.canReslot()) {
        if (row.kind === 'slot') {
          list.push({ actions: ['interact'], word: 'Slot 1', run: () => this.useAbilityRow(row, 0) });
          list.push({ actions: ['attack'], word: 'Slot 2', run: () => this.useAbilityRow(row, 1) });
        } else list.push({ actions: ['interact'], word: 'Wear', run: () => this.useAbilityRow(row, 0) });
      }
      return [...list, back];
    }
    if (this.tab !== 'gear') return [choose, back];
    const c = this.grid[this.cursor];
    const item = c ? this.itemAt(c) : null;
    const list: Prompt[] = [choose];
    if (this.holding !== null) list.push({ actions: ['interact'], word: 'Put down', run: () => this.pickOrPut() });
    else if (c && item) {
      list.push({ actions: ['interact'], word: 'Lift', run: () => this.pickOrPut() });
      const wear = c.area === 'bag' ? (this.who === 'me' ? 'Wear' : `Put on ${this.whoName()}`) : 'Take off';
      if (!(c.area !== 'bag' && c.slot === 'weapon' && this.who === 'me')) list.push({ actions: ['attack'], word: wear, run: () => this.use(c) });
      if (c.area === 'bag') list.push({ actions: ['ability1'], word: 'Drop', run: () => this.drop(c) });
      if (socketsOf(item) > 0) list.push({ actions: ['ability2'], word: 'Runes', run: () => this.rune(c) });
    } else if (c?.area === 'bag' && this.profile.materialStacks().has(c.space)) list.push({ actions: ['ability1'], word: 'Drop', run: () => this.drop(c) });
    list.push(back);
    return list;
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.root.style.display = v ? 'flex' : 'none';
    this.holding = null;
    this.note = '';
    if (v) this.render();
  }

  /** Esc or B: a held item goes back where it was first; true when the screen should close. */
  back(): boolean {
    if (this.holding === null) return true;
    this.holding = null;
    this.note = '';
    this.render();
    return false;
  }

  toggle(): void {
    this.setVisible(!this.visible);
  }

  /** B (Michael, 15 Nov, A): open on the bag and body tab, or close the screen if it is already showing there. */
  toggleBag(): void {
    if (this.visible && this.tab === 'gear') return this.setVisible(false);
    if (!this.visible) this.setVisible(true);
    if (this.tab !== 'gear') this.setTab('gear');
  }

  /**
   * Keys and pad while the screen is up (Game hands it the frame's actions and keeps the hero
   * still): move to choose, interact to pick up and put down, attack to wear or take off, ability 1 to drop, the style keys for tabs.
   * On the talents: move to choose, interact adds a rank, ability 1 takes one off, ability 2 resets the board.
   */
  handle(actions: ActionFrame, dt: number): void {
    if (!this.visible) return;
    if (this.tab === 'gear') this.preview.frame(dt);
    // 1, 2 and 3 are also the abilities (C3): on this screen they only change tab.
    // On a pad LB and RB step through the tabs (Michael, 2 Nov); they are also ability 1 and 2, so they are read first.
    const stepTab = actions.pressed.has('tabPrev') ? -1 : actions.pressed.has('tabNext') ? 1 : 0;
    // The Abilities tab is 2 (the progression note: the hero screen is Gear and Abilities); the talent
    // board is 3 and the champion board is reached by [ and ] (LB and RB) until the removal item takes both.
    const tab: Tab | null = actions.pressed.has('tab1')
      ? 'gear'
      : actions.pressed.has('tab2')
        ? 'abilities'
        : actions.pressed.has('tab3')
          ? 'talents'
          : stepTab
            ? TABS[(TABS.indexOf(this.tab) + stepTab + TABS.length) % TABS.length]
            : null;
    if (tab) {
      this.setTab(tab);
      return;
    }
    if (this.tab === 'gear' && actions.pressed.has('wearerNext')) {
      const all = this.wearers();
      this.setWearer(all[(all.indexOf(this.who) + 1) % all.length]);
      return;
    }
    const held = actions.held;
    const padX = (held.has('menuRight') ? 1 : 0) - (held.has('menuLeft') ? 1 : 0);
    const padY = (held.has('menuUp') ? 1 : 0) - (held.has('menuDown') ? 1 : 0);
    const x = actions.move.x + padX + (Math.abs(actions.look.x) > 0.001 ? Math.sign(actions.look.x) : 0);
    const y = actions.move.y + padY + (Math.abs(actions.look.y) > 0.001 ? Math.sign(actions.look.y) : 0);
    // Q (or X on a pad) drops or takes off; E (or Y) resets. LB and RB changed tab above.
    const take = actions.pressed.has('ability1') || actions.pressed.has('menuTake');
    const reset = actions.pressed.has('ability2') || actions.pressed.has('menuReset');
    const dir = Math.abs(x) > 0.5 ? (x > 0 ? 'right' : 'left') : Math.abs(y) > 0.5 ? (y > 0 ? 'up' : 'down') : '';
    if (this.resetArmed > 0) {
      this.resetArmed -= dt;
      if (dir || this.resetArmed <= 0) {
        this.resetArmed = 0;
        this.render();
      }
    }
    if (dir && (dir !== this.lastDir || this.repeat <= 0)) {
      if (this.tab === 'gear') this.step(dir);
      else if (this.tab === 'abilities') this.stepAbility(dir);
      else if (this.tab === 'talents') this.stepTalent(dir);
      else this.stepChampion(dir);
      this.repeat = dir === this.lastDir ? 0.12 : 0.35;
    }
    this.repeat -= dt;
    this.lastDir = dir;
    if (this.tab === 'abilities') {
      // F or A puts the chosen ability on slot 1, J or RT on slot 2; on an attunement F or A wears it.
      const row = this.abilityRows()[this.aRow];
      if (!row) return;
      if (actions.pressed.has('interact')) this.useAbilityRow(row, 0);
      else if (actions.pressed.has('attack') && row.kind === 'slot') this.useAbilityRow(row, 1);
      return;
    }
    if (this.tab === 'talents') {
      const style = STYLES[this.tCol];
      // Below the board, the specialization (the builds pass): F or A steps to the next one, Q or X takes it off.
      if (this.tRow >= TALENT_IDS.length) {
        // Below it, the specialization's tree (Michael's A, 8 Nov): F or A steps through a row's two, Q or X clears it.
        const treeRow = this.tRow - TALENT_IDS.length - 1;
        if (treeRow >= 0) {
          if (actions.pressed.has('interact')) this.cycleNode(style, treeRow);
          else if (take) this.chooseNode(style, treeRow, null);
          else return;
        } else if (actions.pressed.has('interact')) this.cycleSpec(style);
        else if (take) this.chooseSpec(style, null);
        else return;
        this.onChange();
        this.render();
        return;
      }
      const id = TALENT_IDS[this.tRow];
      if (actions.pressed.has('interact')) this.profile.changeRank(style, id, 1);
      else if (take) this.profile.changeRank(style, id, -1);
      else if (reset) {
        // One stray press wiped a whole board (Michael, 30 Oct), so it takes two.
        if (!this.armReset()) return;
        this.profile.resetTalents(style);
      } else return;
      this.onChange();
      this.render();
      return;
    }
    if (this.tab === 'champion') {
      const con = CONSTELLATIONS[this.cCol];
      // Below the ranked perks, the constellation's slotted ones: F or A slots or unslots, Q or X unslots.
      if (this.cRow >= con.perks.length) {
        const sid = con.slotted[this.cRow - con.perks.length];
        const isIn = this.profile.champion.slots?.includes(sid) ?? false;
        if (actions.pressed.has('interact') || (take && isIn)) this.slot(sid);
        else return;
        this.render();
        return;
      }
      const id = con.perks[this.cRow];
      if (actions.pressed.has('interact')) this.profile.changeChampion(id, 1);
      else if (take) this.takeBack(() => this.profile.changeChampion(id, -1));
      else if (reset) {
        if (!this.armReset()) return;
        this.takeBack(() => this.profile.resetChampion());
      } else return;
      this.onChange();
      this.render();
      return;
    }
    if (actions.pressed.has('interact')) this.pickOrPut();
    else if (actions.pressed.has('attack')) {
      // X (or J): wear or take off at once, as F used to.
      this.holding = null;
      this.note = '';
      this.use(this.grid[this.cursor]);
    } else if (take) {
      this.holding = null;
      this.drop(this.grid[this.cursor]);
    } else if (reset) this.rune(this.grid[this.cursor]);
  }

  /** The first E or Y on a board arms the reset and says so; true when this press is the second, inside the window. */
  private armReset(): boolean {
    if (this.resetArmed > 0) {
      this.resetArmed = 0;
      return true;
    }
    this.resetArmed = tuning.input.resetConfirmSec;
    this.render();
    return false;
  }

  /** Champion points come back only at the shrine, for coin; elsewhere the board says where. */
  private takeBack(fn: () => boolean): void {
    if (this.atShrine()) fn();
  }

  private stepChampion(dir: string): void {
    const n = CONSTELLATIONS.length;
    if (dir === 'left' || dir === 'right') this.cCol = (this.cCol + (dir === 'right' ? 1 : n - 1)) % n;
    else this.cRow += dir === 'down' ? 1 : -1;
    const con = CONSTELLATIONS[this.cCol];
    this.cRow = Math.max(0, Math.min(con.perks.length + con.slotted.length - 1, this.cRow));
    this.render();
    this.body.querySelector('.talent.chosen')?.scrollIntoView({ block: 'nearest' });
  }

  private slot(id: SlottedId): void {
    if (!this.canReslot()) return;
    this.profile.toggleSlot(id);
    this.onChange();
  }

  private stepTalent(dir: string): void {
    if (dir === 'left' || dir === 'right') this.tCol = (this.tCol + (dir === 'right' ? 1 : STYLES.length - 1)) % STYLES.length;
    this.tRow = Math.max(0, Math.min(TALENT_IDS.length + this.treeRows(STYLES[this.tCol]), this.tRow + (dir === 'down' ? 1 : dir === 'up' ? -1 : 0)));
    this.render();
    this.body.querySelector('.talent.chosen, .spec-row.chosen, .tree-row.chosen')?.scrollIntoView({ block: 'nearest' });
  }

  private setTab(tab: Tab): void {
    this.tab = tab;
    this.resetArmed = 0;
    this.holding = null;
    this.note = '';
    this.render();
  }

  /** You, then each henchman whose gear you manage. */
  private wearers(): Wearer[] {
    return ['me', ...this.henchmen()];
  }

  private setWearer(who: Wearer): void {
    this.who = this.wearers().includes(who) ? who : 'me';
    this.holding = null;
    this.note = '';
    this.render();
  }

  /** What the wearer is called on the screen. */
  private whoName(who: Wearer = this.who): string {
    return who === 'me' ? 'You' : HIRES[who].name;
  }

  /** The worn slots changed: the player's own loadout, or the henchman's set, goes to the server. */
  private changed(): void {
    if (this.who === 'me') this.onChange();
    else this.onHenchGear(this.who);
  }

  /** Move the cursor to the nearest cell that way. */
  private step(dir: string): void {
    const at = this.grid[this.cursor];
    const [dx, dy] = dir === 'left' ? [-1, 0] : dir === 'right' ? [1, 0] : dir === 'up' ? [0, -1] : [0, 1];
    let best = -1;
    let bestScore = Infinity;
    this.grid.forEach((c, i) => {
      const ox = c.col - at.col;
      const oy = c.row - at.row;
      const along = ox * dx + oy * dy;
      if (along <= 0) return;
      // Staying in line weighs three steps a row, so right from the head reaches the bag, not the ammo slot below it (C4).
      const score = along + Math.abs(dx ? oy : ox) * 3;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0) {
      this.cursor = best;
      this.ghost.followCursor();
      this.render();
    }
  }

  /** F or A: pick up what is here, or put the held item down here: a bag space (swapping) or the worn slot it fits. */
  private pickOrPut(): void {
    const at = this.grid[this.cursor];
    if (this.holding === null) {
      if (this.itemAt(at)) this.holding = this.cursor;
      this.note = '';
      this.render();
      return;
    }
    const from = this.grid[this.holding];
    const item = this.itemAt(from);
    let done = this.holding === this.cursor || !item;
    if (!done && item) {
      if (from.area === 'bag' && at.area === 'bag') {
        this.profile.swap({ area: 'bag', i: from.space }, { area: 'bag', i: at.space });
        done = true;
      } else if (from.area === 'bag' && at.area === 'worn') {
        if (entryOf(item).slot !== at.slot) this.note = `That goes on the ${BODY_SLOT_NAMES[entryOf(item).slot].toLowerCase()}, not the ${BODY_SLOT_NAMES[at.slot].toLowerCase()}.`;
        else if (!this.profile.mayWear(this.who, item)) this.note = this.classNote(item);
        else done = this.profile.wear(from.space, this.who);
      } else if (from.area === 'worn' && at.area === 'bag') {
        done = this.profile.takeOffTo(from.slot, at.space, this.who);
        const there = this.itemAt(at);
        if (!done)
          this.note =
            from.slot === 'weapon' && !there
              ? 'A hero always has a weapon in hand: swap it for another.'
              : there && entryOf(there).slot === from.slot
                ? this.classNote(there)
                : `Only another ${BODY_SLOT_NAMES[from.slot].toLowerCase()} piece can swap with it.`;
      } else this.note = 'Each piece has its own slot.';
    }
    if (done) {
      if (this.holding !== this.cursor && item) this.changed();
      this.holding = null;
      this.note = '';
    }
    this.render();
  }

  private use(c: Cell): void {
    const item = this.itemAt(c);
    if (c.area === 'bag' && item && !this.profile.mayWear(this.who, item)) this.note = this.classNote(item);
    else if (c.area === 'bag') this.profile.wear(c.space, this.who);
    else this.profile.takeOff(c.slot, this.who);
    this.changed();
    this.render();
  }

  /** Strict classes (Michael, 4 Dec): the hero wears only its class's pieces, each henchman only its own kit's weapons. */
  private classNote(item: GearItem): string {
    if (this.who === 'me') return crestLine(item, this.profile.data.heroClass);
    return `${HIRES[this.who].name} fights only with a ${STYLE_NAMES[this.who].toLowerCase()}: a ${HIRES[this.who].title.toLowerCase()}'s own weapons.`;
  }

  /** E or Y (or the Runes button): set a rune from the pouch in the chosen weapon, or take its runes out. */
  private rune(c: Cell): void {
    const item = this.itemAt(c);
    if (!item) return;
    this.holding = null;
    this.note = this.profile.turnRune(item);
    if (c.area === 'worn') this.changed();
    this.render();
  }

  private drop(c: Cell): void {
    if (c.area !== 'bag') return;
    const item = this.profile.data.bag[c.space];
    if (!item) {
      // A stack of lumber or stone, put down to make room for a find (Michael's A on materials in the bag).
      const pile = this.profile.materialStacks().get(c.space);
      if (!pile) return;
      this.profile.dropMaterial(pile.kind, pile.n);
      this.onDropMats(pile.kind, pile.n);
      this.render();
      return;
    }
    this.onDrop(item);
    this.profile.drop(c.space);
    this.render();
  }

  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
    if (!el) return;
    const { action, cell, style, talent } = el.dataset;
    // A click lifts what is in a space and a click on another puts it down, swapping, as F or A do
    // (Michael, 3 Dec); a second click on the same space within a double click's time wears it or
    // takes it off. Timed here: every click redraws the grid, so the browser's own dblclick goes to a
    // button that is no longer there.
    if (action === 'cell' && cell !== undefined) {
      const i = Number(cell);
      const double = i === this.lastClick.cell && e.timeStamp - this.lastClick.at < DOUBLE_CLICK_MS;
      this.lastClick = double ? { cell: -1, at: 0 } : { cell: i, at: e.timeStamp };
      this.cursor = i;
      if (double && this.itemAt(this.grid[i])) {
        this.holding = null;
        this.use(this.grid[i]);
      } else this.pickOrPut();
      return;
    }
    if (action === 'drop') this.drop(this.grid[this.cursor]);
    if (action === 'rune') this.rune(this.grid[this.cursor]);
    if (action === 'tab') this.tab = TABS.includes(el.dataset.tab as Tab) ? (el.dataset.tab as Tab) : 'gear';
    if (action === 'abilitySlot' && el.dataset.row !== undefined) {
      const row = this.abilityRows()[Number(el.dataset.row)];
      this.aRow = Number(el.dataset.row);
      if (row) this.useAbilityRow(row, el.dataset.slot === '1' ? 1 : 0);
      return;
    }
    if (action === 'wearer') return this.setWearer((el.dataset.who ?? 'me') as Wearer);
    if (action === 'cpUp' && talent) this.profile.changeChampion(talent as ChampionId, 1);
    if (action === 'cpDown' && talent) this.takeBack(() => this.profile.changeChampion(talent as ChampionId, -1));
    if (action === 'cpReset') this.takeBack(() => this.profile.resetChampion());
    if (action === 'cpSlot' && talent) this.slot(talent as SlottedId);
    if (action === 'rankUp' && style && talent) this.profile.changeRank(style as Style, talent as TalentId, 1);
    if (action === 'rankDown' && style && talent) this.profile.changeRank(style as Style, talent as TalentId, -1);
    if (action === 'respec' && style) this.profile.resetTalents(style as Style);
    if (action === 'spec' && style) this.chooseSpec(style as Style, talent && talent !== 'none' ? (talent as SpecId) : null);
    if (action === 'element' && style && talent) this.chooseElement(style as Style, talent as Element);
    if (action === 'node' && style && talent) {
      const [row, node] = talent.split(':');
      this.chooseNode(style as Style, Number(row), node === 'none' ? null : node);
    }
    this.onChange();
    this.render();
  }

  private itemAt(c: Cell): GearItem | null {
    return c.area === 'bag' ? this.profile.data.bag[c.space] : (this.wornNow()[c.slot] ?? null);
  }

  /** The worn slots on show: the wearer's, read without leaving an empty set in the save. */
  private wornNow() {
    return this.who === 'me' ? this.profile.data.worn : (this.profile.village.gear?.[this.who] ?? {});
  }

  private render(): void {
    this.grid = cells(this.profile.pocketSize());
    // A henchman dismissed or left behind takes its subtab with it.
    if (!this.wearers().includes(this.who)) this.who = 'me';
    const d = this.profile.data;
    const levels = STYLES.map((s) => {
      const xp = Math.floor(d.xp[s]);
      const level = levelFor(xp);
      const next = level < maxLevel() ? `Next: ${levelUnlock(level + 1) ?? 'talent point'}` : 'Max level';
      const points = this.profile.pointsLeft(s);
      return `<div class="equip-hero ${this.profile.style === s ? 'in-hand' : ''}">
        <div class="hero-name">${STYLE_NAMES[s]} <span>Lv ${level}</span></div>
        <div class="hero-xp"><div style="width:${Math.round(levelProgress(xp) * 100)}%"></div></div>
        <div class="hero-next">${xpToNext(xp)}</div>
        <div class="hero-next">${next}</div>
        ${points > 0 ? `<div class="hero-points">${points} talent point${points > 1 ? 's' : ''} to spend</div>` : ''}
      </div>`;
    }).join('');
    // The hired henchmen's progress as the village last banked it (P12), under the Tavern's cap.
    const cap = henchmanCap(this.profile.village.tiers.tavern);
    const hench = (this.profile.village.hired ?? []).map((kit) => {
      const xp = Math.floor(this.profile.village.hench?.[kit] ?? 0);
      return `<div class="equip-hero">
        <div class="hero-name">${HIRES[kit].name} <span>Lv ${Math.min(levelFor(xp), cap)}</span></div>
        <div class="hero-xp"><div style="width:${Math.round((levelFor(xp) >= cap ? 1 : levelProgress(xp)) * 100)}%"></div></div>
        <div class="hero-next">${HIRES[kit].title} · ${xpToNext(xp, cap)}</div>
      </div>`;
    }).join('');
    const unspent = STYLES.reduce((n, s) => n + this.profile.pointsLeft(s), 0);
    const tabs = `<div class="equip-tabs">
        <button data-action="tab" data-tab="gear" class="${this.tab === 'gear' ? 'on' : ''}">1 · Bag and body</button>
        <button data-action="tab" data-tab="abilities" class="${this.tab === 'abilities' ? 'on' : ''}">2 · Abilities</button>
        <button data-action="tab" data-tab="talents" class="${this.tab === 'talents' ? 'on' : ''}">3 · Talents${unspent > 0 ? ` <b>${unspent}</b>` : ''}</button>
        <button data-action="tab" data-tab="champion" class="${this.tab === 'champion' ? 'on' : ''}">] · Champion${this.profile.championLeft() > 0 ? ` <b>${this.profile.championLeft()}</b>` : ''}</button>
      </div>`;
    this.body.innerHTML = `
      ${tabs}
      ${this.tab === 'talents' ? `<div class="equip-heroes">${levels}</div>${hench ? `<div class="equip-heroes">${hench}</div>` : ''}` : ''}
      ${this.tab === 'gear' ? this.gearHtml() : this.tab === 'abilities' ? this.abilitiesHtml() : this.tab === 'talents' ? this.talentsHtml() : this.championHtml()}
      <div class="equip-foot">${STYLE_NAMES[this.profile.style]} Lv ${levelFor(d.xp[this.profile.style])} · ${xpToNext(d.xp[this.profile.style])} · ${d.coin.toLocaleString()} coin · Runs ${d.runs} · Wins ${d.wins}</div>`;
    // The figure's canvas outlives each redraw: put it back in its place and dress it again.
    const slot = this.body.querySelector('.hero-preview-slot');
    if (slot) {
      slot.appendChild(this.preview.canvas);
      if (this.who === 'me') this.preview.show(this.profile.loadout(), this.profile.style);
      else this.preview.show(henchmanLoadout(HIRES[this.who].name, { sword: 0, bow: 0, staff: 0 }, this.wornNow()), this.who);
    }
    this.strip.set(this.prompts());
    this.ghost.update();
  }

  private cellHtml(c: Cell, i: number): string {
    const item = this.itemAt(c);
    // The bag's first spaces are its safe pocket (D5): marked, and named while empty.
    const pocket = c.area === 'bag' && c.space < this.profile.pocketSize() ? ' pocket' : '';
    // A find carried on this run (D3): marked until the gold ring home banks it.
    const carried = this.profile.isCarried(item) ? ' carried' : '';
    const label = c.area === 'worn' ? BODY_SLOT_NAMES[c.slot] : '';
    // Worn slots stand where a body would wear them; bag spaces flow in their own grids.
    const at = c.area === 'worn' ? `grid-column:${c.col + 1};grid-row:${c.row + 1}` : '';
    const chosen = (i === this.cursor ? ' chosen' : '') + (i === this.holding ? ' held' : '');
    // Lumber and stone fill the bag's last empty spaces, a stack a space (Michael, 31 Oct, A).
    const pile = !item && c.area === 'bag' ? this.profile.materialStacks().get(c.space) : undefined;
    if (pile) return `<button class="gear-cell bag mats ${pile.kind} carried${chosen}" style="${at}" data-action="cell" data-cell="${i}" title="${pile.n} ${pile.kind}"><span class="gear-short">${pile.kind === 'lumber' ? 'Lumber' : 'Stone'}</span><span class="gear-carried">${pile.n}</span></button>`;
    if (!item) return `<button class="gear-cell empty ${c.area}${pocket}${chosen}" style="${at}" data-action="cell" data-cell="${i}"><span class="gear-slot">${label}</span></button>`;
    const e = entryOf(item);
    const icon = gearIconUrl(e);
    const picture = icon
      ? `<img class="pixel-art gear-icon" src="${icon}" alt="">`
      : `<span class="gear-swatch" style="background:linear-gradient(135deg, ${hex(e.material.colors.base)} 55%, ${hex(e.material.colors.trim)})"></span>`;
    // Another class's piece in your own bag carries its crest, crossed (the classes item).
    const crest = c.area !== 'worn' && this.who === 'me' ? crestHtml(item, this.profile.data.heroClass) : '';
    return `<button class="gear-cell ${c.area} ${item.rarity}${pocket}${carried}${chosen}${crest ? ' cannot' : ''}" style="${at}" data-action="cell" data-cell="${i}" title="${nameOf(item)}">
        ${picture}<span class="gear-short">${e.shape.name}</span>${carried ? '<span class="gear-carried">carried</span>' : ''}${c.area === 'worn' ? rarityGem(item) : gearMarks(item, this.profile.wornOf(this.who))}${crest}
      </button>`;
  }

  private gearHtml(): string {
    const pocketSize = this.profile.pocketSize();
    const html = (keep: (c: Cell) => boolean) => this.grid.map((c, i) => (keep(c) ? this.cellHtml(c, i) : '')).join('');
    const body = html((c) => c.area === 'worn');
    // Subtabs above the worn slots (Michael, 4 Dec): you and each henchman, by C or LT, or a tap.
    const all = this.wearers();
    const wearerTabs =
      all.length > 1
        ? `<div class="wearer-tabs">${all
            .map((w) => `<button data-action="wearer" data-who="${w}" class="${w === this.who ? 'on' : ''}">${this.whoName(w)}${w === 'me' ? '' : `<small>${STYLE_NAMES[w]}</small>`}</button>`)
            .join('')}</div><div class="muted wearer-hint">C or LT: whose gear</div>`
        : '';
    const pocketCells = html((c) => c.area === 'bag' && c.space < pocketSize);
    const rest = html((c) => c.area === 'bag' && c.space >= pocketSize);
    const grid = `<div class="gear-side">${wearerTabs}<div class="gear-body">${body}</div></div>
          <div class="gear-bag">
            ${pocketCells ? `<div class="pocket-box">${POCKET_HEAD}<div class="gear-bag-grid">${pocketCells}</div></div>` : ''}
            <div class="gear-bag-grid">${rest}</div>
          </div>`;
    const c = this.grid[this.cursor];
    const item = this.itemAt(c);
    const detail = item
      ? `<div class="item-name ${item.rarity}">${nameOf(item)}</div>
         <div class="item-stat">${gearLine(item)}</div>
         ${this.who === 'me' && c.area !== 'worn' && crestLine(item, this.profile.data.heroClass) ? `<div class="gear-warn">${crestLine(item, this.profile.data.heroClass)}</div>` : ''}
         ${this.profile.isCarried(item) ? '<div class="gear-warn">Carried: found on this run and lost if the party wipes, even worn, until the gold ring home banks it.</div>' : ''}
         ${c.area !== 'bag' && c.slot === 'weapon' && this.who === 'me' ? '<div class="gear-hint">Your weapon for this outing: pick another from the bag, outside a fight</div>' : ''}`
      : c.area === 'bag' && this.profile.materialStacks().has(c.space)
        ? `<div class="item-name">${matLine(this.profile.materialStacks().get(c.space)!)}</div><div class="gear-warn">Carried for the village: it goes to the village when the gold ring home banks the run, and is lost if the party wipes.</div>`
        : `<div class="muted">${c.area === 'bag' ? 'An empty space' : this.who === 'me' ? `Nothing on your ${BODY_SLOT_NAMES[c.slot].toLowerCase()}` : c.slot === 'weapon' ? `${this.whoName()} fights with the Tavern's plain ${STYLE_NAMES[this.who].toLowerCase()}: give them one of yours` : `Nothing on ${this.whoName()}'s ${BODY_SLOT_NAMES[c.slot].toLowerCase()}`}</div>`;
    const free = this.profile.data.bag.filter((i) => !i).length - this.profile.materialStacks().size;
    const heldItem = this.holding === null ? null : this.itemAt(this.grid[this.holding]);
    const holding = heldItem
      ? `<div class="gear-held">Holding <b class="${heldItem.rarity}">${nameOf(heldItem)}</b></div>`
      : '';
    const note = this.note ? `<div class="gear-warn">${this.note}</div>` : '';
    // The rune pouch (the builds pass): runes taken out of weapons, waiting for a socket.
    const runes = this.profile.runePouch();
    const pouch = runes.length ? `<div class="muted gear-runes">Runes: ${runes.map(([k, n]) => `${RUNES[k].name}${n > 1 ? ` x${n}` : ''}`).join(', ')}</div>` : '';
    return `<div class="gear-layout">
        <div class="gear-grid">${grid}</div>
        <div class="gear-detail">
          <div class="hero-preview-slot"></div>
          <h3>${c.area === 'bag' ? 'Bag' : this.who === 'me' ? BODY_SLOT_NAMES[c.slot] : `${this.whoName()}: ${BODY_SLOT_NAMES[c.slot]}`}</h3>
          ${holding}${note}
          ${detail}
          <div class="muted gear-free">${free} of 28 spaces free</div>
          ${pouch}
          ${c.area === 'bag' && (item || this.profile.materialStacks().has(c.space)) ? '<button data-action="drop">Drop</button>' : ''}
          ${item && socketsOf(item) > 0 ? '<button data-action="rune">Runes</button>' : ''}
        </div>
      </div>`;
  }

  /** One board per weapon kind: a level after the first is a point; respec is free between runs. */
  private talentsHtml(): string {
    const cols = STYLES.map((s, col) => {
      const ranks = this.profile.data.talents[s];
      const left = this.profile.pointsLeft(s);
      const level = levelFor(this.profile.data.xp[s]);
      const rows = TALENT_IDS.map((id, row) => {
        const rank = ranks[id] ?? 0;
        const max = maxRanks(id);
        const pips = Array.from({ length: max }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('');
        const ability = id === 'q' || id === 'e';
        const opens = talentLevel(id);
        const locked = level < opens;
        const kind = `${ability ? 'ability' : ''}${opens > 1 ? ' milestone' : ''}${locked ? ' locked' : ''}${this.tab === 'talents' && col === this.tCol && row === this.tRow ? ' chosen' : ''}`;
        return `<div class="talent ${kind}">
          <div class="talent-name">${talentName(s, id)}${opens > 1 ? ` <span class="talent-level">Lv ${opens}</span>` : ''}</div>
          <div class="talent-text">${locked ? `Opens at level ${opens}: ` : ''}${talentText(s, id)} per rank</div>
          <div class="talent-pips">${pips}</div>
          <div class="talent-btns">
            <button data-action="rankDown" data-style="${s}" data-talent="${id}" ${rank <= 0 ? 'disabled' : ''}>−</button>
            <button data-action="rankUp" data-style="${s}" data-talent="${id}" ${rank >= max || left <= 0 || locked ? 'disabled' : ''}>+</button>
          </div>
        </div>`;
      }).join('');
      return `<div class="talent-col">
        <div class="talent-head">${STYLE_NAMES[s]} <span class="${left > 0 ? 'has' : ''}">${left} point${left === 1 ? '' : 's'}</span></div>
        ${rows}
        ${this.specHtml(s, col, level)}
        <button class="talent-respec" data-action="respec" data-style="${s}">Reset</button>
      </div>`;
    }).join('');
    return `<div class="talent-cols">${cols}</div>${this.masteryHtml()}
      <div class="muted talent-note">Every level after the first gives that weapon kind a point; a new row opens every ten levels. Resetting is free between fights. Move to choose · F or A: add · Q or X: take off · E or Y twice: reset</div>${this.armedNote()}`;
  }

  /** Combo mastery: each combo's rank and how far to the next, from the save (the server's count). */
  private masteryHtml(): string {
    if (!tuning.mastery.enabled) return '';
    const counts = this.profile.data.mastery ?? {};
    const steps = masteryThresholds();
    const items = COMBOS.map((c) => {
      const n = counts[c] ?? 0;
      const rank = masteryRank(n);
      const next = steps[rank];
      return `<span class="mastery-item${rank > 0 ? ' has' : ''}"><b>${COMBO_NAMES[c]} ${rank > 0 ? MASTERY_ROMAN[rank - 1] : '–'}</b>${rank > 0 ? ` +${Math.round(masteryBonus(n) * 100)}%` : ''} ${next === undefined ? n : `${n}/${next}`}</span>`;
    }).join('');
    return `<div class="mastery-row"><span class="talent-sub">Combo mastery</span>${items}</div>`;
  }

  /** A weapon kind's specialization (the builds pass): one of three from level 10, changed where slotted perks change. */
  private specHtml(s: Style, col: number, level: number): string {
    const specs = specsFor(s);
    const chosen = this.tab === 'talents' && col === this.tCol && this.tRow >= TALENT_IDS.length ? ' chosen' : '';
    if (specs.length === 0) return `<div class="spec-row locked${chosen}"><div class="talent-sub">Specialization</div><div class="talent-text">Coming in the builds pass</div></div>`;
    if (level < tuning.specs.level) {
      return `<div class="spec-row locked${chosen}"><div class="talent-sub">Specialization</div><div class="talent-text">Opens at level ${tuning.specs.level}: ${specs.map((x) => x.name).join(', ')}</div></div>`;
    }
    const mine = this.profile.specs()[s];
    const open = this.canReslot();
    const info = specs.find((x) => x.id === mine);
    const buttons = specs
      .map((x) => `<button class="spec-pick${x.id === mine ? ' on' : ''}" data-action="spec" data-style="${s}" data-talent="${x.id === mine ? 'none' : x.id}" ${!x.built || !open ? 'disabled' : ''}>${x.name}${x.built ? '' : ' <em>soon</em>'}</button>`)
      .join('');
    // A specialization that offers more than one element (the Spellblade's four) shows them under it.
    const el = info ? elementFor({ spec: this.profile.specs(), elements: this.profile.elements() }, s) : undefined;
    const elements =
      info && info.elements.length > 1
        ? `<div class="spec-picks">${info.elements
            .map((x) => `<button class="spec-pick element${x === el ? ' on' : ''}" style="--el:#${ELEMENT_COLOUR[x].toString(16).padStart(6, '0')}" data-action="element" data-style="${s}" data-talent="${x}" ${!open ? 'disabled' : ''}>${ELEMENT_NAMES[x]}</button>`)
            .join('')}</div>`
        : '';
    const what = info ? `${elements}<div class="talent-text"><b>${info.sig[0]}</b>: ${info.sig[1]}<br><b>${info.q[0]}</b>: ${info.q[1]}<br><b>${info.e[0]}</b>: ${info.e[1]}</div>` : `<div class="talent-text">Choose one: it reshapes this kind's two abilities.</div>`;
    return `<div class="spec-row${chosen}"><div class="talent-sub">Specialization${open ? '' : ' · changes in the village or a rest room'}</div><div class="spec-picks">${buttons}</div>${what}</div>${this.treeHtml(s, col, level)}`;
  }

  /** How many tree rows the cursor can reach under a weapon kind's specialization: its tree's, once one is chosen. */
  private treeRows(s: Style): number {
    const id = this.profile.specs()[s];
    return id ? (specInfo(id).tree?.length ?? 0) : 0;
  }

  /** The specialization's tree (Michael's A, 8 Nov): two choices a row at 20, 30 and 40, then the Crescendo at 50. */
  private treeHtml(s: Style, col: number, level: number): string {
    const id = this.profile.specs()[s];
    const info = id ? specInfo(id) : undefined;
    if (!info?.tree) return '';
    const picked = this.profile.tree()[s] ?? [];
    const open = this.canReslot();
    const rows = info.tree
      .map((pair, r) => {
        const opens = TREE_LEVELS[r];
        const locked = level < opens;
        const chosen = this.tab === 'talents' && col === this.tCol && this.tRow === TALENT_IDS.length + 1 + r ? ' chosen' : '';
        const buttons = pair
          .map((n) => {
            const on = picked.includes(n.id);
            return `<button class="spec-pick node${on ? ' on' : ''}" data-action="node" data-style="${s}" data-talent="${r}:${on ? 'none' : n.id}" ${locked || !open ? 'disabled' : ''}>${n.name}</button>`;
          })
          .join('');
        const text = pair.map((n) => `<b>${n.name}</b>: ${n.text}`).join('<br>');
        return `<div class="spec-row tree-row${locked ? ' locked' : ''}${chosen}"><div class="talent-sub">Lv ${opens}${locked ? ` · opens at level ${opens}` : ' · choose one'}</div><div class="spec-picks">${buttons}</div><div class="talent-text">${text}</div></div>`;
      })
      .join('');
    const cap = info.crescendo
      ? `<div class="spec-row tree-row${level < CRESCENDO_LEVEL ? ' locked' : ''}"><div class="talent-sub">Lv ${CRESCENDO_LEVEL} · Crescendo${level < CRESCENDO_LEVEL ? `, at level ${CRESCENDO_LEVEL}` : ''}</div><div class="talent-text"><b>${info.crescendo[0]}</b>: ${info.crescendo[1]}</div></div>`
      : '';
    return rows + cap;
  }

  private chooseNode(style: Style, row: number, node: string | null): void {
    if (!this.canReslot()) return;
    this.profile.setTreeNode(style, row, node);
  }

  /** F on a tree row: none, then the row's first, then its second, then none again. */
  private cycleNode(style: Style, row: number): void {
    const id = this.profile.specs()[style];
    const pair = id ? specInfo(id).tree?.[row] : undefined;
    if (!pair) return;
    const picked = this.profile.tree()[style] ?? [];
    const at = pair.findIndex((n) => picked.includes(n.id));
    this.chooseNode(style, row, at + 1 < pair.length ? pair[at + 1].id : null);
  }

  private chooseSpec(style: Style, id: SpecId | null): void {
    if (!this.canReslot()) return;
    this.profile.setSpecElement(style, id, null);
  }

  private chooseElement(style: Style, element: Element): void {
    const id = this.profile.specs()[style];
    if (!this.canReslot() || !id) return;
    this.profile.setSpecElement(style, id, element);
  }

  /**
   * F on the specialization row: none, then each built one in turn, and each of a specialization's
   * elements in turn where it offers more than one, so the keyboard and pad reach every choice.
   */
  private cycleSpec(style: Style): void {
    if (!this.canReslot()) return;
    const steps = specsFor(style)
      .filter((x) => x.built)
      .flatMap((x) => x.elements.map((el) => ({ id: x.id, el })));
    const mine = this.profile.specs()[style];
    const el = elementFor({ spec: this.profile.specs(), elements: this.profile.elements() }, style);
    const at = mine ? steps.findIndex((x) => x.id === mine && x.el === el) : -1;
    const next = steps[at + 1];
    this.profile.setSpecElement(style, next?.id ?? null, next?.el ?? null);
  }

  /** The three constellations (T6b): points from XP past the top level, free to move between runs until coin. */
  /** The Abilities tab's rows: what may go on slot 1 or 2, then (a Sorceress) plain bolts and each attunement learned. */
  private abilityRows(): AbilityRow[] {
    const cls = this.profile.data.heroClass;
    if (!cls) return [];
    const rows: AbilityRow[] = slottable(cls, this.profile.cards).map((id) => ({ kind: 'slot' as const, id }));
    const tunes = this.profile.cards.filter((id) => cardById(id)?.kind === 'attunement');
    if (tunes.length > 0) rows.push({ kind: 'attune', id: undefined }, ...tunes.map((id) => ({ kind: 'attune' as const, id })));
    return rows;
  }

  private stepAbility(dir: string): void {
    if (dir !== 'up' && dir !== 'down') return;
    const n = this.abilityRows().length;
    this.aRow = Math.max(0, Math.min(n - 1, this.aRow + (dir === 'down' ? 1 : -1)));
    this.render();
    this.body.querySelector('.ability-row.chosen')?.scrollIntoView({ block: 'nearest' });
  }

  /** Put the row's ability on a slot, or wear its attunement; only where slotted perks change (`slotsOpen`). */
  private useAbilityRow(row: AbilityRow, slot: 0 | 1): void {
    if (!this.canReslot()) {
      this.note = 'Change these in the village or at a rest room.';
      this.render();
      return;
    }
    const done = row.kind === 'slot' ? this.profile.slotAbility(slot, row.id) : this.profile.attune(row.id);
    this.note = '';
    if (done) this.onChange();
    this.render();
  }

  /**
   * The Abilities tab (`docs/progression.md`, "The screens"): slots 1 and 2 at the top with the
   * off-hand's on 3, then every ability the hero knows, each with a button for either slot (48 px),
   * then the Sorceress's attunements. Passives and moves learned are listed below as always on.
   */
  private abilitiesHtml(): string {
    const cls = this.profile.data.heroClass;
    const slots = this.profile.slots;
    if (!cls || !slots) return '<div class="abilities-note">Choose a class first: Play opens the class screen.</div>';
    const title = (id: string) => cardById(id)?.name ?? ABILITY_NAMES[id as AbilityKind] ?? id;
    const icon = (id: string) => {
      const kind = slotKind(id);
      return kind && ICONS[kind] ? `<img class="pixel-art ability-icon" src="${iconUrl(ICONS[kind])}" alt="">` : '';
    };
    const offhand = this.profile.loadout().mods.offhand;
    const off = offhand ? OFFHAND_ABILITY[offhand] : null;
    const top = `<div class="ability-slots">
        ${slots.map((id, i) => `<div class="ability-slot"><span class="ability-key">${i + 1}</span>${icon(id)}<b>${title(id)}</b></div>`).join('')}
        <div class="ability-slot off${off ? '' : ' empty'}"><span class="ability-key">3</span>${off ? `${icon(off)}<b>${ABILITY_NAMES[off]}</b>` : '<em>Off-hand</em>'}</div>
      </div>`;
    const reslot = this.canReslot();
    const worn = this.profile.attunement;
    const rows = this.abilityRows()
      .map((row, i) => {
        const chosen = i === this.aRow ? ' chosen' : '';
        if (row.kind === 'attune') {
          const on = row.id === worn;
          const card = row.id ? cardById(row.id) : undefined;
          return `${row.id === undefined ? '<div class="talent-sub">Your bolts</div>' : ''}<div class="ability-row attune${on ? ' in' : ''}${chosen}">
            <div class="ability-name"><span class="ability-mark">${KIND_MARK.attunement}</span>${card?.name ?? 'Plain bolts'}${on ? ' <span class="ability-on">worn</span>' : ''}</div>
            <div class="ability-text">${card?.text ?? 'Your bolts as they are.'}</div>
            <div class="ability-btns"><button data-action="abilitySlot" data-row="${i}" data-slot="0" ${reslot && !on ? '' : 'disabled'}>Wear</button></div>
          </div>`;
        }
        const card = cardById(row.id);
        const at = slots.indexOf(row.id);
        return `<div class="ability-row${at >= 0 ? ' in' : ''}${chosen}">
            <div class="ability-name">${icon(row.id)}${row.id && card ? `<span class="ability-mark">${KIND_MARK.ability}</span>` : ''}${title(row.id)}${at >= 0 ? ` <span class="ability-on">on ${at + 1}</span>` : ''}</div>
            <div class="ability-text">${card ? card.text : `Your class's own.`}</div>
            <div class="ability-btns">
              <button data-action="abilitySlot" data-row="${i}" data-slot="0" ${reslot && at !== 0 ? '' : 'disabled'}>1</button>
              <button data-action="abilitySlot" data-row="${i}" data-slot="1" ${reslot && at !== 1 ? '' : 'disabled'}>2</button>
            </div>
          </div>`;
      })
      .join('');
    const always = this.profile.cards
      .map((id) => cardById(id))
      .filter((c) => c && (c.kind === 'passive' || c.kind === 'move' || c.kind === 'upgrade'))
      .map((c) => `<div class="ability-row always"><div class="ability-name"><span class="ability-mark">${KIND_MARK[c!.kind]}</span>${c!.name} <span class="ability-on">${KIND_WORD[c!.kind]}</span></div><div class="ability-text">${c!.text}</div></div>`)
      .join('');
    const where = reslot ? '' : '<div class="abilities-note">Change these in the village or at a rest room.</div>';
    return `<div class="abilities">${top}${where}${this.note ? `<div class="abilities-note">${this.note}</div>` : ''}
      <div class="talent-sub">Abilities you know</div>${rows}
      ${always ? `<div class="talent-sub">Always on</div>${always}` : ''}</div>`;
  }

  private championHtml(): string {
    const c = this.profile.champion;
    const earned = championPointsEarned(c.xp);
    const left = this.profile.championLeft();
    const open = championOpen(this.profile.data.xp);
    const toNext = Math.max(0, Math.ceil(championXpFor(earned + 1) - c.xp));
    const status = open
      ? `${left} of ${earned} point${earned === 1 ? '' : 's'} to spend · next in ${toNext.toLocaleString()} XP`
      : `Champion points begin when a weapon reaches level ${maxLevel()}${earned > 0 ? ` · ${left} of ${earned} to spend` : ''}`;
    const reslot = this.canReslot();
    const full = c.slots?.length ?? 0;
    const cols = CONSTELLATIONS.map((con, col) => {
      const rows = con.perks
        .map((id, row) => {
          const rank = c.ranks[id] ?? 0;
          const max = championMaxRanks(id);
          const pips = Array.from({ length: max }, (_, i) => `<i class="${i < rank ? 'on' : ''}"></i>`).join('');
          const chosen = this.tab === 'champion' && col === this.cCol && row === this.cRow ? ' chosen' : '';
          return `<div class="talent champion${chosen}">
          <div class="talent-name">${championName(id)}</div>
          <div class="talent-text">${championText(id)} per rank</div>
          <div class="talent-pips">${pips}</div>
          <div class="talent-btns">
            <button data-action="cpDown" data-talent="${id}" ${rank <= 0 ? 'disabled' : ''}>−</button>
            <button data-action="cpUp" data-talent="${id}" ${rank >= max || left <= 0 ? 'disabled' : ''}>+</button>
          </div>
        </div>`;
        })
        .join('');
      const slottable = con.slotted
        .map((id, i) => {
          const row = con.perks.length + i;
          const isIn = c.slots?.includes(id) ?? false;
          const open = slottedUnlocked(c.ranks, id);
          const chosen = this.tab === 'champion' && col === this.cCol && row === this.cRow ? ' chosen' : '';
          const state = !open ? `opens at ${slottedUnlockAt(id)} in ${con.name}` : isIn ? 'slotted' : '';
          const can = reslot && (isIn || (open && full < slotCount()));
          return `<div class="talent slottable${isIn ? ' in' : ''}${open ? '' : ' locked'}${chosen}">
          <div class="talent-name">${slottedName(id)} <span class="talent-level">${state}</span></div>
          <div class="talent-text">${slottedText(id)}</div>
          <div class="talent-btns">
            <button data-action="cpSlot" data-talent="${id}" ${can ? '' : 'disabled'}>${isIn ? '−' : '+'}</button>
          </div>
        </div>`;
        })
        .join('');
      return `<div class="talent-col"><div class="talent-head">${con.name}</div>${rows}<div class="talent-sub">Slotted</div>${slottable}</div>`;
    }).join('');
    const names = Array.from({ length: slotCount() }, (_, i) => {
      const id = c.slots?.[i];
      if (!id) return '<span class="slot empty">empty</span>';
      return `<span class="slot${slottedUnlocked(c.ranks, id) ? '' : ' off'}">${slottedName(id)}</span>`;
    }).join('');
    const slotBar = `<div class="slot-bar"><b>Slots</b>${names}<em>${reslot ? 'Change them here' : 'Change them in the village or a rest room'}</em></div>`;
    return `<div class="champion-status ${left > 0 ? 'has' : ''}">${status}</div>
      ${slotBar}
      <div class="talent-cols">${cols}</div>
      <button class="talent-respec" data-action="cpReset">Reset all</button>
      <div class="muted talent-note">Every weapon's XP past level ${maxLevel()} earns champion points, shared by all your characters. Together they add at most +${Math.round(tuning.champion.ceilingDamage * 100)}% damage and +${Math.round(tuning.champion.ceilingHealth * 100)}% health. ${this.atShrine() ? `Here at the shrine, taking a point back costs ${tuning.village.respecCoinPerPoint} coin (you have ${this.profile.data.coin}).` : `Points are taken back at Keeper Wren's shrine in the village, for ${tuning.village.respecCoinPerPoint} coin each.`} Points spent in a constellation open its slotted perks; four can be slotted at once. Move to choose · F or A: add or slot · Q or X: take off · E or Y twice: reset</div>${this.armedNote()}`;
  }

  private armedNote(): string {
    return this.resetArmed > 0 ? '<div class="talent-armed">Press E or Y again to reset the whole board</div>' : '';
  }
}
