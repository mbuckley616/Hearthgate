import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { wornMods, type GearItem } from './catalogue';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { bladeCount, bladeStorm, guardHoldsHeavy, hasSpectralBlades, holyPulse, spectralBlades } from './specs';
import { emptyTalents } from './talents';
import { idleCommand, type EnemyState, type PlayerCommand, type PlayerState, type SimState } from './types';
import { createSimState, stepSim } from './world';

/**
 * The Knight's Paladin cards (the cards item: each card's effect): Shield Rush and Consecrate act when
 * their card is on the slot that fired, never for the class's own Charge or Whirlwind; Long Grudge, Wide
 * Rush, Hallowed Ground, Bulwark, Mercy and its upgrades act once learned. No specialization anywhere.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });

function knight(cards: string[], slotted?: [string, string]): Loadout {
  const x = xpForLevel(50);
  return {
    name: 'k',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item('iron-sword'), shield: item('iron-shield') }),
    maxHp: 100,
    heroClass: 'knight',
    look: ['iron-sword', 'iron-shield'],
    cards,
    ...(slotted ? { slotted } : {}),
  };
}

function grunt(s: SimState, x: number, z: number): EnemyState {
  const e = createEnemy(s, world, 'grunt', x, z, 0);
  e.x = x;
  e.z = z;
  e.y = 0;
  e.ai = 'chase';
  e.hp = e.maxHp = 10000;
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return e;
}

function scene(l: Loadout) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', l, false);
  p.invulnTime = 0;
  p.magicka = 1000;
  const e = grunt(s, p.x, p.z - 4);
  e.y = p.y;
  return { s, p, e };
}

const press = (over: Partial<PlayerCommand>): PlayerCommand => ({ ...idleCommand(), aimX: 0, aimZ: -1, ...over });

function fire(s: SimState, slot: 0 | 1, ticks = 120): void {
  for (let i = 0; i < ticks; i++) stepSim(s, { p1: press(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) }, 1 / 60, world);
}

describe("the Knight's Paladin cards", () => {
  it('Shield Rush on its slot turns the enemy it hits; the class\'s own Charge does not', () => {
    const plain = scene(knight(['knight.shield-rush']));
    fire(plain.s, 0);
    expect(plain.e.taunt).toBeUndefined();

    const rush = scene(knight(['knight.shield-rush'], ['knight.shield-rush', 'whirlwind']));
    fire(rush.s, 0, 20);
    expect(rush.p.abilityCard).toBe('knight.shield-rush');
    fire(rush.s, 0, 100);
    expect(rush.e.taunt?.by).toBe('p1');
    expect(rush.e.taunt!.until - rush.s.time).toBeLessThanOrEqual(tuning.specs.tauntSeconds);
  });

  it('Long Grudge holds the turn longer, Wide Rush turns the enemies about the one hit', () => {
    const { s, p, e } = scene(knight(['knight.shield-rush', 'knight.wide-rush', 'knight.long-grudge'], ['knight.shield-rush', 'whirlwind']));
    const near = grunt(s, e.x + 1.5, e.z - 0.5);
    near.y = p.y;
    const far = grunt(s, e.x + tuning.specs.treeWideRushRadius + 3, e.z);
    far.y = p.y;
    const t0 = s.time;
    fire(s, 0);
    expect(e.taunt?.by).toBe('p1');
    expect(e.taunt!.until).toBeGreaterThan(t0 + tuning.specs.tauntSeconds);
    expect(near.taunt?.by).toBe('p1');
    expect(far.taunt).toBeUndefined();
  });

  it('Consecrate on its slot leaves a holy ring where the spin ends; Hallowed Ground makes it wider and longer', () => {
    const plain = scene(knight(['knight.consecrate']));
    fire(plain.s, 1);
    expect(plain.s.consecrated).toBeUndefined();

    const ring = scene(knight(['knight.consecrate'], ['charge', 'knight.consecrate']));
    const r0 = ring.s.time;
    fire(ring.s, 1, 150);
    expect(ring.s.consecrated?.[0]?.radius).toBeCloseTo(tuning.specs.consecrateRadius);

    const wide = scene(knight(['knight.consecrate', 'knight.hallowed-ground'], ['charge', 'knight.consecrate']));
    const t0 = wide.s.time;
    fire(wide.s, 1, 150);
    const g = wide.s.consecrated![0]!;
    expect(g.radius).toBeCloseTo(tuning.specs.consecrateRadius * tuning.specs.treeHallowedRadiusMult);
    // The same spin, so the rings' ends differ by the two lengths.
    expect(g.until - t0 - (ring.s.consecrated![0]!.until - r0)).toBeCloseTo(tuning.specs.treeSanctuarySeconds - tuning.specs.consecrateSeconds);
  });

  it('Bulwark holds a heavy blow; Mercy heals on a perfect block, Oath of Mercy twice as much', () => {
    const hero = (cards: string[]): PlayerState => scene(knight(cards)).p;
    expect(guardHoldsHeavy(hero([]))).toBe(false);
    expect(guardHoldsHeavy(hero(['knight.bulwark']))).toBe(tuning.specs.bulwarkHolds);

    const healed = (cards: string[]) => {
      const { s, p } = scene(knight(cards));
      p.hp = p.maxHp / 2;
      holyPulse(s, p);
      return p.hp - p.maxHp / 2;
    };
    expect(healed([])).toBe(0);
    const once = healed(['knight.mercy']);
    expect(once).toBeGreaterThan(0);
    expect(healed(['knight.mercy', 'knight.oath-of-mercy'])).toBeCloseTo(once * tuning.specs.treeMercyMult);
  });
});

describe("the Knight's Spellblade cards", () => {
  it('Blazing Charge and Frost Charge on their slot lay a trail of fire or frost; the class\'s own Charge none', () => {
    const plain = scene(knight(['knight.blazing-charge']));
    fire(plain.s, 0);
    expect(plain.s.trails).toBeUndefined();
    for (const [card, element] of [
      ['knight.blazing-charge', 'fire'],
      ['knight.frost-charge', 'frost'],
    ] as const) {
      const { s } = scene(knight([card], [card, 'whirlwind']));
      fire(s, 0, 40);
      expect(s.trails?.[0]?.element, card).toBe(element);
      expect(s.trails?.[0]?.width).toBeCloseTo(tuning.specs.blazingTrailWidth);
    }
  });

  it('Lingering Flame lays a wider trail that burns longer', () => {
    const short = scene(knight(['knight.blazing-charge'], ['knight.blazing-charge', 'whirlwind']));
    const long = scene(knight(['knight.blazing-charge', 'knight.lingering-flame'], ['knight.blazing-charge', 'whirlwind']));
    fire(short.s, 0, 40);
    fire(long.s, 0, 40);
    const a = short.s.trails![0]!;
    const b = long.s.trails![0]!;
    expect(b.width).toBeCloseTo(tuning.specs.blazingTrailWidth * tuning.specs.treeWakeWidthMult);
    expect(b.until - a.until).toBeCloseTo(tuning.specs.treeLingerSeconds - tuning.specs.blazingTrailSeconds);
  });

  it('Blade Storm on its slot draws a light enemy in; Eye of the Storm from further away', () => {
    const pulled = (cards: string[], card: string | undefined, d: number) => {
      const { s, p, e } = scene(knight(cards));
      e.x = p.x;
      e.z = p.z - d;
      if (card) p.abilityCard = card;
      bladeStorm(s, p);
      return e.kbz > 0;
    };
    const inside = (tuning.specs.bladeStormRadius + tuning.specs.bladeStormHold) / 2;
    expect(pulled(['knight.blade-storm'], undefined, inside)).toBe(false);
    expect(pulled(['knight.blade-storm'], 'knight.blade-storm', inside)).toBe(true);
    const beyond = (tuning.specs.bladeStormRadius + tuning.specs.treeStormRadius) / 2;
    expect(pulled(['knight.blade-storm'], 'knight.blade-storm', beyond)).toBe(false);
    expect(pulled(['knight.blade-storm', 'knight.eye-of-the-storm'], 'knight.blade-storm', beyond)).toBe(true);
  });

  it('Spectral Blades circle every spin once learned, Third Blade adds one', () => {
    const hero = (cards: string[]) => scene(knight(cards)).p;
    expect(hasSpectralBlades(hero([]))).toBe(false);
    expect(hasSpectralBlades(hero(['knight.spectral-blades']))).toBe(true);
    expect(bladeCount(hero(['knight.spectral-blades', 'knight.third-blade']))).toBe(bladeCount(hero(['knight.spectral-blades'])) + 1);
    // A whole spin, the class's own Whirlwind, hits an enemy just past its edge with the card learned and not without.
    const hurt = (cards: string[]) => {
      const { s, p, e } = scene(knight(cards));
      e.x = p.x;
      e.z = p.z - (tuning.abilities.whirlwindRadius + tuning.specs.spectralBladeReach / 2);
      spectralBlades(s, p, 0, 1, tuning.abilities.whirlwindRadius, 10);
      return e.maxHp - e.hp;
    };
    expect(hurt([])).toBe(0);
    expect(hurt(['knight.spectral-blades'])).toBeGreaterThan(0);
  });
});
