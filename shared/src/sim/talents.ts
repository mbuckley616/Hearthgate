import { FAMILY_STYLE, comboHit, familyHit, stringHit, tuning, type WeaponFamily, type ComboHit } from '../config/tuning';
import type { PlayerState } from './types';

/**
 * What a hero's attacks, guard, roll, speed and cooldowns come to from gear and signatures. The
 * talent board and the champion perks that once added their ranks here are gone (the progression cut's
 * removal); the file keeps its name so the many imports of `heroHit` stay put.
 */

export function attackSpeed(p: PlayerState): number {
  return 1 + (focused(p) ? tuning.abilities.focusSpeed : 0) + castSpeedBonus(p);
}

/** A quick-casting signature weapon (B6): its chain and its abilities' windups run faster. */
export function castSpeedBonus(p: PlayerState): number {
  return p.mods.castSpeed ? tuning.bosses.castSpeed : 0;
}

/** Under the focus orb's Focus with a magic weapon in hand: casts come faster and hit harder. */
export function focused(p: PlayerState): boolean {
  return (p.focusTime ?? 0) > 0 && p.style === 'staff';
}

/** The weapon family the hero fights with (C5), if the one in hand is not its style's first. */
export function familyOf(p: PlayerState): WeaponFamily | undefined {
  const f = p.mods.family;
  return f && FAMILY_STYLE[f] === p.style ? f : undefined;
}

/** The current hero's chain hit i, sped up by haste. */
export function heroHit(p: PlayerState, i: number): ComboHit {
  // A string move (C1) stands in for the chain step it borrows.
  const family = familyOf(p);
  if (p.attackMove) return stringHit(p.style, p.attackMove, attackSpeed(p), p.attackCharge ?? 1, family);
  // A weapon family (C5) has its own chain; attackHit is the borrowed pose, attackStep the step.
  if (family) return familyHit(family, p.attackStep ?? 0, attackSpeed(p));
  return comboHit(p.style, i, attackSpeed(p));
}

/** The share added to stamina's regen by gear (once a dodge charge's recharge). */
export function dodgeRechargeCut(p: PlayerState): number {
  return p.mods.dodgeRecharge;
}

/** When a roll's tail may be cut short (D9; Michael, 28 Oct). Light step, which brought it sooner, went with the champion perks. */
export function dodgeCancelMs(_p: PlayerState): number {
  return tuning.dodge.cancelAfterMs;
}

export function damageTakenMult(_p: PlayerState): number {
  return 1;
}

export function moveSpeedMult(p: PlayerState): number {
  // Rooted (towns 6): the feet are held, so no walking at all.
  if (p.rooted !== undefined) return 0;
  // Chill (E1d) takes its share off the hero's speed.
  return p.chill !== undefined ? 1 - tuning.chill.slow : 1;
}

/** Cooldown multiplier from gear. */
export function cooldownMult(p: PlayerState): number {
  return Math.max(0.2, 1 - p.mods.cooldowns);
}
