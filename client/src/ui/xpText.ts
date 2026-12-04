import { levelFor, maxLevel, xpForLevel } from '@hearthgate/shared/sim/gear';

/**
 * Progress to the next level, in numbers (Michael, 4 Dec: "view your progress towards next level in
 * the 'your hero' menu, and view that for each henchman as well"): XP into this level against what
 * the level needs. A henchman held at the Tavern's cap says so instead.
 */
export function xpToNext(xp: number, cap = maxLevel()): string {
  const level = levelFor(xp);
  if (level >= maxLevel()) return 'Max level';
  if (level >= cap) return `Held at level ${cap} by the Tavern`;
  const from = xpForLevel(level);
  const into = Math.max(0, Math.floor(xp) - from);
  const need = xpForLevel(level + 1) - from;
  return `${into.toLocaleString('en-US')} / ${need.toLocaleString('en-US')} XP to level ${level + 1}`;
}
