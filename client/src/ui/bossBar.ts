import { tuning, type EnemyKind } from '@hearthgate/shared/config/tuning';
import type { SimState } from '@hearthgate/shared/sim/types';

/**
 * The boss bar's notches (menus 8; the lost telling "a new phase"): one at each share of health where the
 * boss turns to its next phase, so a player sees how many are left. The Warden's slice roar is one, at
 * half; every boss with three phases has two. A kind with no phases (a crowned guard's bar) has none.
 */
export function bossPhaseMarks(kind: EnemyKind): number[] {
  if (!tuning.look.bossBarIcons) return [];
  switch (kind) {
    case 'warden':
      return tuning.warden.threePhases ? [tuning.warden.phase2At, tuning.warden.phase3At] : [0.5];
    case 'king':
      return [tuning.king.phase2At, tuning.king.phase3At];
    case 'gravehand':
      return [tuning.gravehand.phase2At, tuning.gravehand.phase3At];
    case 'grubnose':
      return [tuning.grubnose.phase2At, tuning.grubnose.phase3At];
    case 'mason':
      return [tuning.mason.phase2At, tuning.mason.phase3At];
    default:
      return [];
  }
}

/**
 * The Wardstones standing while the Mason is Bound (menus 8: "Bound: break the Wardstones" becomes the
 * stones' icon with a count beside the bar). Zero when none stand, or with the switch off.
 */
export function wardstonesStanding(sim: Pick<SimState, 'enemies'>): number {
  if (!tuning.look.bossBarIcons) return 0;
  let n = 0;
  for (const e of sim.enemies) if (e.kind === 'wardstone' && e.ai !== 'dead') n++;
  return n;
}
