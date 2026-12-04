import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from '../sim/gear';
import { readHenchmanCards } from '../sim/henchman';
import { emptyTalents } from '../sim/talents';
import { HostSession, keptHealth } from './HostSession';

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const world = buildWorld(arena);

// Michael, 4 Dec: "Health should remain wherever it was before entering the portal(s)."
describe('health through the ring to the next floor', () => {
  it('a hero and a henchman arrive with the health they left with, as the room hands them on', () => {
    const host = new HostSession(world, () => {}, true);
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const me = host.sim.players[0];
    const h = host.addHenchman(me)!;
    me.hp = 37;
    h.hp = h.maxHp - 41;
    const left = h.hp;

    // What HostRoom.handOff does for a floor: the cards ride the new room's options, the hero's health is awaited.
    const cards = host.takeHenchmen(true);
    const hp = host.healthOf('a')!;
    const next = new HostSession(world, () => {}, true);
    next.receiveHenchmen(readHenchmanCards(JSON.parse(JSON.stringify(cards))));
    next.awaitHealth('a2', hp);
    next.onMessage('a2', { k: 'hello', version: PROTOCOL_VERSION, loadout });

    expect(next.sim.players.find((p) => !p.henchman)!.hp).toBe(37);
    expect(next.sim.players.find((p) => p.henchman)!.hp).toBe(left);
  });

  it('home to the village (no keepHealth), a henchman arrives whole, and a stranger joining is whole too', () => {
    const host = new HostSession(world, () => {}, true);
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const h = host.addHenchman(host.sim.players[0])!;
    h.hp = 5;
    const cards = host.takeHenchmen();
    expect(cards[0].hp).toBeUndefined();
    const next = new HostSession(world, () => {}, true);
    next.receiveHenchmen(cards);
    next.onMessage('b', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    for (const p of next.sim.players) expect(p.hp).toBe(p.maxHp);
  });

  it('never above the new maximum, and a hero carried through down stands with a sliver', () => {
    expect(keptHealth(250, 100)).toBe(100);
    expect(keptHealth(0, 100)).toBe(1);
    expect(keptHealth(42.5, 100)).toBe(42.5);
    expect(readHenchmanCards([{ name: 'G', style: 'sword', xp: 0, hp: -3 }])[0].hp).toBeUndefined();
  });
});
