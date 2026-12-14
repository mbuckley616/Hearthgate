import { tuning } from '../config/tuning';
import type { EnemyState, SimState } from './types';

/**
 * The Briar Heart's bark (towns 6; `docs/bosses.md` 2.6): tanky by rule, as the Mason is Bound. Its
 * bark is closed and every hit lands at `briarHeart.barkTaken`, except while it stands open after a
 * Thorn lash string (`barkOpenUntil`), when it lands at `barkOpenTaken`. 1 for any other enemy.
 */
export function barkMult(state: Pick<SimState, 'time'>, e: Pick<EnemyState, 'kind' | 'barkOpenUntil'>): number {
  if (e.kind !== 'briarHeart') return 1;
  const b = tuning.briarHeart;
  return barkOpen(state, e) ? b.barkOpenTaken : b.barkTaken;
}

/** Is the Heart's bark open now (after a lash string, for `barkOpenMs`)? */
export function barkOpen(state: Pick<SimState, 'time'>, e: Pick<EnemyState, 'barkOpenUntil'>): boolean {
  return e.barkOpenUntil !== undefined && state.time < e.barkOpenUntil;
}
