import { describe, expect, it } from 'vitest';
import { lastBossOf, sealLights } from './seals';
import { JUMPS, jumpVillage } from './jumps';
import { STORY } from './portalChoice';
import { emptyWorld, withVillage, type WorldSave } from './worldSave';

// Towns 8 (docs/towns.md, "The Hearthgate"): a seal is an ember when its town's last boss falls, full when its
// own building stands at tier IV.
const world = (tavern: number, extra: Partial<WorldSave> = {}): WorldSave => {
  const w = emptyWorld('w1');
  w.towns.hearthwick.tiers.tavern = tavern;
  return { ...w, ...extra };
};

describe('the Hearthgate seals', () => {
  it('names Hearthwick\'s last boss as the one its road waits on, and none yet for towns with no road out', () => {
    expect(lastBossOf('hearthwick')).toBe('hollow-crown');
    expect(lastBossOf('mossford')).toBeNull();
    expect(lastBossOf('rimeholm')).toBeNull();
  });

  it('keeps every seal dark on a new world', () => {
    expect(sealLights(world(0), [])).toEqual({ hearthwick: null, mossford: null, cinderholt: null, rimeholm: null });
  });

  it('lights Hearthwick\'s seal an ember when the Hollow Crown falls, not for an earlier story dungeon', () => {
    expect(sealLights(world(1), ['old-cellar']).hearthwick).toBeNull();
    expect(sealLights(world(1), ['old-cellar', 'hollow-crown']).hearthwick).toBe('ember');
  });

  it('lights it full at a tier IV Tavern, but only once the ember is lit', () => {
    expect(sealLights(world(3), ['hollow-crown']).hearthwick).toBe('ember');
    expect(sealLights(world(4), ['hollow-crown']).hearthwick).toBe('full');
    expect(sealLights(world(4), []).hearthwick).toBeNull();
  });

  it('never darkens a seal the save already holds lit', () => {
    expect(sealLights(world(0, { seals: { mossford: 'ember' } }), []).mossford).toBe('ember');
    expect(sealLights(world(0, { seals: { hearthwick: 'full' } }), ['hollow-crown']).hearthwick).toBe('full');
  });
});

describe('the seal jumps', () => {
  const lights = (id: string) => {
    const jump = JUMPS.find((j) => j.id === id)!;
    const village = jumpVillage(jump)!;
    return sealLights(withVillage(emptyWorld(village.id), village), jump.cleared ?? []);
  };

  it('clear only story dungeons the portal menu knows', () => {
    for (const j of JUMPS) for (const id of j.cleared ?? []) expect(STORY.some((s) => s.id === id), `${j.id}: ${id}`).toBe(true);
  });

  it('hearthgate and mossford show Hearthwick\'s seal an ember and the other three dark, from both towns', () => {
    for (const id of ['hearthgate', 'mossford']) expect(lights(id), id).toEqual({ hearthwick: 'ember', mossford: null, cinderholt: null, rimeholm: null });
  });
});
