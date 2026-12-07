import { describe, expect, it } from 'vitest';
import { HostSession } from '../game/HostSession';
import { bankHenchmen, readVillageSave } from '../game/villageSave';
import { arena, buildWorld } from '../level/arena';
import { PROTOCOL_VERSION } from '../net/protocol';
import { readToHost } from '../net/validate';
import { wearableBy, type GearItem } from './catalogue';
import { CLASS_ABILITIES, HENCH_KITS, KIT_CLASS, heroAbilities, kitOf } from './classes';
import { createEnemy } from './enemies';
import { emptyMods } from './gear';
import { HIRES, henchmanCard, readHenchmanCards } from './henchman';
import type { SimEvent } from './types';

/*
 * Henchmen as classes (`docs/progression.md`, "Henchmen are a class each"): the Tavern's four, a
 * class each, the Rogue fighting in the sword's style with daggers; old saves' kits keep their XP.
 */

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });

function party() {
  const host = new HostSession(world, () => {}, true);
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const me = host.sim.players[0]!;
  return { host, me };
}

describe('the Tavern\'s four (henchmen as classes)', () => {
  it('offers four, a class each: Garrick the Knight, Bryn the Ranger, Tamsin the Sorceress and Sable the Rogue', () => {
    expect(HENCH_KITS.map((k) => [HIRES[k].name, KIT_CLASS[k]])).toEqual([
      ['Garrick', 'knight'],
      ['Bryn', 'ranger'],
      ['Tamsin', 'sorceress'],
      ['Sable', 'rogue'],
    ]);
  });

  it('gives each hire its class, with its class\'s abilities', () => {
    for (const kit of HENCH_KITS) {
      // A party of four holds three: a fresh one for each.
      const { host, me } = party();
      const h = host.addHenchman(me, kit)!;
      expect(h.heroClass).toBe(KIT_CLASS[kit]);
      expect(kitOf(h)).toBe(kit);
      expect(heroAbilities(h)).toEqual(CLASS_ABILITIES[KIT_CLASS[kit]]);
    }
  });

  it('puts the Rogue in the sword\'s style with the Tavern\'s daggers when given no weapon, and keeps a given pair', () => {
    const { host, me } = party();
    const r = host.addHenchman(me, 'rogue')!;
    expect(r.style).toBe('sword');
    expect(r.mods.family).toBe('daggers');
    expect(r.look).toContain('bronze-daggers');
    expect(host.henchmanWorn(r.id)).toBeUndefined();
    expect(wearableBy('rogue', item('iron-daggers'))).toBe(true);
    expect(wearableBy('rogue', item('iron-knives'))).toBe(true);
    expect(wearableBy('rogue', item('iron-sword'))).toBe(false);
    expect(wearableBy('sword', item('iron-sword'))).toBe(true);
    host.onMessage('a', { k: 'henchGear', kit: 'rogue', worn: { weapon: item('iron-daggers') } });
    host.tick();
    expect(r.look).toContain('iron-daggers');
    expect(r.look).not.toContain('bronze-daggers');
  });

  it('travels as a Rogue\'s card, banks to the Rogue, and is read back as one', () => {
    const { host, me } = party();
    const r = host.addHenchman(me, 'rogue')!;
    r.xp.sword = 321;
    const card = henchmanCard(r);
    expect(card.style).toBe('rogue');
    const [back] = readHenchmanCards(JSON.parse(JSON.stringify([card])));
    expect(back).toMatchObject({ name: 'Sable', style: 'rogue', xp: 321 });
    const other = party();
    other.host.receiveHenchmen([back!]);
    const again = other.host.sim.players.find((p) => p.henchman)!;
    expect([again.heroClass, again.style, again.xp.sword]).toEqual(['rogue', 'sword', 321]);
    const save = readVillageSave({ id: 'v', lumber: 0, stone: 0, tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 4 }, hired: ['rogue'], hench: { sword: 50 } })!;
    expect(save.hired).toEqual(['rogue']);
    expect(bankHenchmen(save, [{ style: 'rogue', xp: 321 }])).toBe(true);
    expect(save.hench).toEqual({ sword: 50, rogue: 321 });
  });

  it('takes rogue in the hire, dismiss and gear messages', () => {
    expect(readToHost({ k: 'hire', kit: 'rogue', coin: 10 })).toEqual({ k: 'hire', kit: 'rogue', coin: 10 });
    expect(readToHost({ k: 'dismiss', kit: 'rogue' })).toEqual({ k: 'dismiss', kit: 'rogue' });
    expect(readToHost({ k: 'hire', kit: 'rogue', coin: 10, worn: { weapon: item('iron-sword') } })).toBeNull();
    expect(readToHost({ k: 'hire', kit: 'thief', coin: 10 })).toBeNull();
  });

  it('fights with daggers: a Rogue henchman alone kills grunts with its own blows (the gate)', () => {
    const { host, me } = party();
    const r = host.addHenchman(me, 'rogue')!;
    me.x = 0;
    me.z = 16;
    r.x = 0;
    r.z = 0;
    const grunts = [-2, 2].map((dx) => {
      const e = createEnemy(host.sim, world, 'grunt', r.x + dx, r.z - 6, 0);
      e.ai = 'chase';
      host.sim.enemies.push(e);
      return e;
    });
    const events: SimEvent[] = [];
    for (let i = 0; i < 60 * 40 && grunts.some((e) => e.ai !== 'dead'); i++) events.push(...host.tick());
    expect(grunts.every((e) => e.ai === 'dead')).toBe(true);
    expect(events.some((e) => e.kind === 'hit' && e.attackerId === r.id && e.killed)).toBe(true);
    expect(r.mods.family).toBe('daggers');
  });
});
