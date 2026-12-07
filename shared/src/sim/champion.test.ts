import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { readLoadout } from '../net/validate';
import { championPointsEarned, championXpFor } from './champion';
import { grantXp } from './combat';
import { addPlayer, type Loadout } from './coop';
import { emptyMods, xpForLevel } from './gear';
import { createSimState } from './world';

const world = buildWorld(arena);
const loadout = (): Loadout => ({ name: 'p', xp: { sword: xpForLevel(50), bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 });

describe('champion points, removed (the removal item)', () => {
  it("still prices an old save's points, for their refund as coin", () => {
    expect(championXpFor(1)).toBe(20000);
    expect(championXpFor(2)).toBe(40250);
    expect(championPointsEarned(19999)).toBe(0);
    expect(championPointsEarned(20000)).toBe(1);
    expect(championPointsEarned(40249)).toBe(1);
    expect(championPointsEarned(40250)).toBe(2);
    for (const n of [7, 60, 500, 4000]) {
      expect(championPointsEarned(championXpFor(n))).toBe(n);
      expect(championPointsEarned(championXpFor(n) - 1)).toBe(n - 1);
    }
  });

  it("passes an old page's champion points by, and never banks or announces any", () => {
    const old = { ...loadout(), champion: { xp: championXpFor(60), ranks: { precision: 15, vitality: 10 }, slots: ['teamwork'] } };
    const read = readLoadout(old);
    expect(read).not.toBeNull();
    expect('champion' in read!).toBe(false);
    expect(read!.maxHp).toBe(100);
    const s = createSimState(arena, [], world);
    const p = addPlayer(s, world, 'p1', read!, true);
    expect(p.maxHp).toBe(addPlayer(createSimState(arena, [], world), world, 'p1', loadout(), true).maxHp);
    grantXp(s, p, 'sword', 25000);
    expect('champion' in p).toBe(false);
    expect(s.events.some((e) => (e.kind as string) === 'championPoint')).toBe(false);
  });
});
