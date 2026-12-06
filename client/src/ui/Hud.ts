import { COMBO_NAMES as COMBO_WORDS, MASTERY_PAYOFF_RANKS, MASTERY_ROMAN as ROMAN, masteryThresholds } from '@hearthgate/shared/sim/mastery';
import { focusBonus } from '@hearthgate/shared/sim/focus';
import { heldLine } from '@hearthgate/shared/sim/gravehand';
import { ABILITIES, ABILITY_NAMES, OFFHAND_ABILITY, STRING_MOVES, abilityTiming, tuning, type Style } from '@hearthgate/shared/config/tuning';
import { levelUnlock, levelFor, levelProgress } from '@hearthgate/shared/sim/gear';
import { gearLine, nameOf as itemNameOf } from './gearText';
import { cooldownMult, pointsEarned, pointsSpent } from '@hearthgate/shared/sim/talents';
import { flowTier } from '@hearthgate/shared/sim/flow';
import { staminaMax } from '@hearthgate/shared/sim/stamina';
import { canPayMagicka, magickaMax } from '@hearthgate/shared/sim/magicka';
import { topLeftColumn } from './corner';
import { ICONS, iconUrl } from './pixelArt';
import { frameClass } from './classCrest';
import { CLASS_NAMES } from '@hearthgate/shared/sim/classes';
import { abilityTitle, heroTitle } from '@hearthgate/shared/sim/specs';
import type { Combo, PlayerState, SimEvent, SimState } from '@hearthgate/shared/sim/types';

/** A style's word on the focus line (B7). */
const STYLE_WORD: Record<Style, string> = { sword: 'sword', bow: 'bow', staff: 'staff' };

const TOAST_MS = 4200;

/** What the next rank asks for, or that this was the last. */
function masteryNext(combo: Combo, rank: number): string {
  const next = masteryThresholds()[rank];
  const bonus = rank <= MASTERY_PAYOFF_RANKS ? `+${Math.round(rank * tuning.mastery.payoffPerRank * 100)}% to its payoff. ` : '';
  return next === undefined ? `${bonus}Your specialization now gives every payoff its twist` : `${bonus}${next} ${COMBO_WORDS[combo]} payoffs for rank ${ROMAN[rank]}`;
}


/** A potion slot on the action bar: its count, dimmed when the belt has none. */
function potionSlot(slot: { root: HTMLDivElement; count: HTMLDivElement }, n: number): void {
  slot.count.textContent = String(n);
  slot.root.classList.toggle('empty', n <= 0);
}

/**
 * Which of the action bar's three ability slots (the style's two, the off-hand's) the Magicka bar cannot pay
 * for now, as '0' and '1' a slot: the blue pip's rule, a string so the HUD touches the page only on a change.
 */
export function abilityShort(p: PlayerState): string {
  const kinds = [...ABILITIES[p.style], p.mods.offhand ? OFFHAND_ABILITY[p.mods.offhand] : null];
  return kinds.map((k) => (k && !canPayMagicka(p, k) ? '1' : '0')).join('');
}

/**
 * Combat HUD from the brief: the weapon in hand’s level over health, stamina and a combo
 * counter, the ability cooldowns under them, a red edge flash when hurt and a "down" notice. The
 * other weapons' levels are on the hero screen's Talents tab (Michael, 28 Oct).
 */
export class Hud {
  private root = document.createElement('div');
  /** "Knight · Level 6" for the weapon in hand, with its progress to the next level beneath. */
  private level = document.createElement('div');
  private levelText = document.createElement('span');
  private levelXp = document.createElement('div');
  private shownLevel = '';
  /** The level as a number on the portrait (the progression note's HUD), the XP line under the portrait. */
  private levelBadge = document.createElement('div');
  private hpFill = document.createElement('div');
  /** The active hero's pixel portrait beside the health bar. */
  private portrait = document.createElement('img');
  /** The class crest on the portrait's corner, as each party frame has (the classes item). */
  private crest = document.createElement('span');
  private shownClass = '';
  private shownStyle: Style | null = null;
  private hpText = document.createElement('div');
  private pips = document.createElement('div');
  private combo = document.createElement('div');
  private comboCount = document.createElement('div');
  private vignette = document.createElement('div');
  private down = document.createElement('div');
  /** Revive Draughts carried on this floor (Hearthgate's downs, T5). */
  private draught = document.createElement('div');
  /** The action bar's red and blue potions (D4; the progression note's HUD): count, key and an empty look. */
  private potionSlots: { root: HTMLDivElement; count: HTMLDivElement }[] = [];
  private shownPotions = -1;
  private shownBluePotions = -1;
  /** Focus (B7): a line under the belt while a run's floors have been one style's. */
  private focus = document.createElement('div');
  private shownFocus = '';
  /** Chilled (E1d): a line under the bars while it lasts, with the seconds left. */
  private chill = document.createElement('div');
  private shownChill = -1;
  /** Held in the Gravehand's grip (H2): how to get out, and the presses on the beat so far. */
  private held = document.createElement('div');
  private shownHeld = '';
  private hits = 0;
  private sinceHit = Infinity;
  private hurtFlash = 0;
  private shownPips = -1;
  private shownOut = false;
  private staminaFill = document.createElement('div');
  private magicka = document.createElement('div');
  private magickaFill = document.createElement('div');
  private shownMagicka = -1;
  private abilityRoot = document.createElement('div');
  private toasts = document.createElement('div');
  private guardText = document.createElement('div');
  /** The Flow meter (C2), under the health bar. */
  private flow = document.createElement('div');
  private flowFill = document.createElement('div');
  private flowLabel = document.createElement('div');
  private comboText = document.createElement('div');
  private slots: { root: HTMLDivElement; name: HTMLDivElement; sweep: HTMLDivElement; time: HTMLDivElement; icon: HTMLImageElement; wasReady: boolean }[] = [];
  /** Which ability slots cannot be paid for now: a blue pip on the slot (the progression note's HUD). */
  private shownShort = '';

  constructor() {
    this.root.className = 'hud';
    const hp = document.createElement('div');
    hp.className = 'hud-hp';
    this.hpFill.className = 'hud-hp-fill';
    this.hpText.className = 'hud-hp-text';
    hp.append(this.hpFill, this.hpText);
    this.pips.className = 'hud-stamina';
    this.staminaFill.className = 'hud-stamina-fill';
    this.pips.appendChild(this.staminaFill);
    this.magicka.className = 'hud-stamina hud-magicka';
    this.magickaFill.className = 'hud-stamina-fill';
    this.magicka.appendChild(this.magickaFill);
    this.portrait.className = 'pixel-art hud-portrait';
    const bars = document.createElement('div');
    bars.className = 'hud-bars';
    this.draught.className = 'hud-draught';
    this.focus.className = 'hud-focus';
    this.chill.className = 'hud-chill';
    this.held.className = 'hud-held';
    this.flow.className = 'hud-flow';
    this.flowFill.className = 'hud-flow-fill';
    this.flowLabel.className = 'hud-flow-label';
    const ticks = '<i style="left:33.33%"></i><i style="left:66.66%"></i>';
    this.flow.innerHTML = ticks;
    this.flow.prepend(this.flowFill);
    this.flow.append(this.flowLabel);
    this.level.className = 'hud-level';
    this.levelXp.className = 'hud-level-xp';
    const xpTrack = document.createElement('div');
    xpTrack.className = 'hud-level-track';
    xpTrack.appendChild(this.levelXp);
    this.level.append(this.levelText);
    this.levelBadge.className = 'hud-portrait-level';
    const face = document.createElement('div');
    face.className = 'hud-portrait-wrap';
    face.append(this.portrait, this.crest, this.levelBadge, xpTrack);
    bars.append(this.level, hp, this.flow, this.magicka, this.pips, this.draught, this.focus, this.chill, this.held);
    this.root.append(face, bars);
    // Top left, first in the corner's column: the party's frames go under it (`corner.ts`).
    topLeftColumn().prepend(this.root);

    this.combo.className = 'hud-combo';
    this.comboCount.className = 'hud-combo-count';
    const label = document.createElement('div');
    label.className = 'hud-combo-label';
    label.textContent = 'HITS';
    this.combo.append(this.comboCount, label);

    this.abilityRoot.className = 'hud-abilities';
    for (const key of ['1', '2', '3']) {
      const root = document.createElement('div');
      root.className = 'hud-ability';
      const keyEl = document.createElement('div');
      keyEl.className = 'hud-ability-key';
      keyEl.textContent = key;
      const name = document.createElement('div');
      name.className = 'hud-ability-name';
      const sweep = document.createElement('div');
      sweep.className = 'hud-ability-sweep';
      const time = document.createElement('div');
      time.className = 'hud-ability-time';
      const icon = document.createElement('img');
      icon.className = 'pixel-art hud-ability-icon';
      // A blue pip while the bar cannot pay for it; the slot's key still fires it, the sim turns it down.
      const pip = document.createElement('div');
      pip.className = 'hud-ability-pip';
      root.append(icon, sweep, keyEl, name, time, pip);
      this.abilityRoot.appendChild(root);
      this.slots.push({ root, name, sweep, time, icon, wasReady: true });
    }
    // The belt on the action bar, beside the abilities: red on G, blue on V (the concept art's 03).
    for (const [key, kind] of [['G', 'potion'], ['V', 'bluePotion']] as const) {
      const root = document.createElement('div');
      root.className = `hud-ability hud-potion-slot ${kind}`;
      const keyEl = document.createElement('div');
      keyEl.className = 'hud-ability-key';
      keyEl.textContent = key;
      const icon = document.createElement('img');
      icon.className = 'pixel-art hud-ability-icon';
      icon.src = iconUrl(ICONS[kind]);
      icon.alt = kind === 'potion' ? 'Health potion' : 'Magicka potion';
      const count = document.createElement('div');
      count.className = 'hud-ability-count';
      root.append(icon, keyEl, count);
      this.abilityRoot.appendChild(root);
      this.potionSlots.push({ root, count });
    }
    document.body.appendChild(this.abilityRoot);

    this.vignette.className = 'hud-vignette';
    this.down.className = 'hud-down';
    this.toasts.className = 'hud-toasts';
    document.body.append(this.combo, this.vignette, this.down, this.toasts, this.guardText, this.comboText);
  }

  handle(events: SimEvent[], localId: string, sim: SimState): void {
    const nameOf = (id: string) => sim.players.find((p) => p.id === id)?.name || 'An ally';
    for (const ev of events) {
      // Cross-style combos: a big callout word for everyone (brief).
      if (ev.kind === 'combo') {
        const who = ev.playerId === localId ? '' : `<span>${nameOf(ev.playerId)}</span>`;
        this.comboText.innerHTML = `${COMBO_WORDS[ev.combo]}!${who}`;
        this.comboText.className = `hud-combo-call ${ev.combo}`;
        void this.comboText.offsetWidth;
        this.comboText.classList.add('show');
      }
      if (ev.kind === 'masteryRank' && ev.playerId === localId) {
        this.toast(`<b>${COMBO_WORDS[ev.combo]} mastery ${ROMAN[ev.rank - 1] ?? ev.rank}</b><span>${masteryNext(ev.combo, ev.rank)}</span>`, 'level');
      }
      if (ev.kind === 'playerJoined' && ev.playerId !== localId) this.toast(`<b>${ev.name || 'A friend'} joined</b><span>Fight beside them</span>`, 'level');
      if (ev.kind === 'playerLeft' && ev.playerId !== localId) this.toast(`<b>${ev.name || 'A friend'} left</b>`, 'common');
      if (ev.kind === 'revived') {
        const with_ = ev.draught ? ' with a Revive Draught' : '';
        if (ev.playerId === localId) this.toast(`<b>${nameOf(ev.by)} revived you${with_}</b>`, 'level');
        else if (ev.by === localId) this.toast(`<b>You revived ${nameOf(ev.playerId)}${with_}</b>`, 'level');
      }
      if (ev.kind === 'bledOut' && ev.playerId !== localId) {
        this.toast(`<b>${nameOf(ev.playerId)} has bled out</b>: out until the room is cleared`, 'level');
      }
      if (ev.kind === 'hit' && ev.attackerId === localId) {
        this.hits = this.sinceHit * 1000 < tuning.combat.comboResetMs ? this.hits + 1 : 1;
        this.sinceHit = 0;
        // Restart the pop animation.
        this.comboCount.classList.remove('pop');
        void this.comboCount.offsetWidth;
        this.comboCount.classList.add('pop');
      }
      if (ev.kind === 'heroHurt' && ev.playerId === localId) this.hurtFlash = 1;
      if (ev.kind === 'parry' && ev.playerId === localId) this.guardPop('Parry', 'parry');
      // The Crown-catcher Buckler (K1): it follows its parry in the same batch, so it takes the line.
      if (ev.kind === 'crownCaught' && ev.playerId === localId) this.guardPop('Crown sent back', 'parry');
      // A jump over a low attack (M1) says so, so a player learns which attacks a jump clears.
      if (ev.kind === 'cleared' && ev.playerId === localId) this.guardPop('Cleared', 'cleared');
      // A string move (C1) names itself, so the strings can be learned by playing.
      if (ev.kind === 'stringMove' && ev.playerId === localId) {
        const style = sim.players.find((pl) => pl.id === localId)?.style;
        const name = style ? STRING_MOVES[style][ev.move] : undefined;
        if (name) this.guardPop(ev.charge >= 3 ? `${name} · Crescendo` : ev.charge >= 2 ? `${name} · charged` : name, ev.charge >= 2 ? 'heavy charged' : 'heavy');
      }
      if (ev.kind === 'block' && ev.playerId === localId && ev.broke) this.guardPop('Guard broken', 'broke');
      if (ev.kind === 'levelUp' && ev.playerId === localId) {
        const unlock = levelUnlock(ev.level) ? `${levelUnlock(ev.level)} unlocked · ` : '';
        const g = tuning.progression;
        const hp = [g.healthPerLevel > 0 && `+${Math.round(g.healthPerLevel)} health`, g.magickaPerLevel > 0 && `+${g.magickaPerLevel} Magicka`, g.staminaPerLevel > 0 && `+${g.staminaPerLevel} stamina`].filter(Boolean).map((t) => `  ·  ${t}`).join('');
        const me = sim.players.find((pl) => pl.id === localId);
        this.toast(`<b>${me ? heroTitle(me, ev.style) : heroTitle({}, ev.style)} reached level ${ev.level}</b><span>${unlock}+1 talent point${hp}</span>`, 'level');
      }
      if (ev.kind === 'championPoint' && ev.playerId === localId) {
        this.toast(`<b>Champion point ${ev.points}</b><span>Spend it under Tab · 3 Champion</span>`, 'level');
      }
      if (ev.kind === 'pickup' && ev.playerId === localId) {
        const i = ev.item;
        const held = ev.carried ? '  ·  in your bag, lost on a wipe until banked' : '';
        this.toast(`<b class="${i.rarity}">${i.rarity === 'rare' ? 'Rare: ' : ''}${itemNameOf(i)}</b><span>${gearLine(i)}${held}</span>`, i.rarity);
      }
      if (ev.kind === 'banked' && ev.playerId === localId && (ev.items.length > 0 || ev.coin > 0)) {
        this.toast(`<b>Banked ${ev.items.length} find${ev.items.length === 1 ? '' : 's'}</b><span>+${ev.coin} coin  ·  floor ${ev.floor}</span>`, 'level');
      }
      if (ev.kind === 'potionTaken' && ev.playerId === localId && ev.blue) {
        this.toast(`<b class="potion blue">Magicka potion</b><span>${ev.potions} on your belt  ·  V, 5 or d-pad up to drink</span>`, 'common');
      } else if (ev.kind === 'potionTaken' && ev.playerId === localId) {
        this.toast(`<b class="potion">Health potion</b><span>${ev.potions} on your belt  ·  G, 4 or d-pad left to drink</span>`, 'common');
      }
      if (ev.kind === 'coinKept' && ev.playerId === localId) {
        this.toast(`<b>Kept ${ev.coin} coin</b><span>Coin is always safe</span>`, 'level');
      }
      if (ev.kind === 'findsLost' && ev.playerId === localId) {
        this.toast(`<b>Lost ${ev.count} unbanked find${ev.count === 1 ? '' : 's'}</b><span>Only the gold ring home banks a run</span>`, 'common');
      }
    }
  }

  update(p: PlayerState, dt: number, inRun: boolean): void {
    if (p.style !== this.shownStyle) {
      this.shownStyle = p.style;
      this.portrait.src = iconUrl(ICONS[p.style]);
    }
    const cls = frameClass(p) ?? '';
    if (cls !== this.shownClass) {
      this.shownClass = cls;
      this.crest.className = cls ? `class-badge class-${cls}` : '';
      this.crest.setAttribute('role', 'img');
      this.crest.setAttribute('aria-label', cls ? CLASS_NAMES[cls] : '');
      this.crest.style.display = cls ? '' : 'none';
    }
    // The hero's name follows the style, or its specialization once one is chosen (the builds pass).
    const xp = p.xp[p.style];
    const unspent = pointsEarned(xp) - pointsSpent(p.talents[p.style]);
    const level = `${heroTitle(p, p.style)} · Level ${levelFor(xp)}${unspent > 0 ? `<b>+${unspent}</b>` : ''}`;
    if (level !== this.shownLevel) {
      this.shownLevel = level;
      this.levelText.innerHTML = level;
      this.levelBadge.textContent = String(levelFor(xp));
      this.level.title = unspent > 0 ? `${unspent} talent point${unspent > 1 ? 's' : ''} to spend (Tab, between runs)` : '';
    }
    this.levelXp.style.width = `${Math.round(levelProgress(xp) * 100)}%`;
    const max = p.maxHp;
    const frac = Math.max(0, Math.min(1, p.hp / max));
    this.hpFill.style.width = `${frac * 100}%`;
    this.hpFill.classList.toggle('low', frac < 0.3);
    this.hpText.textContent = `${Math.ceil(p.hp)} / ${max}`;
    // Flow (C2): the meter and its tier; full, it says how to spend it.
    this.flow.style.display = p.flow ? 'block' : 'none';
    if (p.flow) {
      const tier = flowTier(p);
      const full = p.flow.v >= tuning.flow.max;
      this.flowFill.style.width = `${Math.min(100, (p.flow.v / tuning.flow.max) * 100)}%`;
      this.flow.className = `hud-flow tier${tier}${full ? ' full' : ''}`;
      this.flowLabel.textContent = full ? 'Crescendo: charge a heavy' : tier > 0 ? `Flow ${['', 'I', 'II', 'III'][tier]}` : '';
    }

    // Stamina (the progression cut): a green bar where the dodge's pips were, dimmed while run out.
    // The HUD's three bars under the portrait are the cut's next item.
    const stam = Math.round((p.stamina / Math.max(1, staminaMax(p))) * 100);
    if (stam !== this.shownPips || p.staminaOut !== this.shownOut) {
      this.shownPips = stam;
      this.shownOut = p.staminaOut;
      this.staminaFill.style.width = `${stam}%`;
      this.pips.classList.toggle('out', p.staminaOut);
    }
    const mag = Math.round((p.magicka / Math.max(1, magickaMax(p))) * 100);
    if (mag !== this.shownMagicka) {
      this.shownMagicka = mag;
      this.magickaFill.style.width = `${mag}%`;
    }

    this.sinceHit += dt;
    const showCombo = this.hits >= 2 && this.sinceHit * 1000 < tuning.combat.comboResetMs;
    this.combo.style.opacity = showCombo ? '1' : '0';
    if (showCombo) this.comboCount.textContent = String(this.hits);

    this.hurtFlash *= Math.exp(-5 * dt);
    this.vignette.style.opacity = String(this.hurtFlash * 0.8);

    // Ability cooldowns for the active hero: a dark sweep that empties as it recharges.
    ABILITIES[p.style].forEach((kind, i) => {
      const slot = this.slots[i];
      const left = p.cooldowns[p.style][i];
      const total = abilityTiming(kind).cooldown * cooldownMult(p);
      // A specialization renames the slot (a Druid's Frost ring is Thorn Ring); the icon stays the base ability's.
      const name = abilityTitle(p, p.style, i as 0 | 1);
      if (slot.name.textContent !== name) {
        slot.name.textContent = name;
        slot.icon.src = iconUrl(ICONS[kind]);
      }
      const frac = total > 0 ? Math.min(1, left / total) : 0;
      slot.sweep.style.background = `conic-gradient(rgba(0,0,0,0.65) ${frac * 360}deg, transparent 0deg)`;
      // The second ability unlocks at level 2.
      const locked = i === 1 && levelFor(p.xp[p.style]) < 2;
      slot.root.classList.toggle('locked', locked);
      slot.time.textContent = locked ? 'Lv 2' : left > 0 ? Math.ceil(left).toString() : '';
      const ready = left <= 0 && !locked;
      slot.root.classList.toggle('ready', ready);
      if (ready && !slot.wasReady) {
        slot.root.classList.remove('flash');
        void slot.root.offsetWidth;
        slot.root.classList.add('flash');
      }
      slot.wasReady = ready;
    });
    // The off-hand's ability on 3 (C4), shown only while one is in use.
    const third = this.slots[2];
    const off = p.mods.offhand;
    third.root.style.display = off ? '' : 'none';
    if (off) {
      const kind = OFFHAND_ABILITY[off];
      if (third.name.textContent !== ABILITY_NAMES[kind]) {
        third.name.textContent = ABILITY_NAMES[kind];
        third.icon.src = iconUrl(ICONS[kind]);
      }
      const left = p.offhandCooldown ?? 0;
      const total = abilityTiming(kind).cooldown * cooldownMult(p);
      third.sweep.style.background = `conic-gradient(rgba(0,0,0,0.65) ${(total > 0 ? Math.min(1, left / total) : 0) * 360}deg, transparent 0deg)`;
      third.time.textContent = left > 0 ? Math.ceil(left).toString() : '';
      const ready = left <= 0;
      third.root.classList.toggle('ready', ready);
      if (ready && !third.wasReady) {
        third.root.classList.remove('flash');
        void third.root.offsetWidth;
        third.root.classList.add('flash');
      }
      third.wasReady = ready;
    }

    // Out of a fight you get back up alone. In one, the slice's downs wait for a friend (the party UI
    // says so); Hearthgate's (T5) bleed out, and the clock is the thing to watch.
    const bleeding = p.mode === 'down' && inRun && p.bleed !== undefined;
    const showDown = p.mode === 'down' && (!inRun || bleeding);
    this.down.style.display = showDown ? 'block' : 'none';
    if (showDown) {
      this.down.textContent = !inRun
        ? `Down — back up in ${Math.ceil(p.downTime)}`
        : p.bleed! > 0
          ? `Down — bleeding out in ${Math.ceil(p.bleed!)}  ·  a friend can revive you`
          : 'Out until the room is cleared';
    }
    this.draught.style.display = p.draughts === undefined ? 'none' : 'block';
    if (p.draughts !== undefined) this.draught.textContent = `Revive Draught ×${p.draughts}`;
    const chill = p.chill === undefined ? 0 : Math.ceil(p.chill);
    if (chill !== this.shownChill) {
      this.shownChill = chill;
      this.chill.style.display = chill > 0 ? 'block' : 'none';
      this.chill.textContent = `❄ Chilled  ·  slowed, no sprint  ·  ${chill}`;
    }
    const potions = p.potions ?? 0;
    if (potions !== this.shownPotions) {
      this.shownPotions = potions;
      potionSlot(this.potionSlots[0], potions);
    }
    const blue = p.bluePotions ?? 0;
    if (blue !== this.shownBluePotions) {
      this.shownBluePotions = blue;
      potionSlot(this.potionSlots[1], blue);
    }
    // The cost pips: one per ability slot the Magicka bar cannot pay for now.
    const short = abilityShort(p);
    if (short !== this.shownShort) {
      this.shownShort = short;
      this.slots.forEach((slot, i) => slot.root.classList.toggle('short', short[i] === '1'));
    }
    // Held (H2): a partner's heavy opens the hand; alone, dodge on the beat, not too fast.
    const held = heldLine(p);
    if (held !== this.shownHeld) {
      this.shownHeld = held;
      this.held.style.display = held ? 'block' : 'none';
      this.held.textContent = held;
    }
    // Focus (B7): what staying in one style has earned; a swap loses it, and the line goes with it.
    const bonus = Math.round(focusBonus(p, p.style) * 100);
    const focus = bonus > 0 ? `Focus +${bonus}% ${STYLE_WORD[p.style]}  ·  lost on a swap` : '';
    if (focus !== this.shownFocus) {
      this.shownFocus = focus;
      this.focus.style.display = focus ? 'block' : 'none';
      this.focus.textContent = focus;
    }
  }

  /**
   * A press the bar cannot pay for (the progression note's HUD): that bar flashes. The sim turns the press down
   * on its own, the server's and prediction's alike; this only says why.
   */
  costShort(bar: 'magicka' | 'stamina'): void {
    const el = bar === 'magicka' ? this.magicka : this.pips;
    el.classList.remove('short');
    void el.offsetWidth;
    el.classList.add('short');
  }

  /** Short word under the crosshair for a parry or a broken guard. */
  private guardPop(text: string, kind: string): void {
    this.guardText.textContent = text;
    this.guardText.className = `hud-guard ${kind}`;
    void this.guardText.offsetWidth;
    this.guardText.classList.add('show');
  }

  /** Stacking notice for level-ups and loot. */
  toast(html: string, kind: string): void {
    const el = document.createElement('div');
    el.className = `hud-toast ${kind}`;
    el.innerHTML = html;
    this.toasts.appendChild(el);
    setTimeout(() => el.classList.add('out'), TOAST_MS - 500);
    setTimeout(() => el.remove(), TOAST_MS);
  }
}
