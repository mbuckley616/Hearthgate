import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { floorLevel } from '../level/floor';
import { floorSpecFor, planRoad, readRunPlan } from './runPlan';
import { roadFrom, roadTo, townsOpened } from './towns';
import { materialPricesOn, readVillageSave, upgradeProblem, villageUpgradeCost, villageView, type VillageSave } from './villageSave';
import { emptyWorld, openRoad, openTowns, readWorldSave, villageOf, withVillage } from './worldSave';

// Towns 4 (docs/towns.md, the build cut 4): roads as runs and towns as rooms, the shared half.
describe('towns and roads', () => {
  it('names the first road out of Hearthwick and into Mossford, and the towns it opens', () => {
    expect(roadFrom('hearthwick')).toBe('hearthwick-mossford');
    expect(roadTo('mossford')).toBe('hearthwick-mossford');
    expect(roadFrom('mossford')).toBeNull();
    expect(townsOpened([])).toEqual(['hearthwick']);
    expect(townsOpened(['hearthwick-mossford'])).toEqual(['hearthwick', 'mossford']);
  });

  it('opens a road once: the town past it half-ruined (its shrine at I, the rest plots), walking it again changes nothing', () => {
    const world = emptyWorld('w1');
    const opened = openRoad(world, 'hearthwick-mossford');
    expect(opened.roads).toEqual(['hearthwick-mossford']);
    expect(opened.towns.mossford?.tiers).toEqual({ shrine: 1, store: 0, storehouse: 0, tavern: 0 });
    expect(openTowns(opened)).toEqual(['hearthwick', 'mossford']);
    expect(openTowns(world)).toEqual(['hearthwick']);
    // Raised since, Mossford keeps its tiers when the road is walked again.
    const raised = { ...opened, towns: { ...opened.towns, mossford: { tiers: { shrine: 2, store: 1, storehouse: 0, tavern: 0 } } } };
    expect(openRoad(raised, 'hearthwick-mossford')).toEqual(raised);
    // The world it came from is untouched.
    expect(world.roads).toEqual([]);
    expect(world.towns.mossford).toBeUndefined();
  });

  it('sends each town as its own village save, the purse and companions shared, and folds it back into that town', () => {
    let world = openRoad(emptyWorld('w2'), 'hearthwick-mossford');
    world = { ...world, purse: { ...world.purse, lumber: 40, stone: 30, graveSilver: 5 }, hired: ['bow'] };
    const home = villageOf(world);
    const moss = villageOf(world, 'mossford');
    expect(home.town).toBeUndefined();
    expect(moss.town).toBe('mossford');
    expect(moss.tiers).toEqual({ shrine: 1, store: 0, storehouse: 0, tavern: 0 });
    for (const v of [home, moss]) {
      expect(v.lumber).toBe(40);
      expect(v.roads).toEqual(['hearthwick-mossford']);
      expect(v.hired).toEqual(['bow']);
      expect(v.materials).toEqual({ graveSilver: 5 });
    }
    // Mossford's store built and paid: its own tiers change, Hearthwick's do not, the purse is one purse.
    const back = withVillage(world, { ...moss, lumber: 10, tiers: { ...moss.tiers, store: 1 } });
    expect(back.towns.mossford?.tiers.store).toBe(1);
    expect(back.towns.hearthwick.tiers).toEqual(world.towns.hearthwick.tiers);
    expect(back.purse.lumber).toBe(10);
    expect(villageOf(back).lumber).toBe(10);
    // The companions answer to Hearthwick's Tavern wherever the party is; Hearthwick's own save needs no copy.
    expect(moss.tavern).toBe(world.towns.hearthwick.tiers.tavern);
    expect(home.tavern).toBeUndefined();
    expect(readVillageSave({ ...moss, tavern: 9 })).toBeNull();
    expect(readVillageSave({ ...moss, tavern: 3 })!.tavern).toBe(3);
    // A town not opened is sent as Hearthwick, never as an empty town.
    expect(villageOf(emptyWorld('w3'), 'mossford').town).toBeUndefined();
  });

  it('reads a village save naming its town and roads, refuses a town or road there is not, and an old save as before', () => {
    const base = { id: 'v', lumber: 1, stone: 2, tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 } };
    expect(readVillageSave({ ...base, town: 'mossford', roads: ['hearthwick-mossford'] })).toMatchObject({ town: 'mossford', roads: ['hearthwick-mossford'] });
    expect(readVillageSave({ ...base, town: 'atlantis' })).toBeNull();
    expect(readVillageSave({ ...base, roads: ['to-nowhere'] })).toBeNull();
    expect(readVillageSave({ ...base, roads: 'hearthwick-mossford' })).toBeNull();
    const old = readVillageSave(base)!;
    expect(old.town).toBeUndefined();
    expect(old.roads).toBeUndefined();
    // Hearthwick named outright reads as a save that names none.
    expect(readVillageSave({ ...base, town: 'hearthwick' })!.town).toBeUndefined();
  });

  it('remembers the town last played only while the world has it open', () => {
    const world = { ...openRoad(emptyWorld('w4'), 'hearthwick-mossford'), at: 'mossford' as const };
    expect(readWorldSave(JSON.parse(JSON.stringify(world)))!.at).toBe('mossford');
    const closed = { ...emptyWorld('w5'), at: 'mossford' };
    expect(readWorldSave(closed)!.at).toBeUndefined();
    expect(readWorldSave({ ...emptyWorld('w6'), at: 'nowhere' })!.at).toBeUndefined();
  });

  it('asks other towns\' materials at tier III and IV once the road to Mossford is walked (Michael, 7 Dec, B)', () => {
    const was = tuning.village.materialPrices;
    tuning.village.materialPrices = false;
    try {
      const v = tuning.village;
      const tiers = { shrine: 2, store: 2, storehouse: 2, tavern: 2 };
      const before: VillageSave = { id: 'p', lumber: 1e6, stone: 1e6, tiers };
      const after: VillageSave = { ...before, roads: ['hearthwick-mossford'] };
      expect(materialPricesOn(before)).toBe(false);
      expect(materialPricesOn(after)).toBe(true);
      expect(villageUpgradeCost(before, 3).materials).toBeUndefined();
      expect(villageUpgradeCost(after, 3).materials).toEqual({ heartwood: v.materialTierIII });
      // Mossford's own tier III is paid in grave silver.
      expect(villageUpgradeCost({ ...after, town: 'mossford' }, 3).materials).toEqual({ graveSilver: v.materialTierIII });
      expect(upgradeProblem(villageView(before), 'shrine', 1e6)).toBeNull();
      expect(upgradeProblem(villageView(after), 'shrine', 1e6)).toBe(`${v.materialTierIII} more heartwood`);
      // The panel's switch still turns it on before the road.
      tuning.village.materialPrices = true;
      expect(materialPricesOn(before)).toBe(true);
    } finally {
      tuning.village.materialPrices = was;
    }
  });

  it('plans a road as its stretches of the road kit, the last ending at the gatehouse, and reads it back from create options', () => {
    const plan = planRoad([], 1077, 'hearthwick-mossford');
    expect(plan.floors).toBe(2);
    const first = floorSpecFor(plan, 1);
    const last = floorSpecFor(plan, 2);
    expect(first.road).toBe(true);
    expect(last.road).toBe(true);
    const kinds = (n: number) => floorLevel(floorSpecFor(plan, n)).dungeon!.def.pieces.map((p) => p.kind);
    expect(kinds(1)[0]).toBe('roadGate');
    expect(kinds(1)).toContain('rest');
    expect(kinds(2)).toContain('gatehouse');
    // The create options a road's next stretch is made with (the plan, spread) read back as the same road.
    const read = readRunPlan({ ...plan, floor: 2 });
    expect(read.road).toBe('hearthwick-mossford');
    expect(read.floors).toBe(2);
    expect(floorSpecFor(read, 2)).toEqual(last);
    // A road there is not is no road; a road is never a hand-built dungeon.
    expect(readRunPlan({ ...plan, road: 'rimeholm-hearthgate' }).road).toBeUndefined();
    expect(readRunPlan({ ...plan, road: 'nowhere' }).road).toBeUndefined();
  });
});
