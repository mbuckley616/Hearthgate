import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import type { HeroClass } from './classes';
import { wornMods, type GearItem } from './catalogue';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { cardCrescendo, graveCall } from './specs';
import { emptyTalents } from './talents';
import { idleCommand, type SimState } from './types';
import { createSimState, stepSim } from './world';

/**
 * The Crescendo cards (the cards item): on its slot each fires its capstone as the ability it rides on
 * goes off, with no specialization and Flow off; anywhere else, nothing.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });
const WEAPON: Record<HeroClass, [string, 'sword' | 'bow' | 'staff']> = {
  knight: ['iron-sword', 'sword'],
  sorceress: ['oak-staff', 'staff'],
  ranger: ['oak-shortbow', 'bow'],
  rogue: ['iron-knives', 'bow'],
};

function scene(cls: HeroClass, cards: string[], slotted?: [string, string], attunement?: string) {
  const x = xpForLevel(50);
  const [weapon, style] = WEAPON[cls];
  const l: Loadout = {
    name: 'h',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item(weapon) }),
    maxHp: 100,
    heroClass: cls,
    look: [weapon],
    cards,
    ...(slotted ? { slotted } : {}),
    ...(attunement ? { attunement } : {}),
  };
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', l, false);
  p.style = style;
  p.invulnTime = 0;
  p.magicka = 1000;
  const e = createEnemy(s, world, 'grunt', p.x, p.z - 2, 0);
  Object.assign(e, { x: p.x, z: p.z - 2, y: p.y, ai: 'chase', hp: 10000, maxHp: 10000 });
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return { s, p, e };
}

function fire(s: SimState, slot: 0 | 1, ticks = 40): void {
  for (let i = 0; i < ticks; i++) stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1, ...(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) } }, 1 / 60, world);
}

describe('the Crescendo cards', () => {
  it('nothing fires with no Crescendo card under way', () => {
    const { s, p, e } = scene('knight', ['knight.judgement']);
    cardCrescendo(s, p);
    expect(s.consecrated).toBeUndefined();
    expect(e.taunt).toBeUndefined();
  });

  it('Judgement on its slot: the spin consecrates the ground and turns the enemies in it', () => {
    const { s, e } = scene('knight', ['knight.judgement'], ['charge', 'knight.judgement']);
    fire(s, 1, 90);
    expect(s.consecrated?.[0]?.by).toBe('p1');
    expect(e.taunt?.by).toBe('p1');
  });

  it('Blade Tempest on its slot: a trail and the blades\' hit all round', () => {
    const { s, e } = scene('knight', ['knight.blade-tempest'], ['charge', 'knight.blade-tempest']);
    fire(s, 1, 2);
    const plain = scene('knight', ['knight.blade-tempest']);
    fire(plain.s, 1, 2);
    fire(s, 1, 20);
    fire(plain.s, 1, 20);
    expect(s.trails?.length).toBeGreaterThan(0);
    expect(plain.s.trails).toBeUndefined();
    expect(10000 - e.hp).toBeGreaterThan(10000 - plain.e.hp);
  });

  it('Cataclysm on its slot bursts in the worn attunement\'s element', () => {
    const { s, e } = scene('sorceress', ['sorceress.cataclysm', 'sorceress.storm-bolts'], ['sorceress.cataclysm', 'blink'], 'sorceress.storm-bolts');
    fire(s, 0, 30);
    expect(e.hp).toBeLessThan(10000);
    const burst = scene('sorceress', ['sorceress.cataclysm'], ['sorceress.cataclysm', 'blink']);
    burst.p.abilityCard = 'sorceress.cataclysm';
    burst.p.attunement = 'sorceress.storm-bolts';
    cardCrescendo(burst.s, burst.p);
    const ev = burst.s.events.find((x) => x.kind === 'attune');
    expect(ev && ev.kind === 'attune' && ev.element).toBe('air');
  });

  it('Army of the Dead on its slot raises as many skeletons as may stand, and Grave Call\'s one is not asked too', () => {
    const { s, p } = scene('sorceress', ['sorceress.army-of-the-dead'], ['sorceress.army-of-the-dead', 'blink']);
    p.abilityCard = 'sorceress.army-of-the-dead';
    graveCall(p);
    expect(p.raise).toBeUndefined();
    fire(s, 0, 30);
    const raised = s.players.filter((o) => o.summon?.owner === 'p1');
    expect(raised.length).toBeGreaterThanOrEqual(Math.round(tuning.necro.skeletonsAtStart));
  });

  it('Wildwood on its slot: brambles at his feet, wider than Bramble Rain\'s', () => {
    const { s, p } = scene('ranger', ['ranger.wildwood'], ['ranger.wildwood', 'disengage']);
    fire(s, 0, 60);
    const g = s.brambles?.[0];
    expect(g?.radius).toBeCloseTo(tuning.specs.brambleRadius * tuning.specs.wildwoodRadiusMult);
    expect(Math.hypot(g!.x - p.x, g!.z - p.z)).toBeLessThan(1.5);
  });

  it('Stormcaller on its slot marks every enemy near', () => {
    const { s, e } = scene('ranger', ['ranger.stormcaller'], ['ranger.stormcaller', 'disengage']);
    fire(s, 0, 60);
    expect(e.scoutMark?.by).toBe('p1');
  });

  it('Thousand Cuts on its slot: two fans of knives, and the next hit primed', () => {
    const count = (slotted?: [string, string]) => {
      const { s, p } = scene('rogue', ['rogue.thousand-cuts'], slotted);
      let most = 0;
      let primed = false;
      fire(s, 1, 1);
      for (let i = 0; i < 60; i++) {
        stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
        most = Math.max(most, s.projectiles.length);
        // Its knives may spend the priming on the tick it comes, so the cue is what shows it.
        primed ||= s.events.some((ev) => ev.kind === 'shadowPrimed' && ev.playerId === p.id);
      }
      return { most, primed };
    };
    const plain = count();
    const cuts = count(['shadowstep', 'rogue.thousand-cuts']);
    expect(plain.primed).toBe(false);
    expect(cuts.primed).toBe(true);
    expect(cuts.most).toBeGreaterThan(plain.most);
  });
});
