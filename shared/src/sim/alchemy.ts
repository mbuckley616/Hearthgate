import { tuning } from '../config/tuning';
import type { PlayerState } from './types';

/**
 * Mossford's Alchemist (towns 5): its tier, from the player's own world as the loadout brings it
 * (`Loadout.alchemy`, checked for bounds as the rest of the save is), makes the belt longer and red
 * and blue potions stronger wherever the hero goes. The tier is the player's, as the hero is, so a
 * friend's Alchemist never fills your belt. Absent or 0 (a plot, or no Mossford yet) is the belt as it
 * always was.
 */

const tierOf = (t: number | undefined): number => Math.max(0, Math.min(tuning.village.maxTier, Math.trunc(t ?? 0)));

/** How many of each colour a belt holds at this Alchemist tier. */
export function beltMaxAt(tier: number | undefined): number {
  return tuning.loop.potionMax + Math.floor(tierOf(tier) / Math.max(1, tuning.village.alchemistBeltEvery));
}

/** How many of each colour this hero's belt holds. */
export const beltMax = (p: Pick<PlayerState, 'alchemy'>): number => beltMaxAt(p.alchemy);

/** What a potion gives at this Alchemist tier, as a multiple of the base heal or restore. */
export function potencyAt(tier: number | undefined): number {
  return 1 + tierOf(tier) * tuning.village.alchemistPotencyPerTier;
}

export const potency = (p: Pick<PlayerState, 'alchemy'>): number => potencyAt(p.alchemy);
