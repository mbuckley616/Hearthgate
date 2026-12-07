import { tuning } from '../config/tuning';

/**
 * Champion points are gone (the progression cut's removal item; the progression note: "points
 * already earned are refunded as coin"). What is left counts an old save's points from its banked
 * XP, so the browser can pay them back once as it loads (`Profile.refundChampion`).
 */

/** XP that bought the first n points: each cost pointXp, plus pointXpGrowth more than the one before. */
export function championXpFor(n: number): number {
  const c = tuning.champion;
  return n * c.pointXp + (c.pointXpGrowth * n * (n - 1)) / 2;
}

/** Points earned by this much banked XP. */
export function championPointsEarned(xp: number): number {
  const c = tuning.champion;
  if (xp <= 0 || c.pointXp <= 0) return 0;
  // Solve the cost's quadratic, then settle on whole points either side of rounding.
  const g = c.pointXpGrowth;
  let n = g > 0 ? Math.floor((-(c.pointXp - g / 2) + Math.sqrt((c.pointXp - g / 2) ** 2 + 2 * g * xp)) / g) : Math.floor(xp / c.pointXp);
  while (n > 0 && championXpFor(n) > xp) n--;
  while (championXpFor(n + 1) <= xp) n++;
  return n;
}
