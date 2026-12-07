import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION } from '../net/protocol';
import { readToHost } from '../net/validate';
import type { GearItem } from '../sim/catalogue';
import { emptyMods } from '../sim/gear';
import { emptyWorld, migrateVillage, readWorldSave, villageOf, withVillage, type WorldSave } from './worldSave';
import { readVillageSave } from './villageSave';

// Towns 1 (docs/towns.md, the build cut 1): the village save becomes Hearthwick inside a world save.
const item = (id: string, uid = id): GearItem => ({ uid, id, rarity: 'common', perk: null, bonus: null });
const steelSword = item('steel-sword', 'u1');
const plate = item('iron-platebody', 'u2');
const bow = item('elm-shortbow', 'u3');

/** A village save as `hearthgate.village.v1` held it on 5 Dec: tiers, hires, henchman XP and gear, the stash. */
const oldSave = {
  id: 'k3j9x0abc',
  lumber: 137,
  stone: 52,
  tiers: { shrine: 3, store: 2, storehouse: 2, tavern: 4 },
  hench: { sword: 4200, bow: 900 },
  hired: ['sword', 'bow'],
  gear: { sword: { weapon: steelSword, body: plate } },
  stash: [bow, null, item('steel-sword', 'u4'), null],
};

describe('the world save (towns 1)', () => {
  it('a new world is Hearthwick as a new village starts, an empty purse and nothing opened', () => {
    const w = emptyWorld('abc');
    expect(w.version).toBe(1);
    expect(Object.keys(w.towns)).toEqual(['hearthwick']);
    expect(w.purse).toEqual({ lumber: 0, stone: 0, graveSilver: 0, heartwood: 0, emberOre: 0, rimeCrystal: 0 });
    expect(w.roads).toEqual([]);
    expect(w.seals).toEqual({});
    expect(readWorldSave(w)).toEqual(w);
  });

  it('an old village save comes back whole as Hearthwick', () => {
    const w = migrateVillage(JSON.parse(JSON.stringify(oldSave)), 'unused');
    expect(w.id).toBe(oldSave.id);
    expect(w.towns).toEqual({ hearthwick: { tiers: oldSave.tiers } });
    expect(w.purse).toEqual({ lumber: 137, stone: 52, graveSilver: 0, heartwood: 0, emberOre: 0, rimeCrystal: 0 });
    expect(w.hench).toEqual(oldSave.hench);
    expect(w.hired).toEqual(oldSave.hired);
    expect(w.gear).toEqual(oldSave.gear);
    expect(w.stash).toEqual(oldSave.stash);
    // What the room is sent for Hearthwick is the old save, less the stash that never left the browser.
    const { stash: _stash, ...sent } = oldSave;
    expect(villageOf(w)).toEqual(sent);
  });

  it('a P1 save (lumber and stone only) gains an id and every building at its first tier', () => {
    const w = migrateVillage({ lumber: 12.4, stone: 3 }, 'fresh-id');
    expect(w.id).toBe('fresh-id');
    expect(w.towns.hearthwick.tiers).toEqual({ shrine: 1, store: 1, storehouse: 1, tavern: 1 });
    expect(w.purse.lumber).toBe(12);
    expect(w.purse.stone).toBe(3);
  });

  it('a bad part of an old save costs that part only', () => {
    const w = migrateVillage({ ...oldSave, hench: { sword: -1 }, gear: { sword: { weapon: bow } }, stash: [item('no-such-thing'), bow] }, 'x');
    expect(w.hench).toBeUndefined();
    expect(w.hired).toEqual(oldSave.hired);
    expect(w.gear).toBeUndefined();
    expect(w.stash).toEqual([null, bow]);
    expect(w.towns.hearthwick.tiers).toEqual(oldSave.tiers);
    // Bad tiers fall back to the first tier, never a lost village.
    expect(migrateVillage({ ...oldSave, tiers: { shrine: 99 } }, 'x').towns.hearthwick.tiers).toEqual({ shrine: 1, store: 1, storehouse: 1, tavern: 1 });
    // Not an object at all reads as P1's empty save did: every building standing, nothing in the purse.
    expect(migrateVillage('junk', 'y')).toEqual({ ...emptyWorld('y'), towns: { hearthwick: { tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 } } } });
  });

  it('round trips through JSON, every part kept', () => {
    const w: WorldSave = {
      ...migrateVillage(oldSave, 'x'),
      towns: { hearthwick: { tiers: { shrine: 4, store: 4, storehouse: 4, tavern: 4 } }, mossford: { tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 } } },
      roads: ['hearthwick-mossford'],
      seals: { hearthwick: 'full', mossford: 'ember' },
    };
    w.purse.graveSilver = 30;
    w.purse.heartwood = 7;
    expect(readWorldSave(JSON.parse(JSON.stringify(w)))).toEqual(w);
  });

  it('refuses what is not a world, and drops a bad part of one', () => {
    const w = migrateVillage(oldSave, 'x');
    expect(readWorldSave(null)).toBeNull();
    expect(readWorldSave(oldSave)).toBeNull();
    expect(readWorldSave({ ...w, version: 2 })).toBeNull();
    expect(readWorldSave({ ...w, id: 'a b' })).toBeNull();
    expect(readWorldSave({ ...w, towns: {} })).toBeNull();
    const bad = readWorldSave({
      ...w,
      towns: { ...w.towns, mossford: { tiers: { shrine: 9 } }, atlantis: { tiers: {} } },
      purse: { ...w.purse, heartwood: -3, stone: 1.5 },
      roads: ['hearthwick-mossford', 'to-nowhere'],
      seals: { hearthwick: 'bright', mossford: 'ember' },
      hench: { sword: 'lots' },
    });
    expect(bad).not.toBeNull();
    expect(Object.keys(bad!.towns)).toEqual(['hearthwick']);
    expect(bad!.purse.heartwood).toBe(0);
    expect(bad!.purse.stone).toBe(0);
    expect(bad!.purse.lumber).toBe(137);
    expect(bad!.roads).toEqual(['hearthwick-mossford']);
    expect(bad!.seals).toEqual({ mossford: 'ember' });
    expect(bad!.hench).toBeUndefined();
    expect(bad!.hired).toEqual(oldSave.hired);
    expect(bad!.gear).toEqual(oldSave.gear);
  });

  it("folds a room's answer back into the world, keeping the rest", () => {
    const w = { ...migrateVillage(oldSave, 'x'), roads: ['hearthwick-mossford' as const], seals: { hearthwick: 'ember' as const } };
    w.purse.graveSilver = 9;
    const v = villageOf(w);
    v.lumber -= 100;
    v.tiers.store = 3;
    v.hired = ['sword'];
    delete v.gear;
    const after = withVillage(w, v);
    expect(after.purse).toEqual({ ...w.purse, lumber: 37 });
    expect(after.towns.hearthwick.tiers.store).toBe(3);
    expect(after.hired).toEqual(['sword']);
    expect(after.gear).toBeUndefined();
    expect(after.roads).toEqual(w.roads);
    expect(after.seals).toEqual(w.seals);
    expect(after.stash).toEqual(w.stash);
    // The world it came from is untouched.
    expect(w.towns.hearthwick.tiers.store).toBe(2);
  });

  it('sends the purse\'s materials with the town and takes back what the room banked or spent (towns 2)', () => {
    const w = migrateVillage(oldSave, 'x');
    expect(villageOf(w).materials).toBeUndefined();
    w.purse.graveSilver = 9;
    w.purse.heartwood = 2;
    const v = villageOf(w);
    expect(v.materials).toEqual({ graveSilver: 9, heartwood: 2 });
    expect(readVillageSave(JSON.parse(JSON.stringify(v)))?.materials).toEqual({ graveSilver: 9, heartwood: 2 });
    v.materials = { graveSilver: 14 };
    const after = withVillage(w, v);
    expect(after.purse).toMatchObject({ graveSilver: 14, heartwood: 0, emberOre: 0, rimeCrystal: 0 });
    // A village save with a bad material is refused whole, as a bad tier is.
    expect(readVillageSave({ ...v, materials: { graveSilver: -1 } })).toBeNull();
    expect(readVillageSave({ ...v, materials: { mithril: 3 } })).toBeNull();
    expect(readVillageSave({ ...v, materials: { graveSilver: 1.5 } })).toBeNull();
  });

  it("the hello's village is the town's save, checked as before: the wire is unchanged", () => {
    const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
    const hello = { k: 'hello', version: PROTOCOL_VERSION, loadout, village: villageOf(migrateVillage(oldSave, 'x')) };
    expect(readToHost(JSON.parse(JSON.stringify(hello)))).toEqual(hello);
  });
});
