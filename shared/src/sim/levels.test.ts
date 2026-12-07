import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { readLoadout } from '../net/validate';
import { styleDamageBonus } from './combat';
import { addPlayer } from './coop';
import { emptyMods, levelFor, levelUnlock, maxLevel, xpForLevel } from './gear';
import { createSimState } from './world';

const world = buildWorld(arena);

describe('levels to 50, with the talent board gone (the progression cut)', () => {
  it('runs levels to 50, the slice’s early levels where they were', () => {
    expect(maxLevel()).toBe(50);
    expect(levelFor(xpForLevel(50))).toBe(50);
    expect(levelFor(xpForLevel(50) - 1)).toBe(49);
    expect([2, 3, 4, 5].map(xpForLevel)).toEqual([400, 2000, 4500, 8000]);
  });

  it('names what a level unlocks, and no talent rows', () => {
    expect(levelUnlock(4)).toBe('Combo step 5');
    expect(levelUnlock(10)).toBeUndefined();
    expect(levelUnlock(25)).toBe('Weapon glow');
    expect(levelUnlock(50)).toBe('Gold glow');
    expect(levelUnlock(11)).toBeUndefined();
  });

  it('gives a level no damage of its own: gear and the champion perks do', () => {
    const s = createSimState(arena, [], world);
    const p = addPlayer(s, world, 'p1', { name: 'p', xp: { sword: xpForLevel(50), bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 }, true);
    expect(styleDamageBonus(p, 'sword')).toBe(0);
  });

  it('reads an old page’s loadout with a board on it, the board passed by', () => {
    const old = { name: 'Ann', xp: { sword: xpForLevel(12), bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100, talents: { sword: { might: 7, haste: 5 }, bow: {}, staff: {} } };
    const read = readLoadout(old);
    expect(read).not.toBeNull();
    expect(read && 'talents' in read).toBe(false);
  });
});
