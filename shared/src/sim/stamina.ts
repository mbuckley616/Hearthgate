import { tuning } from '../config/tuning';
import { heroLevel } from './gear';
import { dodgeRechargeCut } from './talents';
import type { PlayerState } from './types';

/**
 * Stamina (`docs/progression.md`, "The three bars"): the green bar. The dodge, a moving sprint, a
 * heavy and a blocked hit spend it; it comes back at `stamina.regenPerS` once nothing has been spent
 * for `stamina.regenDelayMs`. Emptied, the hero is out (`staminaOut`) until `emptyRecoverFrac` of the
 * bar is back: no dodge, sprint or heavy till then, so rolling forever is not possible. Plain state
 * stepped in `stepPlayer`, so prediction and the host agree as they do on cooldowns.
 */

/** Seconds; above `stamina.regenDelayMs`'s slider. */
export const IDLE_CAP = 5;

/** The bar's length. One hero level grows it (the progression cut's fourth item); today the tuning's. */
export function staminaMax(p: PlayerState): number {
  return tuning.stamina.max + tuning.progression.staminaPerLevel * (heroLevel(p) - 1);
}

/** Whether a dodge, sprint or heavy may start: something left and not run out. */
export function staminaReady(p: PlayerState): boolean {
  return !p.staminaOut && p.stamina > 0;
}

/** Spend `cost`; what the bar cannot pay is forgiven, and emptying it runs the hero out. */
export function spendStamina(p: PlayerState, cost: number): void {
  if (cost <= 0) return;
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaIdle = 0;
  if (p.stamina <= 0) p.staminaOut = true;
}

/**
 * One tick of regen. The gear and talents that once brought dodge charges back sooner (a cape's
 * `dodgeRecharge`, Second wind) now speed the bar's refill by that share, until the cut's Removal
 * item retires them.
 */
export function stepStamina(p: PlayerState, dt: number): void {
  const st = tuning.stamina;
  const max = staminaMax(p);
  // A full bar has nothing to wait for: held at the cap, so a rested hero's row sends it as nil and
  // two hosts that let a hero in a few ticks apart still hash the same (`tests/two-hosts.ts`).
  p.staminaIdle = p.stamina >= max ? IDLE_CAP : Math.min(IDLE_CAP, p.staminaIdle + dt);
  if (p.stamina < max && p.staminaIdle * 1000 >= st.regenDelayMs) {
    const speed = 1 + dodgeRechargeCut(p);
    p.stamina = Math.min(max, p.stamina + st.regenPerS * speed * dt);
  }
  if (p.stamina > max) p.stamina = max;
  if (p.staminaOut && p.stamina >= max * st.emptyRecoverFrac) p.staminaOut = false;
}
