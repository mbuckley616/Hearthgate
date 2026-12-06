import { tuning, type AbilityKind } from '../config/tuning';
import { heroLevel } from './gear';
import type { PlayerState } from './types';

/**
 * Magicka (`docs/progression.md`, "The three bars"): the blue bar. Every ability, the off-hand's
 * too, costs `magicka.<kind>Cost` as it starts, and an ability the bar cannot pay is refused in
 * `abilityReady`, which the host and prediction both ask, so both refuse alike. It comes back at
 * `magicka.regenPerS`, always. Plain state stepped in `stepPlayer`.
 */

/** The bar's length: the tuning's, and `progression.magickaPerLevel` for each hero level past the first. */
export function magickaMax(p: PlayerState): number {
  return tuning.magicka.max + tuning.progression.magickaPerLevel * (heroLevel(p) - 1);
}

export function magickaCost(kind: AbilityKind): number {
  return (tuning.magicka as unknown as Record<string, number>)[`${kind}Cost`] ?? 0;
}

export function canPayMagicka(p: PlayerState, kind: AbilityKind): boolean {
  return p.magicka >= magickaCost(kind) - 1e-9;
}

export function spendMagicka(p: PlayerState, kind: AbilityKind): void {
  p.magicka = Math.max(0, p.magicka - magickaCost(kind));
}

export function stepMagicka(p: PlayerState, dt: number): void {
  const max = magickaMax(p);
  p.magicka = Math.min(max, p.magicka + tuning.magicka.regenPerS * dt);
}
