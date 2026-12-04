import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { PROTOCOL_VERSION } from '../net/protocol';
import { readHenchGear, readHenchWorn, readToHost } from '../net/validate';
import { lookOf, wearableBy, wornMods, type GearItem } from '../sim/catalogue';
import { styleDamageBonus } from '../sim/combat';
import { emptyMods } from '../sim/gear';
import { readHenchmanCards } from '../sim/henchman';
import { emptyTalents } from '../sim/talents';
import { HostSession } from './HostSession';

// Michael, 4 Dec: "allow you to place your items on your henchmen", and strict classes (Garrick is a sword).
const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const world = buildWorld(arena);
const item = (id: string, uid = id): GearItem => ({ uid, id, rarity: 'common', perk: null, bonus: null });
const steelSword = item('steel-sword');
const plate = item('iron-platebody');
const bow = item('elm-shortbow');

function party() {
  const host = new HostSession(world, () => {}, true);
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  return host;
}

describe("the server's check on a henchman's gear", () => {
  it('a weapon only of its own kit, anything else in its own slot', () => {
    expect(wearableBy('sword', steelSword)).toBe(true);
    expect(wearableBy('sword', bow)).toBe(false);
    expect(wearableBy('bow', bow)).toBe(true);
    expect(wearableBy('staff', plate)).toBe(true);
    // A family weapon fights with its style: a warhammer is a sword's.
    expect(wearableBy('sword', item('iron-warhammer'))).toBe(true);
    expect(wearableBy('staff', item('iron-warhammer'))).toBe(false);
  });

  it('readHenchWorn takes a good set and refuses a wrong slot, a wrong class or a made-up item', () => {
    expect(readHenchWorn({ weapon: steelSword, body: plate }, 'sword')).toEqual({ weapon: steelSword, body: plate });
    expect(readHenchWorn({}, 'bow')).toEqual({});
    expect(readHenchWorn({ weapon: bow }, 'sword')).toBeNull();
    expect(readHenchWorn({ body: steelSword }, 'sword')).toBeNull();
    expect(readHenchWorn({ hat: plate }, 'sword')).toBeNull();
    expect(readHenchWorn({ weapon: { ...steelSword, bonus: { kind: 'damage', value: 9 } } }, 'sword')).toBeNull();
    expect(readHenchWorn([steelSword], 'sword')).toBeNull();
  });

  it('a save keeps every kit whose gear passes, drops one that does not, and a hello is never refused for it', () => {
    expect(readHenchGear({ sword: { weapon: steelSword }, bow: { weapon: steelSword }, staff: {} })).toEqual({ sword: { weapon: steelSword } });
    expect(readHenchGear('nonsense')).toBeUndefined();
    const village = { id: 'v', lumber: 0, stone: 0, tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } };
    const hello = readToHost({ k: 'hello', version: PROTOCOL_VERSION, loadout, village: { ...village, gear: { sword: { weapon: bow } } } });
    expect(hello && hello.k === 'hello' && hello.village).toEqual(village);
    const kept = readToHost({ k: 'hello', version: PROTOCOL_VERSION, loadout, village: { ...village, gear: { sword: { weapon: steelSword } } } });
    expect(kept && kept.k === 'hello' && kept.village?.gear).toEqual({ sword: { weapon: steelSword } });
  });

  it('a hire with the wrong class of weapon, or a henchGear message with one, is dropped whole', () => {
    expect(readToHost({ k: 'hire', kit: 'sword', coin: 10, worn: { weapon: steelSword } })).toEqual({ k: 'hire', kit: 'sword', coin: 10, worn: { weapon: steelSword } });
    expect(readToHost({ k: 'hire', kit: 'sword', coin: 10, worn: { weapon: bow } })).toBeNull();
    expect(readToHost({ k: 'henchGear', kit: 'bow', worn: { weapon: bow } })).toEqual({ k: 'henchGear', kit: 'bow', worn: { weapon: bow } });
    expect(readToHost({ k: 'henchGear', kit: 'bow', worn: { weapon: steelSword } })).toBeNull();
    expect(readToHost({ k: 'henchGear', kit: 'axe', worn: {} })).toBeNull();
  });
});

describe('a henchman in its gear', () => {
  it('a steel sword on Garrick makes him hit harder, a platebody makes him tougher, and every player draws them', () => {
    const plain = party();
    const bare = plain.addHenchman(plain.sim.players[0], 'sword')!;
    const host = party();
    const g = host.addHenchman(host.sim.players[0], 'sword', { xp: 0, worn: { weapon: steelSword, body: plate } })!;
    expect(styleDamageBonus(g, 'sword')).toBeGreaterThan(styleDamageBonus(bare, 'sword'));
    expect(g.mods).toEqual(wornMods({ weapon: steelSword, body: plate }));
    expect(g.mods.armour).toBeGreaterThan(0);
    expect(g.look).toEqual(lookOf({ weapon: steelSword, body: plate }));
    expect(bare.look).toBeUndefined();
  });

  it('only its hirer may dress it, by the whole set at once, and taking it all off puts it back in plain kit', () => {
    const host = party();
    const me = host.sim.players[0];
    const g = host.addHenchman(me, 'sword')!;
    host.onMessage('b', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    host.onMessage('b', { k: 'henchGear', kit: 'sword', worn: { weapon: steelSword } });
    host.tick();
    expect(g.look).toBeUndefined();
    host.onMessage('a', { k: 'henchGear', kit: 'sword', worn: { weapon: steelSword } });
    host.tick();
    expect(g.look).toEqual(['steel-sword']);
    expect(g.mods.damage.sword).toBeGreaterThan(0);
    host.onMessage('a', { k: 'henchGear', kit: 'sword', worn: {} });
    host.tick();
    expect(g.look).toBeUndefined();
    expect(g.mods).toEqual(emptyMods());
  });

  it('its gear rides its card to the next room and comes back on', () => {
    const host = party();
    host.addHenchman(host.sim.players[0], 'bow', { xp: 0, worn: { weapon: bow } });
    const cards = host.takeHenchmen(true);
    expect(cards[0].worn).toEqual({ weapon: bow });
    const next = new HostSession(world, () => {}, true);
    next.receiveHenchmen(readHenchmanCards(JSON.parse(JSON.stringify(cards))));
    const b = next.sim.players.find((p) => p.henchman)!;
    expect(b.look).toEqual(['elm-shortbow']);
    expect(next.henchmanWorn(b.id)).toEqual({ weapon: bow });
    // A card whose gear fails the check arrives in plain kit rather than not at all.
    expect(readHenchmanCards([{ name: 'B', style: 'bow', xp: 0, worn: { weapon: steelSword } }])[0].worn).toBeUndefined();
  });
});
