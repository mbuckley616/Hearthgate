import { FAMILY_STYLE, comboHit, familyHit, stringHit, tuning, type WeaponFamily, type ComboHit } from '../config/tuning';
import { championArmour, championCooldown, championRecharge, championRecovery, championSpeed } from './champion';
import type { PlayerState } from './types';

/**
 * What a hero's attacks, guard, roll, speed and cooldowns come to from gear, signatures and the
 * champion perks. The talent board that once added its ranks here is gone (the progression cut's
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

/** The share added to stamina's regen by gear and the champion perks (once a dodge charge's recharge). */
export function dodgeRechargeCut(p: PlayerState): number {
  return p.mods.dodgeRecharge + championRecharge(p);
}

/**
 * When a roll's tail may be cut short (D9; Michael, 28 Oct): Light step brings it
 * sooner, never under dodge.cancelFloorMs. With neither it is cancelAfterMs to the bit.
 */
export function dodgeCancelMs(p: PlayerState): number {
  const dg = tuning.dodge;
  const cut = championRecovery(p);
  return cut > 0 ? Math.max(Math.min(dg.cancelFloorMs, dg.cancelAfterMs), dg.cancelAfterMs - cut) : dg.cancelAfterMs;
}

export function damageTakenMult(p: PlayerState): number {
  return Math.max(0.2, 1 - championArmour(p));
}

export function moveSpeedMult(p: PlayerState): number {
  const base = 1 + championSpeed(p);
  // Chill (E1d) takes its share off whatever the hero's speed is.
  return p.chill !== undefined ? base * (1 - tuning.chill.slow) : base;
}

/** Cooldown multiplier from gear and the champion perks. */
export function cooldownMult(p: PlayerState): number {
  return Math.max(0.2, 1 - p.mods.cooldowns - championCooldown(p));
}
