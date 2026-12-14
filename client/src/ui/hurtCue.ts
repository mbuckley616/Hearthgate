import type { SimEvent } from '@hearthgate/shared/sim/types';

/**
 * What the local player's browser plays for a hurt (Michael, Playtests tab, 7 Dec, `?jump=ember-lake`:
 * "There should also be a sound effect / visual cue when you take lava damage."): a blow's red flash
 * and thud, or lava's burn, which has its own sizzle, an orange glow at the screen's edge, sparks and
 * smoke at the feet, and "Burning" said once as the hero steps in. Another player's hurt plays nothing.
 */
export type HurtCue = 'hurt' | 'burn';

export function hurtCue(ev: SimEvent, localId: string | undefined): HurtCue | null {
  if (ev.kind !== 'heroHurt' || localId === undefined || ev.playerId !== localId) return null;
  return ev.burn ? 'burn' : 'hurt';
}

/** The burn's glow left from the last pulse, under which a new pulse does not say "Burning" again. */
export const BURN_WORDS_BELOW = 0.05;
/** How fast the burn's glow fades a second (a pulse every `lava.tickS`, 0.5 s, keeps it lit while standing in). */
export const BURN_FADE_PER_S = 2.2;

/** The burn's glow after `dt` seconds with `pulse` true on a frame a burn landed; and whether to say "Burning". */
export function burnGlow(glow: number, pulse: boolean, dt: number): { glow: number; words: boolean } {
  const faded = glow * Math.exp(-BURN_FADE_PER_S * dt);
  if (!pulse) return { glow: faded, words: false };
  return { glow: 1, words: faded < BURN_WORDS_BELOW };
}
