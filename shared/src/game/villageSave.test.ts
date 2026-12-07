import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { PROTOCOL_VERSION } from '../net/protocol';
import { readToHost } from '../net/validate';
import { emptyMods } from '../sim/gear';
import { applyUpgrade, buildingLook, emptyVillage, readVillageSave, tierGives, upgradeCost, upgradeProblem, villageView, type VillageSave } from './villageSave';

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const save = { ...emptyVillage('abc123'), lumber: 40, stone: 12, tiers: { shrine: 2, store: 1, storehouse: 1, tavern: 3 } };

describe('the village save (P2)', () => {
  it('takes a save within bounds, filling a missing tier with the first', () => {
    expect(readVillageSave(save)).toEqual(save);
    expect(readVillageSave({ ...save, tiers: { shrine: 2 } })?.tiers).toEqual({ shrine: 2, store: 1, storehouse: 1, tavern: 1 });
  });

  it('refuses a save no village could have', () => {
    expect(readVillageSave({ ...save, id: '' })).toBeNull();
    expect(readVillageSave({ ...save, id: 'a b' })).toBeNull();
    expect(readVillageSave({ ...save, lumber: -1 })).toBeNull();
    expect(readVillageSave({ ...save, stone: 1.5 })).toBeNull();
    expect(readVillageSave({ ...save, lumber: 1e9 })).toBeNull();
    expect(readVillageSave({ ...save, tiers: { ...save.tiers, shrine: tuning.village.maxTier + 1 } })).toBeNull();
    expect(readVillageSave({ ...save, tiers: { ...save.tiers, shrine: 0 } })).toBeNull();
    expect(readVillageSave({ ...save, tiers: { ...save.tiers, forge: 1 } })).toBeNull();
    expect(readVillageSave(null)).toBeNull();
  });

  it('rides on a hello, which a bad one refuses whole; the view leaves the id behind', () => {
    const hello = { k: 'hello', version: PROTOCOL_VERSION, loadout };
    expect(readToHost({ ...hello, village: save })).toEqual({ ...hello, village: save });
    expect(readToHost(hello)).toEqual(hello);
    expect(readToHost({ ...hello, village: { ...save, lumber: -5 } })).toBeNull();
    expect('id' in villageView(save)).toBe(false);
  });
});

describe('raising a building (P4)', () => {
  const v = tuning.village;

  it('costs tier 2 the base price and each tier after upgradeGrowth more', () => {
    expect(upgradeCost(2)).toEqual({ lumber: v.upgradeLumber, stone: v.upgradeStone, coin: v.upgradeCoin });
    expect(upgradeCost(3).lumber).toBe(Math.round(v.upgradeLumber * v.upgradeGrowth));
    expect(upgradeCost(4).coin).toBe(Math.round(v.upgradeCoin * v.upgradeGrowth ** 2));
  });

  it('says what is missing, pays lumber and stone, and stops at the top tier', () => {
    const rich = { ...emptyVillage('x'), tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 }, lumber: 1000, stone: 1000 };
    expect(upgradeProblem(villageView(rich), 'store', 0)).toBe(`${v.upgradeCoin} more coin`);
    expect(upgradeProblem({ ...villageView(rich), lumber: 1 }, 'store', 1e6)).toBe(`${v.upgradeLumber - 1} more lumber`);
    expect(upgradeProblem(villageView(rich), 'store', 1e6)).toBeNull();
    const paid = applyUpgrade(rich, 'store');
    expect(rich.tiers.store).toBe(2);
    expect(rich.lumber).toBe(1000 - paid.lumber);
    expect(paid.coin).toBe(v.upgradeCoin);
    rich.tiers.store = v.maxTier;
    expect(upgradeProblem(villageView(rich), 'store', 1e6)).toBe('at its highest tier');
  });

  describe('with other towns\' materials (towns 2)', () => {
    const was = v.materialPrices;
    beforeEach(() => void (v.materialPrices = true));
    afterEach(() => void (v.materialPrices = was));

    it('asks Hearthwick\'s tier III for heartwood and IV for heartwood and rime crystal, none below', () => {
      expect(upgradeCost(2).materials).toBeUndefined();
      expect(upgradeCost(3).materials).toEqual({ heartwood: v.materialTierIII });
      expect(upgradeCost(4).materials).toEqual({ heartwood: v.materialTierIV, rimeCrystal: v.materialTierIV });
      // Mossford's tier III is paid in grave silver, so its road sends the player back to town one.
      expect(upgradeCost(3, 'mossford').materials).toEqual({ graveSilver: v.materialTierIII });
    });

    it('refuses a tier III build short of heartwood and pays it when there is enough', () => {
      const rich: VillageSave = { ...emptyVillage('x'), tiers: { shrine: 2, store: 2, storehouse: 1, tavern: 1 }, lumber: 1000, stone: 1000, materials: { graveSilver: 50 } };
      expect(upgradeProblem(villageView(rich), 'shrine', 1e6)).toBe(`${v.materialTierIII} more heartwood`);
      rich.materials = { graveSilver: 50, heartwood: v.materialTierIII + 3 };
      expect(upgradeProblem(villageView(rich), 'shrine', 1e6)).toBeNull();
      applyUpgrade(rich, 'shrine');
      expect(rich.tiers.shrine).toBe(3);
      expect(rich.materials).toEqual({ graveSilver: 50, heartwood: 3 });
    });

    it('off, tiers III and IV cost what they always did', () => {
      v.materialPrices = false;
      expect(upgradeCost(3).materials).toBeUndefined();
      expect(upgradeCost(4).materials).toBeUndefined();
    });
  });

  it('gives each building more as it rises, and the upgrade travels on the wire', () => {
    expect(tierGives('shrine', 1)).toBe('portals as hard as Normal');
    expect(tierGives('shrine', 2)).toBe('portals as hard as Hard');
    expect(tierGives('tavern', 1)).toBe('a fire and a bed; henchmen for hire from tier II');
    expect(tierGives('tavern', 2)).toBe('1 henchman for hire, up to level 24');
    expect(tierGives('tavern', 4)).toContain('quicker');
    expect(readToHost({ k: 'upgrade', building: 'tavern', coin: 120.7 })).toEqual({ k: 'upgrade', building: 'tavern', coin: 120 });
    expect(readToHost({ k: 'upgrade', building: 'forge', coin: 1 })).toBeNull();
    expect(readToHost({ k: 'upgrade', building: 'store', coin: -1 })).toBeNull();
  });
});

describe('buildings that look their part (Michael, 1 Nov, A)', () => {
  it('steps each building once, at tier III, and never the shrine', () => {
    expect(tuning.villageLook.stepTier).toBe(3);
    for (const t of [1, 2]) {
      expect(buildingLook('storehouse', t).stone).toBe(false);
      expect(buildingLook('store', t).dormers).toBe(false);
      expect(buildingLook('tavern', t)).toMatchObject({ stoneBase: false, dormers: false, chimneys: 1 });
    }
    for (const t of [3, 4]) {
      expect(buildingLook('storehouse', t).stone).toBe(true);
      expect(buildingLook('store', t)).toMatchObject({ dormers: true, chimneys: 1 });
      expect(buildingLook('tavern', t)).toMatchObject({ stoneBase: true, dormers: true, chimneys: 2 });
    }
    expect(buildingLook('shrine', 1)).toEqual(buildingLook('shrine', 4));
  });

  it('follows the step tier the panel sets', () => {
    const was = tuning.villageLook.stepTier;
    tuning.villageLook.stepTier = 4;
    try {
      expect(buildingLook('storehouse', 3).stone).toBe(false);
      expect(buildingLook('storehouse', 4).stone).toBe(true);
    } finally {
      tuning.villageLook.stepTier = was;
    }
  });
});

describe('hires that stay hired (3 Dec playtest)', () => {
  const base = { ...emptyVillage('v1') };
  it('keeps the kits hired, each once, and shows them in the view', () => {
    const save = readVillageSave({ ...base, hired: ['bow', 'sword'] });
    expect(save?.hired).toEqual(['bow', 'sword']);
    expect(villageView(save!).hired).toEqual(['bow', 'sword']);
  });
  it('refuses a kit there is not, a kit twice, or more kits than there are', () => {
    expect(readVillageSave({ ...base, hired: ['axe'] })).toBeNull();
    expect(readVillageSave({ ...base, hired: ['bow', 'bow'] })).toBeNull();
    expect(readVillageSave({ ...base, hired: 'bow' })).toBeNull();
    expect(readVillageSave({ ...base, hired: ['bow', 'sword', 'staff', 'bow'] })).toBeNull();
  });
  it('an older save with no hires reads as before', () => {
    expect(readVillageSave(base)?.hired).toBeUndefined();
  });
});
