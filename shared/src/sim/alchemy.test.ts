import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { readLoadout, readToHost } from '../net/validate';
import { buildsHere, readVillageSave, tierGives } from '../game/villageSave';
import { emptyWorld, villageOf, withVillage } from '../game/worldSave';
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

describe("the Alchemist as Mossford's building (towns 5)", () => {
  it('a save names its tier once raised, bounded; a plot is absent', () => {
    const base = { id: 'w', lumber: 0, stone: 0 };
    expect(readVillageSave({ ...base, tiers: { shrine: 1, alchemist: 2 } })?.tiers.alchemist).toBe(2);
    expect(readVillageSave({ ...base, tiers: { shrine: 1, alchemist: 0 } })?.tiers.alchemist).toBeUndefined();
    expect(readVillageSave({ ...base, tiers: { shrine: 1, alchemist: tuning.village.maxTier + 1 } })).toBeNull();
    expect(readVillageSave({ ...base, tiers: { shrine: 1, forge: 1 } })).toBeNull();
  });

  it('is built only in Mossford, and says what it gives', () => {
    expect(buildsHere('alchemist', 'mossford')).toBe(true);
    expect(buildsHere('alchemist', undefined)).toBe(false);
    expect(buildsHere('store', 'mossford')).toBe(true);
    expect(readToHost({ k: 'upgrade', building: 'alchemist', coin: 5 })).toEqual({ k: 'upgrade', building: 'alchemist', coin: 5 });
    expect(tierGives('alchemist', 2)).toContain('20% stronger');
    expect(tierGives('alchemist', 2)).toContain(`a belt of ${tuning.loop.potionMax + 1}`);
  });

  it("the world keeps Mossford's tier, and sends it with Mossford's save", () => {
    const w = withVillage(emptyWorld('w'), { id: 'w', lumber: 0, stone: 0, town: 'mossford', tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0, alchemist: 3 } });
    expect(w.towns.mossford?.tiers.alchemist).toBe(3);
    expect(villageOf(w, 'mossford').tiers.alchemist).toBe(3);
    expect(villageOf(w).tiers.alchemist).toBeUndefined();
  });
});
