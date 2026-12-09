import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { readLoadout } from '../net/validate';
import { beltMaxAt, potencyAt } from './alchemy';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { magickaMax } from './magicka';
import { drinkBluePotion, drinkPotion } from './smash';
import { createSimState } from './world';

const world = buildWorld(arena);
const base = (): Loadout => ({ name: 'Ann', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 });

describe("Mossford's Alchemist (towns 5): a longer belt and stronger potions, from the player's own world", () => {
  it('none, or a plot, is the belt as it always was; each tier adds potency, every second tier a space', () => {
    const max = tuning.loop.potionMax;
    expect(beltMaxAt(undefined)).toBe(max);
    expect(beltMaxAt(0)).toBe(max);
    expect(beltMaxAt(1)).toBe(max);
    expect(beltMaxAt(2)).toBe(max + 1);
    expect(beltMaxAt(4)).toBe(max + 2);
    expect(beltMaxAt(99)).toBe(max + 2);
    expect(potencyAt(0)).toBe(1);
    expect(potencyAt(2)).toBeCloseTo(1.2);
    expect(potencyAt(4)).toBeCloseTo(1.4);
  });

  it("the server takes the tier for shape and bounds only, and a belt only as long as that tier's", () => {
    const max = tuning.loop.potionMax;
    expect(readLoadout({ ...base(), potions: 9 })?.potions).toBe(max);
    const four = readLoadout({ ...base(), alchemy: 4, potions: 9, bluePotions: 9 });
    expect(four?.alchemy).toBe(4);
    expect(four?.potions).toBe(max + 2);
    expect(four?.bluePotions).toBe(max + 2);
    expect(readLoadout({ ...base(), alchemy: 0 })?.alchemy).toBeUndefined();
    expect(readLoadout({ ...base(), alchemy: tuning.village.maxTier + 1 })).toBeNull();
    expect(readLoadout({ ...base(), alchemy: 1.5 })).toBeNull();
    expect(readLoadout({ ...base(), alchemy: -1 })).toBeNull();
    expect(readLoadout({ ...base(), alchemy: '4' })).toBeNull();
  });

  it('a hero joins with the longer belt, and a red or blue potion gives that much more', () => {
    const s = createSimState(arena, [], world);
    const plain = addPlayer(s, world, 'a', { ...base(), potions: 9 }, true);
    const brewed = addPlayer(s, world, 'b', { ...base(), alchemy: 2, potions: 9, bluePotions: 9 }, true);
    expect(plain.potions).toBe(tuning.loop.potionMax);
    expect(brewed.alchemy).toBe(2);
    expect(brewed.potions).toBe(tuning.loop.potionMax + 1);
    for (const p of [plain, brewed]) {
      p.hp = 10;
      p.potionCooldown = 0;
      drinkPotion(s, p);
    }
    expect(plain.hp).toBeCloseTo(10 + plain.maxHp * tuning.loop.potionHeal);
    expect(brewed.hp).toBeCloseTo(10 + brewed.maxHp * tuning.loop.potionHeal * 1.2);
    brewed.magicka = 0;
    brewed.potionCooldown = 0;
    const before = brewed.magicka;
    drinkBluePotion(s, brewed);
    expect(brewed.magicka - before).toBeCloseTo(Math.min(magickaMax(brewed), magickaMax(brewed) * tuning.loop.bluePotionRestore * 1.2));
    expect(brewed.bluePotions).toBe(tuning.loop.potionMax);
  });
});
