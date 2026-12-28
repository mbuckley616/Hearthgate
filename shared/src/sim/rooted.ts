import { tuning } from '../config/tuning';
import type { PlayerState, SimState } from './types';

/**
 * Root a hero (towns 6, the Druid Ruins' twist; Michael's A, 14 Dec): the server's call, from a Rooted
 * Cultist's vine circle landing. The feet stop where they stand, so a run does not slide on through
 * the root; a second root restarts the clock rather than stacking, as Chill does. A hero in the air is
 * not held: the vines grip the ground.
 */
export function rootHero(state: SimState, p: PlayerState): void {
  if (p.mode === 'down' || p.held || !p.grounded || tuning.rooted.durationS <= 0) return;
  p.rooted = tuning.rooted.durationS * (p.mods.rootBreak ? tuning.rooted.rootbreakerScale : 1);
  p.vx = 0;
  p.vz = 0;
  state.events.push({ kind: 'rooted', playerId: p.id, x: p.x, z: p.z });
}
