import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import { readLoadout } from '../net/validate';
import { CARD_ABILITY_BASE, CARDS, attunementProblem, cardById, slotKind, slotsProblem, slottable } from './cards';
import { wornMods, type GearItem } from './catalogue';
import { CLASS_ABILITIES, heroAbilities, type HeroClass } from './classes';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { emptyMods, xpForLevel } from './gear';
import { abilityTitle } from './specs';
import { emptyTalents } from './talents';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from './types';
import { createSimState, stepSim } from './world';

const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });

const at = (level: number, over: Partial<Loadout> = {}): Loadout => {
  const x = xpForLevel(level);
  return { name: 'Ann', xp: { sword: x, bow: x, staff: x }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100, ...over };
};

describe('slots 1 and 2 (the cards item: the ability list)', () => {
  it('gives every ability card, and only those, an ability it fires', () => {
    const abilityCards = CARDS.filter((c) => c.kind === 'ability').map((c) => c.id);
    expect(Object.keys(CARD_ABILITY_BASE).sort()).toEqual([...abilityCards].sort());
    for (const id of abilityCards) {
      const owner = cardById(id)!.owner as HeroClass;
      // Each fires one of its class's own two, or a dodge-like the class may use (the Rogue's Smoke Bomb).
      expect(slotKind(id), id).toBeDefined();
      if (owner !== 'rogue') expect(CLASS_ABILITIES[owner], id).toContain(slotKind(id));
    }
    expect(slotKind('charge')).toBe('charge');
    expect(slotKind('knight.bulwark')).toBeUndefined();
    expect(slotKind('nothing')).toBeUndefined();
  });

  it('lists the class two, then each ability card learned, never a passive, move or attunement', () => {
    expect(slottable('knight', [])).toEqual(['charge', 'whirlwind']);
    expect(slottable('knight', ['shared.full-chain', 'knight.shield-rush', 'knight.bulwark', 'knight.consecrate'])).toEqual([
      'charge',
      'whirlwind',
      'knight.shield-rush',
      'knight.consecrate',
    ]);
    expect(slottable('sorceress', ['sorceress.thorn-ring', 'sorceress.fire-bolts'])).toEqual(['frostRing', 'blink', 'sorceress.thorn-ring']);
  });

  it('refuses a slot it does not know, the same twice, or not two', () => {
    expect(slotsProblem('knight', ['knight.shield-rush'], ['knight.shield-rush', 'whirlwind'])).toBeNull();
    expect(slotsProblem('knight', ['knight.shield-rush'], ['whirlwind', 'charge'])).toBeNull();
    expect(slotsProblem('knight', [], ['knight.shield-rush', 'whirlwind'])).not.toBeNull();
    expect(slotsProblem('knight', [], ['charge', 'charge'])).not.toBeNull();
    expect(slotsProblem('knight', [], ['charge'])).not.toBeNull();
    expect(slotsProblem('knight', [], ['volley', 'charge'])).not.toBeNull();
    expect(slotsProblem('knight', ['knight.bulwark'], ['knight.bulwark', 'charge'])).not.toBeNull();
    expect(attunementProblem(['sorceress.fire-bolts'], 'sorceress.fire-bolts')).toBeNull();
    expect(attunementProblem([], 'sorceress.fire-bolts')).not.toBeNull();
    expect(attunementProblem(['sorceress.thorn-ring'], 'sorceress.thorn-ring')).not.toBeNull();
  });

  it('is checked on the loadout by the server', () => {
    const knight = at(4, { heroClass: 'knight', cards: ['knight.shield-rush', 'knight.consecrate'] });
    expect(readLoadout({ ...knight, slotted: ['knight.consecrate', 'knight.shield-rush'] })?.slotted).toEqual(['knight.consecrate', 'knight.shield-rush']);
    expect(readLoadout(knight)?.slotted).toBeUndefined();
    expect(readLoadout({ ...knight, slotted: ['knight.blade-storm', 'charge'] })).toBeNull();
    expect(readLoadout({ ...knight, slotted: ['charge', 'charge'] })).toBeNull();
    expect(readLoadout({ ...knight, slotted: ['charge', 3] })).toBeNull();
    expect(readLoadout({ ...at(4), slotted: ['charge', 'whirlwind'] })).toBeNull();
    const sorc = at(10, { heroClass: 'sorceress', cards: ['sorceress.thorn-ring', 'sorceress.curse-ring', 'sorceress.fire-bolts'] });
    expect(readLoadout({ ...sorc, attunement: 'sorceress.fire-bolts' })?.attunement).toBe('sorceress.fire-bolts');
    expect(readLoadout({ ...sorc, attunement: 'sorceress.frost-bolts' })).toBeNull();
    expect(readLoadout({ ...sorc, attunement: 'sorceress.thorn-ring' })).toBeNull();
  });

  it('fires what is on the slot, the same in the sim for every slot', () => {
    const s = createSimState(arena, [], world);
    const l = at(4, {
      heroClass: 'knight',
      cards: ['knight.shield-rush', 'knight.consecrate'],
      slotted: ['whirlwind', 'knight.shield-rush'],
      mods: wornMods({ weapon: item('iron-sword') }),
      look: ['iron-sword'],
    });
    const p = addPlayer(s, world, 'p1', l, false);
    p.invulnTime = 0;
    expect(heroAbilities(p)).toEqual(['whirlwind', 'charge']);
    expect(abilityTitle(p, 'sword', 1)).toBe('Shield Rush');
    expect(abilityTitle(p, 'sword', 0)).toBe('Whirlwind');
    const e = createEnemy(s, world, 'grunt', p.x, p.z - 4, 0);
    e.hp = e.maxHp = 10000;
    if (!s.enemies.includes(e)) s.enemies.push(e);
    expect(fire(s, p, 0)).toEqual(['whirlwind']);
    p.magicka = 100;
    expect(fire(s, p, 1)).toEqual(['charge']);
    // With nothing slotted it is the class's two again.
    delete p.slotted;
    expect(heroAbilities(p)).toEqual(['charge', 'whirlwind']);
  });

  it('changes only where slotted perks do: the village, a rest room reached, the antechamber', () => {
    const host = new HostSession(world, () => {});
    const knight = (slotted?: [string, string]): Loadout =>
      at(4, { name: 'a', heroClass: 'knight', cards: ['knight.shield-rush', 'knight.consecrate'], ...(slotted ? { slotted } : {}) });
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout: knight(['knight.shield-rush', 'whirlwind']) });
    const p = host.sim.players[0]!;
    expect(p.slotted).toEqual(['knight.shield-rush', 'whirlwind']);
    host.sim.run.phase = 'wave';
    host.onMessage('a', { k: 'loadout', loadout: knight(['knight.consecrate', 'charge']) });
    expect(p.slotted).toEqual(['knight.shield-rush', 'whirlwind']);
    host.sim.run.phase = 'ante';
    host.onMessage('a', { k: 'loadout', loadout: knight(['knight.consecrate', 'charge']) });
    expect(p.slotted).toEqual(['knight.consecrate', 'charge']);
    host.onMessage('a', { k: 'loadout', loadout: knight() });
    expect(p.slotted).toBeUndefined();
  });
});

const press = (over: Partial<PlayerCommand>): PlayerCommand => ({ ...idleCommand(), aimX: 0, aimZ: -1, ...over });

function fire(s: SimState, p: PlayerState, slot: 0 | 1): string[] {
  const seen: string[] = [];
  for (let i = 0; i < 120; i++) {
    stepSim(s, { p1: press(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) }, 1 / 60, world);
    for (const ev of s.events) if (ev.kind === 'ability' && ev.playerId === p.id) seen.push(ev.ability);
  }
  return seen;
}
