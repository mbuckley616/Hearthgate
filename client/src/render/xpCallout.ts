/**
 * What the local player earned from each enemy, for the "+N XP" over it as it falls (Michael, 4 Dec:
 * "XP callouts when we defeat enemies... show the player that they are progressing"). The sim grants
 * XP a point of damage (`progression.xpPerDamage`, the overkill not counted), so the browser adds up
 * its own hits on each enemy, capped at the enemy's health, and says the sum when it dies.
 */
export class XpCallouts {
  private dealt = new Map<number, number>();

  /** A hit landed; returns the XP to call out when it was the killing blow and the player took part, else 0. */
  hit(enemyId: number, mine: boolean, damage: number, killed: boolean, maxHp: number, xpPerDamage: number): number {
    const had = this.dealt.get(enemyId) ?? 0;
    const dealt = mine ? Math.min(maxHp, had + Math.max(0, damage)) : had;
    if (!killed) {
      if (dealt > 0) this.dealt.set(enemyId, dealt);
      return 0;
    }
    this.dealt.delete(enemyId);
    return Math.round(dealt * xpPerDamage);
  }

  /** A new room or floor: ids may be reused. */
  clear(): void {
    this.dealt.clear();
  }
}
