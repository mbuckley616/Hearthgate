import { tuning } from '@hearthgate/shared/config/tuning';
import type { EnemyState, SimEvent } from '@hearthgate/shared/sim/types';

/**
 * Grubnose's loot pile pays his Nest Slingers (G2b; menus 8, the lost telling "his loot pile pays them:
 * smash it"): each Slinger the pile raises gets coins spilling from the pile to where it stands, so the
 * link is seen. Read from the events alone: a Slinger rising while a pile stands that did not rise with it
 * (the horn raises the pile and its first adds together, and those the pile did not pay for).
 */
export function pileSpills(events: readonly SimEvent[], enemies: readonly EnemyState[]): { from: EnemyState; x: number; y: number; z: number }[] {
  if (!tuning.look.pileSpill) return [];
  const out: { from: EnemyState; x: number; y: number; z: number }[] = [];
  const rose = new Set<number>();
  for (const ev of events) if (ev.kind === 'enemyRose') rose.add(ev.enemyId);
  const pile = enemies.find((e) => e.kind === 'lootPile' && e.ai !== 'dead' && !rose.has(e.id));
  if (!pile) return out;
  for (const ev of events) {
    if (ev.kind !== 'enemyRose') continue;
    const e = enemies.find((o) => o.id === ev.enemyId);
    if (e?.kind === 'nestSlinger') out.push({ from: pile, x: ev.x, y: e.y, z: ev.z });
  }
  return out;
}

/** How many coins a spill throws, how long each flies, and how high its arc rises, in metres. */
export const SPILL_COINS = 14;
export const SPILL_FLIGHT_S = 0.8;
export const SPILL_ARC_M = 2.2;
