import { noteBossHit } from './attention';
import { handAloft, hitOnGrip, palmResting, releaseGrip } from './gravehand';
import { boundMult } from './mason';
import { abilityTiming, enemyStats, tuning, type Style, type WeaponFamily } from '../config/tuning';
import { championCombo, championDamage, championOpen, championPointsEarned, championPoise, slotted } from './champion';
import { flowArmoured, gainFlow, harmonyBonus, loseFlowTier } from './flow';
import { levelFor, xpForLevel } from './gear';
import { damageTakenMult, familyOf, focused, parryWindowMs, talentDamage, talentFinisher, talentPoise } from './talents';
import type { Combo, DamageType, EnemyState, HeroHit, PlayerState, SimState } from './types';
import { ADD_WEAKNESS, GOBLINS, roleOf } from './roles';
import { jobFor, noteJob } from './signatures';
import { focusBonus } from './focus';
import { pilferOn, spillSack } from './pilfer';
import { countPayoff, masteryPayoffMult, masteryTwists } from './mastery';
import { consecratedMult, elementFor, guardHoldsHeavy, hexedMult, inStance, holyPulse, isRooted, markedMult, masteryTwist, shadowStrike, warlockHex } from './specs';

/** Seconds a combo setup stays open: Long fuse (T6c) stretches the setter's. */
export function comboWindow(hero: PlayerState | undefined): number {
  const cb = tuning.combos;
  return slotted(hero, 'longFuse') ? (cb.windowMs / 1000) * tuning.champion.longFuseWindowMult : cb.windowMs / 1000;
}

/** A combo paid off: the callout, and Momentum's cut to the payer's cooldowns (T6c). */
export function payCombo(state: SimState, combo: Combo, playerId: string, x: number, y: number, z: number): void {
  state.events.push({ kind: 'combo', combo, playerId, x, y, z });
  const p = state.players.find((pl) => pl.id === playerId);
  // A combo payoff is worth a whole tier of Flow (C2).
  gainFlow(p, tuning.flow.comboGain);
  // Rank V: the payer's specialization's twist, judged at the rank before this payoff counts.
  if (p && masteryTwists(p, combo)) masteryTwist(state, p, x, z);
  countPayoff(state, p, combo);
  if (!p || !slotted(p, 'momentum')) return;
  const cut = tuning.champion.momentumCooldownMs / 1000;
  for (const cds of Object.values(p.cooldowns)) for (let i = 0; i < cds.length; i++) cds[i] = Math.max(0, cds[i] - cut);
}

/** What a single hit carries (from a swing, projectile or burst). */
export interface HitSpec {
  attackerId: string;
  damage: number;
  poise: number;
  /** Metres of knockback; 0 = none. */
  knockback: number;
  heavy: boolean;
  /** Direction the hit pushes, on the ground plane (unit). */
  dirX: number;
  dirZ: number;
  /** Contact point for sparks and numbers. */
  x: number;
  y: number;
  z: number;
  /** Seconds of slow to apply (bursts, the disengage arrow). */
  slowTime?: number;
  /** Seconds to freeze (frost ring). */
  freezeTime?: number;
  /** Blink-primed bolt. */
  crit?: boolean;
  /** Hero style that dealt it: XP goes to that style, and its level/gear bonuses apply. */
  style?: Style;
  /** Damage over time (bleed): no hitstop, flinch or poise. */
  dot?: boolean;
  /** Dealt by a projectile or burst (the host's call); otherwise a joiner predicts it locally. */
  projectile?: boolean;
  /** A Skewer or Detonate payoff (Shatter is found here), for the Finisher talent. */
  combo?: boolean;
  /** An area attack (a burst, a ring, a Whirlwind's tick, Cataclysm): it uproots a Rooted enemy. */
  area?: boolean;
}

/** Damage multiplier for a hero's style: level 4 bonus, gear and the might talent. */
export function styleDamageBonus(p: PlayerState, style: Style): number {
  // A henchman has no talents to spend: its level is its build (P12).
  const hench = p.henchman ? tuning.hirelings.damagePerLevel * (levelFor(p.xp[style]) - 1) : 0;
  return (levelFor(p.xp[style]) >= 4 ? tuning.progression.level4DamageBonus : 0) + p.mods.damage[style] + talentDamage(p, style) + championDamage(p) + hench + focusBonus(p, style);
}

/** Add XP to a hero's style, announcing any level crossed. */
export function grantXp(state: SimState, p: PlayerState, style: Style, amount: number): void {
  const before = levelFor(p.xp[style]);
  p.xp[style] += amount;
  // A henchman earns no XP past its Tavern's cap (P12).
  if (p.henchman && p.brain?.cap) p.xp[style] = Math.min(p.xp[style], xpForLevel(p.brain.cap));
  const after = levelFor(p.xp[style]);
  for (let l = before + 1; l <= after; l++) state.events.push({ kind: 'levelUp', playerId: p.id, style, level: l });
  // Past the top level in any weapon, every weapon's XP also banks toward champion points.
  if (p.champion && championOpen(p.xp)) {
    const had = championPointsEarned(p.champion.xp);
    p.champion.xp += amount;
    const now = championPointsEarned(p.champion.xp);
    if (now > had) state.events.push({ kind: 'championPoint', playerId: p.id, points: now });
  }
}

const ATTACKING = new Set(['windup', 'slash1', 'between', 'slash2', 'aim', 'shoot']);

/** Light enemies flinch and get knocked out of their attacks; brutes and the Warden only stagger. */
function isLight(e: EnemyState): boolean {
  return e.kind === 'grunt' || e.kind === 'archer' || e.kind === 'cutter' || e.kind === 'ghoul' || e.kind === 'cultist' || e.kind === 'slinger' || e.kind === 'nestSlinger';
}

/**
 * A Shieldbearer's front (E1b): a hit coming at its face inside the guard's arc is blocked, a spark and
 * nothing else, unless it is magic (the shield does not stop it), or a held heavy (C1, a charged
 * string step; a light chain's own finisher is still blocked), which breaks the guard for
 * `guardBreakMs` and lands. Its side and back are open; so is a guard already broken or a
 * staggered or frozen body. Judged in damageEnemy, so prediction's swing on the snapshot's enemy agrees.
 */
function shieldTakes(state: SimState, e: EnemyState, hit: HitSpec, hero: PlayerState | undefined): boolean {
  const role = roleOf(e.kind);
  if ((role !== 'shield' && role !== 'elite') || hit.dot) return false;
  // The Barrow Knight's rush (E1f): nothing reaches it from the front, heavy or magic.
  const rushing = role === 'elite' && (e.ai === 'charge' || e.ai === 'chargeWindup');
  if (hit.style === 'staff' && !rushing) return false;
  if (e.ai === 'stagger' || e.ai === 'spawn' || e.frozen > 0 || (!rushing && (e.guardDownUntil ?? -1) > state.time)) return false;
  const sb = e.kind === 'chieftain' ? tuning.chieftain : role === 'elite' ? tuning.knight : e.kind === 'potlid' ? tuning.potlid : e.kind === 'potlidCrew' ? tuning.potlidCrew : tuning.shieldbearer;
  // The hit's push points from the attacker through the enemy: against its facing means from the front.
  const len = Math.hypot(hit.dirX, hit.dirZ);
  if (len < 1e-6) return false;
  const facing = (hit.dirX * Math.sin(e.yaw) + hit.dirZ * Math.cos(e.yaw)) / len;
  if (-facing < Math.cos(((sb.guardArcDeg / 2) * Math.PI) / 180)) return false;
  if (!rushing && hit.heavy && !hit.projectile && (hero?.attackCharge ?? 0) > 0) {
    e.guardDownUntil = state.time + sb.guardBreakMs / 1000;
    state.events.push({ kind: 'guardBroken', enemyId: e.id });
    return false;
  }
  e.hitstop = Math.max(e.hitstop, hitstopFor(false));
  state.events.push({ kind: 'guarded', enemyId: e.id, x: hit.x, y: hit.y, z: hit.z });
  return true;
}

/**
 * An add's weakness (B5): the multiplier a hit takes, or null for a spell a ward turns aside (a deflect
 * spark, and the channel goes on). A hit with no style (a launched body, a trap) passes untouched.
 */
function addWeaknessMult(state: SimState, e: EnemyState, hit: HitSpec): number | null {
  if (!tuning.bosses.addWeakness || !hit.style) return 1;
  const w = ADD_WEAKNESS[e.kind];
  if (w === 'armoured') return hit.style === 'staff' ? 1 : tuning.bosses.armourTaken;
  if (w === 'warded') {
    if (hit.style === 'bow') return tuning.bosses.wardArrowMult;
    if (hit.style === 'staff') {
      if (!hit.dot) state.events.push({ kind: 'guarded', enemyId: e.id, x: hit.x, y: hit.y, z: hit.z });
      return null;
    }
  }
  return 1;
}

/** A hero wearing a boss's signature piece against a hit's damage type (B6). */
function resists(p: PlayerState, hit: HeroHit): boolean {
  return tuning.bosses.signatureDrops && !!hit.type && !!p.mods.resist?.includes(hit.type);
}

/**
 * A bane weapon's multiplier on its boss's kind (B6), or 1. The King's (Kingsbane, K1) is a bane to
 * his Knights too, while he is on the floor: the ones he raised and the ones that guard his hall.
 */
function baneMult(state: SimState, hero: PlayerState | undefined, e: EnemyState): number {
  const bane = hero?.mods.bane;
  if (!bane || !tuning.bosses.signatureDrops) return 1;
  const his = bane === 'king' && e.kind === 'knight' && state.enemies.some((o) => o.kind === 'king');
  return bane === e.kind || his ? tuning.bosses.baneMult : 1;
}

/**
 * Grubnose's Slingshot Bracer (G3b; `docs/bosses.md` 2.5), on gloves: the bane for the Warrens' type,
 * its wearer's arrows taking `grubnose.bracerArrowMult` from any goblin, the Chief and his pile too.
 */
function bracerMult(hero: PlayerState | undefined, e: EnemyState, hit: HitSpec): number {
  if (!hero?.mods.goblinArrows || !tuning.bosses.signatureDrops || !hit.projectile || hit.style !== 'bow') return 1;
  return GOBLINS.has(e.kind) || e.kind === 'grubnose' || e.kind === 'lootPile' ? tuning.grubnose.bracerArrowMult : 1;
}

export function isTargetable(e: EnemyState): boolean {
  return e.ai !== 'dead' && e.ai !== 'spawn';
}

export function hitstopFor(heavy: boolean): number {
  return (heavy ? tuning.hitFeel.hitstopHeavyMs : tuning.hitFeel.hitstopLightMs) / 1000;
}

function clearTelegraph(e: EnemyState): void {
  e.tele.shape = 'none';
}

/**
 * Apply a hit to an enemy: damage (bonus while staggered), poise and stagger,
 * knockback or flinch, hitstop and the hit event. Returns false if it couldn't be hit.
 */
/** A hit on a channelling Wraith breaks the channel (E1d: ranged beats magic). */
export function breakChannel(e: EnemyState, hit?: HitSpec, hero?: PlayerState): void {
  // A Grave Cantor's raise (W1) is the archer's to break: an arrow or a spell's bolt, not a blade.
  if (e.kind === 'cantor' && e.ai === 'chant' && hit?.projectile) {
    e.tele.shape = 'none';
    e.raiseId = undefined;
    e.ai = 'recover';
    e.aiTime = 0;
    e.recoverTime = tuning.wraith.brokenMs / 1000;
    return;
  }
  // A Pack Leader's war cry (E1i) is broken by any hit, as a caster's channel is.
  if ((e.kind === 'packLeader' || e.kind === 'chieftain') && e.ai === 'chant') {
    e.tele.shape = 'none';
    e.ai = 'recover';
    e.aiTime = 0;
    e.recoverTime = tuning[e.kind].brokenMs / 1000;
    return;
  }
  if (roleOf(e.kind) !== 'caster' || e.ai !== 'chant') return;
  e.tele.shape = 'none';
  e.ai = 'recover';
  e.aiTime = 0;
  e.recoverTime = tuning.wraith.brokenMs / 1000;
  // The Gallery Longbow (the Mason's signature bow): its arrow that breaks a rebuild stuns the Chanter.
  if (e.kind === 'chanter' && hit?.projectile && hit.style === 'bow' && hero?.mods.channelStun && tuning.bosses.signatureDrops) {
    e.recoverTime = Math.max(e.recoverTime, tuning.chanter.galleryStunMs / 1000);
  }
}

export function damageEnemy(state: SimState, e: EnemyState, hit: HitSpec): boolean {
  if (!isTargetable(e)) return false;
  // The Gravehand (H1) floats over a blade's reach: only arrows, spells and a burn touch it up there.
  if (handAloft(e) && !hit.projectile && !hit.dot) return false;
  const c = tuning.combat;
  const stats = enemyStats(e.kind);
  const staggered = e.ai === 'stagger';
  const hero = state.players.find((p) => p.id === hit.attackerId);
  if (hero) noteBossHit(state, e, hero);
  const bonus = hero && hit.style ? styleDamageBonus(hero, hit.style) : 0;
  const poiseBonus = hero && hit.style ? hero.mods.poise[hit.style] + talentPoise(hero, hit.style) + championPoise(hero) : 0;
  // Shatter: a melee finisher on a slowed or frozen enemy (brief: cross-style combos).
  const cb = tuning.combos;
  const shatter = shatterPays(hit) && e.shatterUntil >= state.time;
  if (shatter) e.shatterUntil = -1;
  // Uproot (Rooted as a state): an area attack cashes in a Rooted enemy and spends the root.
  const uproot = uprootPays(state, e, hit);
  if (uproot) delete e.rootUntil;
  // Teamwork (T6c): a payoff on a setup an ally made.
  const setter = shatter ? e.shatterBy : hit.combo ? (hit.style === 'bow' ? e.skewerBy : e.detonateBy) : undefined;
  const teamwork = setter !== undefined && setter !== hero?.id && slotted(hero, 'teamwork') ? tuning.champion.teamworkBonus : 0;
  const finisher = hero && hit.style && (shatter || uproot || hit.combo) ? talentFinisher(hero, hit.style) + championCombo(hero) + teamwork + harmonyBonus(state, hero) : 0;
  // From the shadows (the Rogue's signature): a primed hit crits and comes from behind, past a shield.
  const shadow = hero ? shadowStrike(state, hero, hit) : 1;
  if (shadow === 1 && shieldTakes(state, e, hit, hero)) return true;
  const weakness = addWeaknessMult(state, e, hit);
  if (weakness === null) return true;
  // Riposte (the parrying dagger): the first blow after a parried hit crits, if it comes in time.
  const riposte = hero ? riposteStrike(state, hero, hit) : 1;
  // Any hit that lands breaks a Wraith's channel, a bleed's tick included.
  breakChannel(e, hit, hero);
  // Marked (the Scout's signature): a party hit on a Scout's mark lands harder and feeds their Flow.
  const marked = markedMult(state, e, hero, hit.dot);
  // Hex (the Warlock's signature): everyone's hits on a hexed enemy land harder.
  const hexed = hexedMult(state, e, hero, hit.dot);
  // Daggers (the builds pass): a blow from behind lands harder.
  const backstab = hero && !hit.dot && !hit.projectile && familyOf(hero) === 'daggers' && fromBehind(e, hero) ? tuning.families.daggersBackstabMult : 1;
  // Focus (the focus orb): a cast lands harder while it lasts; a burn's tick does not.
  const focus = hero && !hit.dot && hit.style === 'staff' && focused(hero) ? tuning.abilities.focusDamageMult : 1;
  // Combo mastery (Michael's A, 10 Nov): the payer's rank in this payoff's combo, read before it counts.
  const mastery = shatter ? masteryPayoffMult(hero, 'shatter') : uproot ? masteryPayoffMult(hero, 'uproot') : 1;
  // A partner's heavy, or enough damage, opens the Gravehand's grip (H2).
  if (e.grip) hitOnGrip(state, e, hit.attackerId, hit.damage, hit.heavy);
  // Its palm resting on the floor after a slam is the punish window (H1).
  const resting = palmResting(e) ? tuning.gravehand.restDamageTaken : 1;
  // The Ossuary Mason (M1) is Bound while a Wardstone stands: the party's damage belongs on the stones.
  const bound = boundMult(state, e);
  // A Silver Ring's ward on the hand (H2) halves what reaches it.
  const warded = e.kind === 'gravehand' && state.enemies.some((o) => o.kind === 'silverRing' && o.ai === 'chant') ? tuning.gravehand.wardTaken : 1;
  const damage = bound * warded * resting * baneMult(state, hero, e) * bracerMult(hero, e, hit) * weakness * focus * riposte * backstab * hexed * marked * shadow * hit.damage * (1 + bonus) * (staggered ? 1 + c.staggerDamageBonus : 1) * (shatter ? 1 + cb.shatterDamageBonus : 1) * (uproot ? 1 + cb.rootedAreaBonus : 1) * (1 + finisher) * mastery;
  // The job this hit did (B6), as far as it went: what a boss's signature drop is offered by.
  noteJob(state, hero, jobFor(e), Math.min(damage, Math.max(0, e.hp)));
  e.hp -= damage;
  e.lastHitAt = state.time;
  warlockHex(state, e, hero, hit, Math.min(damage, damage + e.hp), e.hex !== undefined);
  // Flow (C2): an attack's earnings land with its first hit, so a swing at nothing earns nothing.
  if (hero?.flow && hero.flow.pending > 0 && !hit.dot) {
    gainFlow(hero, hero.flow.pending);
    hero.flow.pending = 0;
  }
  if (hero && hit.style) grantXp(state, hero, hit.style, Math.min(damage, damage + e.hp) * tuning.progression.xpPerDamage);
  // The states' setups, before a ground tick returns: Frost and Fire ground leave theirs too.
  // Shatter setup: magic that slows or freezes (with element states, Frost's chill from any style).
  if (chills(hero, hit)) {
    e.shatterUntil = state.time + comboWindow(hero);
    if (hero?.champion) e.shatterBy = hero.id;
  }
  // Detonate setup: with element states, Fire leaves an enemy Burning (the slice's is a volley's mark).
  if (hero && burns(hero, hit)) {
    e.detonateUntil = state.time + comboWindow(hero);
    if (hero.champion) e.detonateBy = hero.id;
  }
  // Burning's spread: Air on a Burning enemy fans the flames on to the enemies around it.
  if (hero && fansFlames(state, e, hero, hit)) fanFlames(state, e, hero);
  // One call and one Flow tier for an area attack however many roots it spends (events are a tick's).
  if (uproot && hero && !state.events.some((ev) => ev.kind === 'combo' && ev.combo === 'uproot' && ev.playerId === hero.id)) {
    payCombo(state, 'uproot', hero.id, e.x, e.y + 1, e.z);
  }
  if (hit.dot) {
    // Bleed ticks: just damage (and a kill if it finishes them).
    if (e.hp <= 0) killEnemy(state, e, stats.knockbackTaken);
    state.events.push({ kind: 'hit', x: hit.x, y: hit.y, z: hit.z, enemyId: e.id, attackerId: hit.attackerId, damage, heavy: false, bonus: false, crit: false, killed: e.hp <= 0, dirX: 0, dirZ: 0, local: false });
    return true;
  }
  e.poiseWait = c.poiseRegenDelayMs / 1000;
  e.hitstop = Math.max(e.hitstop, hitstopFor(hit.heavy));
  if (hero && hit.heavy) {
    hero.lastFinisherAt = state.time;
    // Bleed perk: finishers with the sword open a wound.
    // The axe's heavies (the builds pass) open the same wound, its own without the perk.
    if (hit.style === 'sword' && (hero.mods.perks.includes('bleed') || (familyOf(hero) === 'axe' && !hit.projectile))) {
      e.bleedTicks = slotted(hero, 'deepWounds') ? Math.round(tuning.gear.bleedTicks * tuning.champion.deepWoundsTicksMult) : tuning.gear.bleedTicks;
      e.bleedTimer = tuning.gear.bleedTickMs / 1000;
      e.bleedOwner = hero.id;
      state.events.push({ kind: 'perk', playerId: hero.id, perk: 'bleed', x: e.x, z: e.z });
    }
  }
  if (hit.slowTime) e.slowTime = Math.max(e.slowTime, hit.slowTime);
  if (hit.freezeTime && !e.armour) {
    e.frozen = Math.max(e.frozen, hit.freezeTime * (isLight(e) ? 1 : 0.5));
    state.events.push({ kind: 'freeze', enemyId: e.id });
  }

  const killed = e.hp <= 0;
  let push = hit.knockback * stats.knockbackTaken;
  if (killed) {
    killEnemy(state, e, stats.knockbackTaken);
    push = Math.max(push, 1.2 * stats.knockbackTaken);
    if (tuning.launch.enabled && hit.heavy && !hit.projectile && isLight(e) && hero) {
      const l = tuning.launch;
      e.launched = { by: hero.id, damage: damage * l.damageShare, struck: [] };
      push = Math.max(push, l.distanceM * launchMult(familyOf(hero)) * stats.knockbackTaken);
    }
  } else if (e.armour) {
    // Armour after a stagger (G1): the hit hurts, and nothing else.
    push = 0;
  } else if (!staggered) {
    e.poise -= hit.poise * (1 + poiseBonus);
    // A Barrow Skirmisher (W1) is the blade's job: any melee blow that lands staggers it.
    if (e.kind === 'skirmisher' && hero && !hit.projectile && !hit.dot) e.poise = 0;
    // A roar is a commitment: it can't be staggered out of (poise still drains).
    if (e.poise <= 0 && e.ai !== 'roar') {
      staggerEnemy(state, e);
      // Skewer setup: a melee stagger (with element states, an Earth stagger from any style too).
      if (skewerSets(hero, hit)) {
        e.skewerUntil = state.time + comboWindow(hero);
        if (hero?.champion) e.skewerBy = hero.id;
      }
    } else if (isLight(e) && (push > 0.2 || hit.freezeTime) && ATTACKING.has(e.ai)) {
      // Knockback breaks a light enemy's attack and gives the player an opening.
      e.ai = 'recover';
      e.aiTime = 0;
      e.recoverTime = 0.5;
      clearTelegraph(e);
    } else if (isLight(e) && push <= 0.2) {
      e.flinch = Math.max(e.flinch, c.flinchMs / 1000);
    }
  }
  if (push > 0) {
    // Exponential slide: covers push metres in total.
    const v = push * c.knockbackFriction;
    e.kbx = hit.dirX * v;
    e.kbz = hit.dirZ * v;
  }

  state.events.push({
    kind: 'hit',
    x: hit.x,
    y: hit.y,
    z: hit.z,
    enemyId: e.id,
    attackerId: hit.attackerId,
    damage,
    heavy: hit.heavy,
    bonus: staggered,
    crit: !!hit.crit || shadow > 1 || riposte > 1,
    killed,
    dirX: hit.dirX,
    dirZ: hit.dirZ,
    local: !hit.projectile,
  });
  if (shatter) shatterAround(state, e, hit);
  return true;
}

/** The multiplier a riposting hero's blow takes (and spends the riposte on), or 1. A bleed's tick never spends it. */
export function riposteStrike(state: SimState, hero: PlayerState, hit: HitSpec): number {
  if (hero.riposteUntil === undefined || hit.dot) return 1;
  const live = hero.riposteUntil > state.time;
  delete hero.riposteUntil;
  return live ? tuning.abilities.riposteCritMult : 1;
}

/**
 * Shatter's payoff (the states, Michael's A, 8 Nov): the slice's is a sword heavy; with
 * `combos.elementStates` any style's heavy cashes a Chilled enemy in, the staff's and a charged
 * shot's too, since the setup can now come from a bow or a blade as well as a staff.
 */
export function shatterPays(hit: HitSpec): boolean {
  if (!hit.heavy || hit.dot || !hit.style) return false;
  return tuning.combos.elementStates || hit.style === 'sword';
}

/**
 * Whether a hit leaves an enemy Chilled, open to Shatter. The slice's setup is a staff hit that slows
 * or freezes; with `combos.elementStates` it is any hero's hit that slows or freezes (frost arrows,
 * the Hunter's charged shot, a Frost Sorcerer's bolts and Nova), and any hit in a hero's Frost
 * element that is ground rather than a swing (a Frost Spellblade's or Sorcerer's trail), so Frost
 * leaves the state wherever it lands. A Frost Spellblade's own chain does not chill: otherwise it
 * would set up and pay off every Shatter alone, and the state is meant to join two players.
 */
export function chills(hero: PlayerState | undefined, hit: HitSpec): boolean {
  if (!hit.style) return false;
  if (!tuning.combos.elementStates) return hit.style === 'staff' && !!(hit.slowTime || hit.freezeTime);
  if (!hero) return false;
  if (hit.slowTime || hit.freezeTime) return true;
  return !!hit.dot && elementFor(hero, hit.style) === 'frost';
}

/**
 * Whether a hit that breaks an enemy's poise leaves it open to Skewer (the states, Michael's A,
 * 8 Nov: Earth's staggers set it up for a thrust, the charged shot that runs them through). The
 * slice's setup is a melee stagger; with `combos.elementStates` a stagger dealt in a hero's Earth
 * element counts from any style, so an Earth Sorcerer's bolts or Cataclysm and an Earth Ranger's
 * or Druid's hits set up a friend's bow as a sword does.
 */
export function skewerSets(hero: PlayerState | undefined, hit: HitSpec): boolean {
  if (hit.style === 'sword') return true;
  if (!tuning.combos.elementStates || !hero || !hit.style) return false;
  return elementFor(hero, hit.style) === 'earth';
}

/**
 * Whether a hit leaves an enemy Burning, open to Detonate (the states, Michael's A, 8 Nov: Fire's
 * bursts Detonate a Burning enemy). With `combos.elementStates`, a hero's Fire ground (a Fire
 * Spellblade's Blazing Charge, a Fire Sorcerer's Elemental Step) and their light Fire bolts and
 * Attunement bursts set it, so the next magic burst to catch the enemy detonates, the Sorcerer's own
 * included, as Shatter's Chill pays any heavy. A swing never does (a Fire Spellblade's chain would
 * mark every enemy it touched), nor a payoff's own hits, nor a heavy, so a burst does not light the
 * enemy it has just detonated for the next. The slice has no Burning: its Detonate is the volley's mark.
 */
export function burns(hero: PlayerState | undefined, hit: HitSpec): boolean {
  if (!tuning.combos.elementStates || !hero || !hit.style || hit.combo || hit.heavy) return false;
  if (!hit.dot && !hit.projectile) return false;
  return elementFor(hero, hit.style) === 'fire';
}

/**
 * Whether a hit uproots a Rooted enemy (the states, Michael's A on more states, 10 Nov; the design
 * doc's Rooted: area attacks consume it, the enemies cannot dodge the area). Enemies here never dodge,
 * so the payoff is the hit: an area attack lands `combos.rootedAreaBonus` harder on each Rooted enemy
 * it catches and spends the root. A tick of ground, poison or a bleed never does. The setups are the
 * roots the fight already has (a Ranger's Thornshot, Bramble Rain and Snare, a Druid's Bloom and Thorn
 * Ring): no Nature ground exists to widen them as Frost and Fire ground widen Chill and Burning. The slice has no roots: off with `combos.elementStates`.
 */
export function uprootPays(state: SimState, e: EnemyState, hit: HitSpec): boolean {
  if (!tuning.combos.elementStates || !hit.area || hit.dot || !hit.attackerId) return false;
  return isRooted(state, e);
}

/**
 * Whether a hit fans a Burning enemy's flames (the states, Michael's A on more states, 10 Nov; the
 * design doc's Burning: consumed by Oil or Wind, spread to a group). With `combos.elementStates`, a
 * hit in a hero's Air element (a Scout's arrows, an Air Spellblade's chain, an Air Sorcerer's bolts,
 * Nova and Attunement) on a Burning enemy. A tick of ground, poison or a bleed never does. No Oil
 * exists yet, so Wind is the whole rule.
 */
export function fansFlames(state: SimState, e: EnemyState, hero: PlayerState | undefined, hit: HitSpec): boolean {
  if (!tuning.combos.elementStates || !hero || !hit.style || hit.dot || e.detonateUntil < state.time) return false;
  return elementFor(hero, hit.style) === 'air';
}

/**
 * Burning's spread: every standing enemy within `combos.burnSpreadRadius` catches the Burning, for
 * what is left of it (a fan never makes a fire last longer, so it cannot keep a room alight alone),
 * credited to whoever lit it, so the next magic burst detonates the group. The `fan` call and its
 * Flow tier go to the fanner once a tick, and only when the fire reached someone new.
 */
function fanFlames(state: SimState, e: EnemyState, hero: PlayerState): void {
  // Mastery of Wildfire carries the fire further: its payoff is the spread, not damage.
  const r = tuning.combos.burnSpreadRadius * masteryPayoffMult(hero, 'fan');
  let caught = false;
  for (const o of state.enemies) {
    if (o === e || !isTargetable(o) || o.detonateUntil >= e.detonateUntil || Math.abs(o.y - e.y) > 1.2) continue;
    if (Math.hypot(o.x - e.x, o.z - e.z) > r + enemyStats(o.kind).radius) continue;
    if (o.detonateUntil < state.time) caught = true;
    o.detonateUntil = e.detonateUntil;
    if (e.detonateBy !== undefined) o.detonateBy = e.detonateBy;
    else delete o.detonateBy;
  }
  if (caught && !state.events.some((ev) => ev.kind === 'combo' && ev.combo === 'fan' && ev.playerId === hero.id)) {
    payCombo(state, 'fan', hero.id, e.x, e.y + 1, e.z);
  }
}

/** Shatter payoff: the finisher bursts out into the enemies around. */
function shatterAround(state: SimState, e: EnemyState, hit: HitSpec): void {
  const cb = tuning.combos;
  const hero = state.players.find((p) => p.id === hit.attackerId);
  // Mastery grows the burst as it grows the finisher, at the rank before this payoff counts.
  const splash = hit.damage * cb.shatterSplashFrac * masteryPayoffMult(hero, 'shatter');
  payCombo(state, 'shatter', hit.attackerId, e.x, e.y + 1, e.z);
  const radius = slotted(hero, 'wideShatter') ? cb.shatterRadius * tuning.champion.wideShatterRadiusMult : cb.shatterRadius;
  for (const o of state.enemies) {
    if (o === e || !isTargetable(o) || Math.abs(o.y - e.y) > 1.2) continue;
    const dx = o.x - e.x;
    const dz = o.z - e.z;
    const d = Math.hypot(dx, dz);
    if (d > radius + enemyStats(o.kind).radius) continue;
    damageEnemy(state, o, {
      attackerId: hit.attackerId,
      damage: splash,
      poise: hit.poise * 0.5,
      knockback: 1,
      heavy: false,
      style: hit.style,
      dirX: d > 1e-3 ? dx / d : 0,
      dirZ: d > 1e-3 ? dz / d : 1,
      x: o.x,
      y: o.y + 1,
      z: o.z,
    });
  }
}

/** Poise broken (or parried): open for the stagger window. */
function staggerEnemy(state: SimState, e: EnemyState): void {
  // A staggered Gravehand drops whoever it held (H2).
  if (e.grip) releaseGrip(state, e);
  e.poise = 0;
  e.ai = 'stagger';
  e.aiTime = 0;
  e.hasToken = false;
  clearTelegraph(e);
  state.events.push({ kind: 'stagger', enemyId: e.id, x: e.x, z: e.z });
}

export function killEnemy(state: SimState, e: EnemyState, _knockbackTaken: number): void {
  if (e.grip) releaseGrip(state, e);
  e.hp = 0;
  e.ai = 'dead';
  e.aiTime = 0;
  e.hasToken = false;
  e.bleedTicks = 0;
  clearTelegraph(e);
  spillSack(state, e);
  // Drops appear where the last enemy fell; the Warden's spot wins once it's down.
  const r = state.run;
  const boss = roleOf(e.kind) === 'boss';
  if (!r.bossDown || boss) {
    r.dropX = e.x;
    r.dropZ = e.z;
  }
  if (boss) r.bossDown = true;
  // A regular enemy may leave gear on a generated floor (Michael, 4 Dec); the floor's step rolls it, with the world to hand.
  if (state.floor && tuning.gear.catalogue && tuning.gear.enemyDrops && !e.risen) (state.floor.felled ??= []).push({ kind: e.kind, x: e.x, z: e.z });
}

/**
 * Launched corpses (K1): a corpse still flying hurts and staggers each enemy it meets, once. The
 * enemy step calls it after moving everyone, so the corpse is where it was drawn this tick.
 */
export function stepLaunched(state: SimState): void {
  const l = tuning.launch;
  for (const e of state.enemies) {
    const flight = e.launched;
    if (!flight) continue;
    const speed = Math.hypot(e.kbx, e.kbz);
    if (e.ai !== 'dead' || (speed < l.minSpeed && e.hitstop <= 0)) {
      delete e.launched;
      continue;
    }
    const r = enemyStats(e.kind).radius;
    for (const o of state.enemies) {
      if (o === e || !isTargetable(o) || flight.struck.includes(o.id) || Math.abs(o.y - e.y) > 1.2) continue;
      const or = enemyStats(o.kind).radius;
      if (Math.hypot(o.x - e.x, o.z - e.z) >= r + or) continue;
      flight.struck.push(o.id);
      const dirX = speed > 1e-3 ? e.kbx / speed : 0;
      const dirZ = speed > 1e-3 ? e.kbz / speed : 0;
      damageEnemy(state, o, {
        attackerId: flight.by,
        damage: flight.damage,
        poise: 0,
        knockback: l.impactKnockbackM,
        heavy: false,
        dirX,
        dirZ,
        x: o.x - dirX * or,
        y: o.y + Math.min(1.2, enemyStats(o.kind).height * 0.55),
        z: o.z - dirZ * or,
        projectile: true,
      });
      if (isTargetable(o) && o.ai !== 'roar' && !o.armour) staggerEnemy(state, o);
    }
  }
}

/** In a Whirlwind's spin, with melee abilities that protect (C6). */
function spinning(p: PlayerState): boolean {
  if (!tuning.abilities.meleeGuard || p.mode !== 'ability' || p.ability !== 'whirlwind') return false;
  const t = abilityTiming('whirlwind');
  return p.abilityTime >= t.windup && p.abilityTime < t.windup + t.active;
}

export function heroInvulnerable(p: PlayerState): boolean {
  return p.invulnerable || p.invulnTime > 0 || p.mode === 'down' || tuning.debug.godMode;
}

/** 'pending' = a remote player's hit waiting out their lag grace (see coop.ts). */
export type HeroHitResult = 'none' | 'hit' | 'blocked' | 'parried' | 'pending' | 'cleared';

const DEG = Math.PI / 180;

/** Is a point inside the hero's guard arc? Point-blank sources (a slam on top of you) count as in front. */
function guardCovers(p: PlayerState, x: number, z: number): boolean {
  const dx = x - p.x;
  const dz = z - p.z;
  if (Math.hypot(dx, dz) < 0.5) return true;
  const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw));
  return Math.abs(off) <= (tuning.guard.arcDeg * DEG) / 2;
}

/** A hit landed inside the parry window: no damage, the attacker staggers (the Warden takes poise damage). */
function parry(state: SimState, p: PlayerState, hit: HeroHit): void {
  const g = tuning.guard;
  p.parrySeq++;
  // A successful parry re-arms straight away, so a rhythm of parries is possible.
  p.guardRaisedAt = -1000;
  p.hitstop = Math.max(p.hitstop, g.parryHitstopMs / 1000);
  gainFlow(p, tuning.flow.perfectGain);
  if (slotted(p, 'counterstep') && p.dodgeCharges < tuning.dodge.charges) p.dodgeCharges++;
  const e = hit.enemyId !== undefined ? state.enemies.find((en) => en.id === hit.enemyId && isTargetable(en)) : undefined;
  if (e) {
    e.hitstop = Math.max(e.hitstop, g.parryHitstopMs / 1000);
    e.lastHitAt = state.time;
    if (e.armour) {
      // Armoured after a stagger (G1): the parry stops the blow, but the attack goes on.
    } else if (roleOf(e.kind) === 'boss') {
      e.poise -= g.parryWardenPoise;
      if (e.poise <= 0 && e.ai !== 'roar') staggerEnemy(state, e);
    } else if (e.ai !== 'stagger') {
      staggerEnemy(state, e);
    }
  }
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  state.events.push({ kind: 'parry', playerId: p.id, x: p.x + fx * 0.6, y: p.y + 1.2, z: p.z + fz * 0.6, enemyId: e ? e.id : -1 });
  holyPulse(state, p);
  if (e && hit.crown) catchCrown(state, p, e, hit);
}

/**
 * The Crown-catcher Buckler (K1, `docs/bosses.md` 2.4): a parry of the Hollow King's thrown crown sends
 * it back at him, the tank's answer to a crown that comes again and again while a Crownbearer
 * channels. It strikes him as hard as it would have struck the hero, `king.crownCatchMult` times, and
 * a crown still flying out turns home from where it was met. Decided where the parry is, on the server.
 */
function catchCrown(state: SimState, p: PlayerState, king: EnemyState, hit: HeroHit): void {
  const k = tuning.king;
  if (!p.mods.crownCatch || !tuning.bosses.signatureDrops) return;
  if (king.crown && !king.crown.back) {
    king.crown.back = true;
    king.crown.struck = [];
  }
  const dx = king.x - p.x;
  const dz = king.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  state.events.push({ kind: 'crownCaught', playerId: p.id, enemyId: king.id });
  damageEnemy(state, king, {
    attackerId: p.id,
    damage: hit.damage * k.crownCatchMult,
    poise: k.crownCatchPoise,
    knockback: 0,
    heavy: false,
    dirX: dx / d,
    dirZ: dz / d,
    x: king.x,
    y: king.y + 2.2,
    z: king.z,
    projectile: true,
  });
}

/**
 * Damage the hero. Light hits don't interrupt; heavy ones (brute and Warden)
 * break whatever the hero is doing and shove them (brief: "only heavy enemy
 * attacks interrupt the hero mid-chain"). A raised guard parries in its first
 * moments, then blocks light hits and breaks on heavy ones. Zero health puts
 * them down.
 */
/** A hero at zero health goes down: by a hit, or by lava (D6). */
export function knockDown(state: SimState, p: PlayerState): void {
  p.mode = 'down';
  p.downTime = tuning.combat.downMs / 1000;
  if (tuning.coop.bleedOut) p.bleed = tuning.coop.bleedOutMs / 1000;
  p.vx = 0;
  p.vz = 0;
  p.attackQueued = false;
  p.queuedAbility = -1;
  state.events.push({ kind: 'heroDown', playerId: p.id });
}

/** In the air and high enough over a low attack's ground (M1). Henchmen jump too, if they ever do. */
export function clearsLow(p: PlayerState, ground: number): boolean {
  // The Sweepbreaker Greaves (W1) clear it from lower, so a jump caught early still carries over.
  const less = p.mods.lowClear && tuning.bosses.signatureDrops ? tuning.warden.greavesClearLessM : 0;
  return tuning.jump.clearsLow && !p.grounded && p.y - ground >= Math.max(0, tuning.jump.clearHeight - less);
}

/**
 * A hit's damage type (B3) to spread into a `HeroHit`: nothing with `bosses.damageTypes` off, so a
 * pending hit's state and the slice's hashes stay as they were.
 */
export function typed(type: DamageType): { type?: DamageType } {
  return tuning.bosses.damageTypes ? { type } : {};
}

/**
 * Grubnose's Horn (G3b, Michael's A, 21 Nov), in the neck slot: the first `grubnose.hornCharges` charges
 * a floor that would stagger its wearer land without the stagger (the damage still lands). A floor is
 * its own room, so the count starts again with each.
 */
function hornTakes(p: PlayerState): boolean {
  if (!p.mods.hornCharges || !tuning.bosses.signatureDrops) return false;
  const used = p.hornUsed ?? 0;
  if (used >= tuning.grubnose.hornCharges) return false;
  p.hornUsed = used + 1;
  return true;
}

export function hurtHero(state: SimState, p: PlayerState, hit: HeroHit): HeroHitResult {
  if (heroInvulnerable(p)) {
    // A dodge that slips a hit is a perfect one (C2), paid once per dodge.
    if (p.flow && p.mode === 'dodge' && p.invulnerable && !p.flow.dodged) {
      p.flow.dodged = true;
      gainFlow(p, tuning.flow.perfectGain);
    }
    return 'none';
  }
  if (p.lagGrace > 0 && !hit.late) {
    state.pendingHits.push({ playerId: p.id, at: state.time, hit });
    return 'pending';
  }
  // A jump clears a low attack (M1), judged as the hit lands, after the lag grace, as a dodge is: the
  // player sees the slam land later than the server swung it, and their own hero ahead of it, so the
  // landing is the moment their screen showed. A hit that lands early because they rolled or raised a
  // guard is judged then too.
  if (hit.low !== undefined && clearsLow(p, hit.low)) {
    state.events.push({ kind: 'cleared', playerId: p.id, x: p.x, y: p.y, z: p.z, ground: hit.low });
    return 'cleared';
  }
  // The buckler's deflect (C5): while it is up, every hit is parried.
  if (p.mode === 'ability' && p.ability === 'deflect') {
    const t = abilityTiming('deflect');
    if (p.abilityTime >= t.windup && p.abilityTime < t.windup + t.active) {
      parry(state, p, hit);
      return 'parried';
    }
  }
  // The parrying dagger's riposte (the builds pass): a short parry, and the next blow after it crits.
  if (p.mode === 'ability' && p.ability === 'riposte') {
    const t = abilityTiming('riposte');
    if (p.abilityTime >= t.windup && p.abilityTime < t.windup + t.active) {
      parry(state, p, hit);
      p.riposteUntil = state.time + tuning.abilities.riposteWindowMs / 1000;
      return 'parried';
    }
  }
  // The tome's ward (C5): the next hit is absorbed whole.
  if (p.ward) {
    const ward = p.ward;
    if (state.time > ward.until) delete p.ward;
    else {
      ward.hits--;
      if (ward.hits <= 0) delete p.ward;
      state.events.push({ kind: 'block', playerId: p.id, x: p.x, y: p.y + 1.1, z: p.z, broke: false });
      return 'blocked';
    }
  }
  const g = tuning.guard;
  const dx = p.x - hit.fromX;
  const dz = p.z - hit.fromZ;
  const d = Math.hypot(dx, dz);
  const dirX = d > 1e-3 ? dx / d : -Math.sin(p.yaw);
  const dirZ = d > 1e-3 ? dz / d : -Math.cos(p.yaw);
  // A Paladin's consecrated ground (the builds pass) takes its share off before the guard does.
  let damage = hit.damage * damageTakenMult(p) * consecratedMult(state, p);
  // Bulwark's reduction (B8): a Paladin's few seconds after a perfect parry.
  if (p.bulwarkUntil !== undefined) {
    if (p.bulwarkUntil > state.time) damage *= 1 - tuning.specs.bulwarkReduction;
    else delete p.bulwarkUntil;
  }
  let heavy = !!hit.heavy;
  let push = hit.push ?? 0;
  let hurtMs = tuning.combat.heroHurtMs;
  if (p.mode === 'guard' && guardCovers(p, hit.fromX, hit.fromZ)) {
    // The tank's job (B6): a boss's blow taken on the guard, parried or blocked or broken through.
    const from = hit.enemyId !== undefined ? state.enemies.find((e) => e.id === hit.enemyId) : undefined;
    if (from && roleOf(from.kind) === 'boss') noteJob(state, p, 'tank', hit.damage);
    if (p.parryOpen && p.guardTime * 1000 <= parryWindowMs(p)) {
      parry(state, p, hit);
      return 'parried';
    }
    p.blockSeq++;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const at = { x: p.x + fx * 0.5, y: p.y + 1.1, z: p.z + fz * 0.5 };
    const stance = inStance(p);
    const charger = hit.stopsOnGuard && from && !from.armour && isTargetable(from) ? from : undefined;
    if (heavy && charger) {
      // Grubnose's Pig (G1b) runs into a guard: it holds as a stance does, and the Pig is stopped dead.
      damage *= g.heavyBlockDamageFrac;
      p.vx = dirX * g.blockPushM * tuning.combat.knockbackFriction;
      p.vz = dirZ * g.blockPushM * tuning.combat.knockbackFriction;
      state.events.push({ kind: 'block', playerId: p.id, ...at, broke: false });
      staggerEnemy(state, charger);
      p.hp = Math.max(0, p.hp - damage);
      if (p.hp > 0) return 'blocked';
      heavy = false;
    } else if (heavy && (guardHoldsHeavy(p) || stance)) {
      // A Paladin's guard holds against a heavy (Bulwark): the heavy's chip, no break, no stumble.
      // A shield's stance (B8) holds too, but the heavy drives the tank back a step.
      damage *= stance ? g.stanceHeavyDamageFrac : g.heavyBlockDamageFrac;
      const pushM = stance ? Math.max(g.stancePushM, g.blockPushM) : g.blockPushM;
      p.vx = dirX * pushM * tuning.combat.knockbackFriction;
      p.vz = dirZ * pushM * tuning.combat.knockbackFriction;
      state.events.push({ kind: 'block', playerId: p.id, ...at, broke: false });
      p.hp = Math.max(0, p.hp - damage);
      if (p.hp > 0) return 'blocked';
      heavy = false;
    } else if (!heavy) {
      // Blocked: chip damage and a small shove, the guard holds.
      damage *= g.blockDamageFrac;
      if (slotted(p, 'bulwark')) damage *= tuning.champion.bulwarkChipMult;
      p.vx = dirX * g.blockPushM * tuning.combat.knockbackFriction;
      p.vz = dirZ * g.blockPushM * tuning.combat.knockbackFriction;
      state.events.push({ kind: 'block', playerId: p.id, ...at, broke: false });
      p.hp = Math.max(0, p.hp - damage);
      if (p.hp > 0) return 'blocked';
    } else {
      // Heavy hits break the guard: less damage, a longer stumble.
      damage *= g.heavyBlockDamageFrac;
      hurtMs = g.guardBreakMs;
      push *= 0.6;
      state.events.push({ kind: 'block', playerId: p.id, ...at, broke: true });
    }
  }
  // Worn armour (T5b) takes its share off; the slice's heroes carry none.
  if (p.mods.armour) damage *= 1 - p.mods.armour;
  // A signature piece against this hit's type (B6), once however many are worn.
  if (resists(p, hit)) damage *= 1 - tuning.bosses.resist;
  // A Whirlwind's spin (C6) takes a share of the hit and keeps spinning: a risk in a crowd, not a punishment.
  if (spinning(p)) {
    damage *= tuning.abilities.whirlwindDamageTaken;
    heavy = false;
  }
  // Flow III (C2): a heavy hit lands but does not interrupt; any hit taken costs a tier.
  if (p.flow && heavy && flowArmoured(p)) heavy = false;
  if (heavy && hit.charge && hornTakes(p)) heavy = false;
  if (p.flow) loseFlowTier(p);
  if (p.hp > 0) p.hp = Math.max(0, p.hp - damage);
  state.events.push({ kind: 'heroHurt', playerId: p.id, damage, x: p.x, z: p.z, heavy, ...(hit.type ? { type: hit.type } : {}) });
  if (p.hp <= 0) knockDown(state, p);
  else if (heavy) {
    p.mode = 'hurt';
    p.hurtTime = hurtMs / 1000;
    p.attackQueued = false;
    p.queuedAbility = -1;
    p.invulnerable = false;
    p.vx = 0;
    p.vz = 0;
    const v = push * tuning.combat.knockbackFriction;
    p.kbx = dirX * v;
    p.kbz = dirZ * v;
  }
  // The Warrens' twist (E1i): a Goblin Cutter's cut that lands takes a share of the party's coin.
  pilferOn(state, p, hit.enemyId);
  return 'hit';
}

/** Deterministic random number in [0, 1) (mulberry32: one 32-bit state, so it serializes). */
export function nextRandom(state: SimState): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** How much farther a blunt family launches a corpse (K1: the blunt weapons' own). */
function launchMult(family: WeaponFamily | undefined): number {
  const l = tuning.launch;
  return family === 'warhammer' ? l.warhammerMult : family === 'mace' ? l.maceMult : 1;
}

/** Whether a hero stands in the cone behind an enemy (opposite its facing), `families.daggersBackstabArcDeg` wide. */
export function fromBehind(e: EnemyState, hero: PlayerState): boolean {
  const dx = hero.x - e.x;
  const dz = hero.z - e.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  const along = (dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)) / d;
  return along <= -Math.cos(((tuning.families.daggersBackstabArcDeg / 2) * Math.PI) / 180);
}
