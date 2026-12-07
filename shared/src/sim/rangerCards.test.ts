import { describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { wornMods, type GearItem } from './catalogue';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { brambleRain, galeReady, galeStep, markedMult, scoutMark, snareTrap, stepSnares, stepVenom, stormChain, thornshot, venomVolley } from './specs';
import { emptyTalents } from './talents';
import { idleCommand, type EnemyState, type PlayerCommand, type ProjectileState, type SimState } from './types';
import { createSimState, stepSim } from './world';

/**
 * The Ranger's cards (the cards item: each card's effect), with no specialization anywhere: Snare
 * Trap, Bramble Rain, Storm Volley, Venom Volley and Gale Step act when their card is on the slot that
 * fired (a Volley's arrows carry it), never for the class's own Volley or Disengage; Thornshot, Marked
 * and the upgrades once learned.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });
const DT = 1 / 60;

function ranger(cards: string[], slotted?: [string, string]): Loadout {
  const x = xpForLevel(50);
  return {
    name: 'r',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item('oak-shortbow') }),
    maxHp: 100,
    heroClass: 'ranger',
    look: ['oak-shortbow'],
    cards,
    ...(slotted ? { slotted } : {}),
  };
}

function foe(s: SimState, x: number, z: number, kind: EnemyKind = 'grunt'): EnemyState {
  const e = createEnemy(s, world, kind, x, z, 0);
  Object.assign(e, { x, z, y: 0, ai: 'chase', aiTime: 0, cooldown: 0 });
  e.hp = e.maxHp = 10000;
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return e;
}

function scene(cards: string[], slotted?: [string, string]) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', ranger(cards, slotted), false);
  p.style = 'bow';
  p.invulnTime = 0;
  p.magicka = 1000;
  const e = foe(s, p.x, p.z - 3);
  e.y = p.y;
  return { s, p, e };
}

const press = (over: Partial<PlayerCommand>): PlayerCommand => ({ ...idleCommand(), aimX: 0, aimZ: -1, ...over });

function fire(s: SimState, slot: 0 | 1, ticks = 30): void {
  for (let i = 0; i < ticks; i++) stepSim(s, { p1: press(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) }, DT, world);
}

const arrow = (over: Partial<ProjectileState> = {}): ProjectileState =>
  ({ kind: 'arrow', style: 'bow', owner: 'p1', damage: 10, hitIds: [], marks: true, charged: false, ...over }) as ProjectileState;

describe("the Ranger's ability cards", () => {
  it("Snare Trap on its slot leaves a trap where he stood; the class's own Disengage none", () => {
    const plain = scene(['ranger.snare-trap']);
    fire(plain.s, 1);
    expect(plain.s.snares).toBeUndefined();
    const trap = scene(['ranger.snare-trap'], ['volley', 'ranger.snare-trap']);
    fire(trap.s, 1);
    expect(trap.p.abilityCard).toBe('ranger.snare-trap');
    expect(trap.s.snares).toHaveLength(1);
  });

  it('Iron Jaws: two traps wait at once, and a sprung one holds longer', () => {
    const held = (cards: string[]) => {
      const { s, p, e } = scene(cards);
      p.abilityCard = 'ranger.snare-trap';
      snareTrap(s, p);
      p.x += 3;
      snareTrap(s, p);
      const traps = s.snares!.length;
      Object.assign(e, { x: s.snares![0]!.x, z: s.snares![0]!.z });
      stepSnares(s);
      return { traps, root: (e.rootUntil ?? 0) - s.time };
    };
    const one = held(['ranger.snare-trap']);
    const jaws = held(['ranger.snare-trap', 'ranger.iron-jaws']);
    expect(one.traps).toBe(1);
    expect(jaws.traps).toBe(2);
    expect(one.root).toBeCloseTo(tuning.specs.snareRootS);
    expect(jaws.root).toBeCloseTo(tuning.specs.treeSnareRootS);
  });

  it('Bramble Rain on its slot seeds brambles; Thicket wider and longer', () => {
    const plain = scene(['ranger.bramble-rain']);
    fire(plain.s, 0);
    expect(plain.s.brambles).toBeUndefined();
    const seed = (cards: string[]) => {
      const { s, p } = scene(cards);
      p.abilityCard = 'ranger.bramble-rain';
      brambleRain(s, p, world.colliders);
      return { r: s.brambles![0]!.radius, t: s.brambles![0]!.until - s.time };
    };
    const rain = seed(['ranger.bramble-rain']);
    const thicket = seed(['ranger.bramble-rain', 'ranger.thicket']);
    expect(rain.r).toBeCloseTo(tuning.specs.brambleRadius);
    expect(thicket.r).toBeCloseTo(tuning.specs.brambleRadius * tuning.specs.treeThicketMult);
    expect(thicket.t).toBeCloseTo(tuning.specs.treeBrambleSeconds);
  });

  it('a Volley from a card on its slot looses arrows that carry the card', () => {
    const { s } = scene(['ranger.storm-volley'], ['ranger.storm-volley', 'disengage']);
    fire(s, 0, 1);
    let loosed: ProjectileState[] = [];
    for (let i = 0; i < 60 && loosed.length === 0; i++) {
      stepSim(s, { p1: press({}) }, DT, world);
      loosed = s.projectiles.filter((pr) => pr.marks);
    }
    expect(loosed.length).toBeGreaterThan(0);
    expect(loosed.every((pr) => pr.card === 'ranger.storm-volley')).toBe(true);
  });

  it("Storm Volley's arrows arc on to the next enemy; Forked Lightning to two more", () => {
    const struck = (cards: string[], card?: string) => {
      const { s, p, e } = scene(cards);
      const b = foe(s, e.x + 2, e.z);
      const c = foe(s, e.x + 4, e.z);
      stormChain(s, p, arrow(card ? { card } : {}), e);
      return [b, c].filter((o) => o.hp < 10000).length;
    };
    expect(struck(['ranger.storm-volley'])).toBe(0);
    expect(struck(['ranger.storm-volley'], 'ranger.storm-volley')).toBe(1);
    expect(struck(['ranger.storm-volley', 'ranger.forked-lightning'], 'ranger.storm-volley')).toBe(2);
  });

  it("Venom Volley's arrows poison; Lingering Venom builds higher and lasts longer; Toxic Bite bites harder", () => {
    const poison = (cards: string[], card?: string, n = 1) => {
      const { s, p, e } = scene(cards);
      for (let i = 0; i < n; i++) venomVolley(s, p, arrow(card ? { card } : {}), e);
      return { s, e };
    };
    expect(poison(['ranger.venom-volley']).e.venom).toBeUndefined();
    const plain = poison(['ranger.venom-volley'], 'ranger.venom-volley', 20);
    const lingering = poison(['ranger.venom-volley', 'ranger.lingering-venom'], 'ranger.venom-volley', 20);
    expect(plain.e.venom!.stacks).toBe(Math.round(tuning.specs.venomMaxStacks));
    expect(lingering.e.venom!.stacks).toBe(Math.round(tuning.specs.treeVenomStacks));
    expect(lingering.e.venom!.until - lingering.s.time).toBeCloseTo(tuning.specs.treeVenomSeconds);
    const bitten = (cards: string[]) => {
      const { s, e } = poison(cards, 'ranger.venom-volley');
      s.time = e.venom!.next;
      stepVenom(s, e, 1.8);
      return 10000 - e.hp;
    };
    expect(bitten(['ranger.venom-volley', 'ranger.toxic-bite'])).toBeCloseTo(bitten(['ranger.venom-volley']) * tuning.specs.treeVenomMult);
  });

  it("Gale Step on its slot opens a second leap; Tailwind holds it open longer; the class's own Disengage none", () => {
    const open = (cards: string[], card?: string) => {
      const { s, p } = scene(cards);
      if (card) p.abilityCard = card;
      galeStep(s, p, 0);
      return { s, p, until: (p.galeUntil ?? s.time) - s.time };
    };
    expect(open(['ranger.gale-step']).until).toBe(0);
    const gale = open(['ranger.gale-step'], 'ranger.gale-step');
    expect(gale.until).toBeCloseTo(tuning.specs.galeWindowS);
    expect(galeReady(gale.s, gale.p)).toBe(true);
    expect(open(['ranger.gale-step', 'ranger.tailwind'], 'ranger.gale-step').until).toBeCloseTo(tuning.specs.treeGaleWindowS);
  });
});

describe("the Ranger's passives", () => {
  it('Thornshot: a charged shot roots a light enemy and slows a heavier one; Deep Roots longer; Grasping Thorns roots the heavy too', () => {
    const shot = (cards: string[], kind: EnemyKind = 'grunt') => {
      const { s, p } = scene(cards);
      const e = foe(s, p.x + 2, p.z - 2, kind);
      thornshot(s, p, e);
      return { root: (e.rootUntil ?? s.time) - s.time, slow: e.slowTime };
    };
    expect(shot([]).root).toBe(0);
    expect(shot(['ranger.thornshot']).root).toBeCloseTo(tuning.specs.thornRootS);
    expect(shot(['ranger.thornshot', 'ranger.deep-roots']).root).toBeCloseTo(tuning.specs.treeThornRootS);
    expect(shot(['ranger.thornshot'], 'brute')).toMatchObject({ root: 0, slow: tuning.specs.thornSlowS });
    expect(shot(['ranger.thornshot', 'ranger.grasping-thorns'], 'brute').root).toBeCloseTo(tuning.specs.thornRootS);
  });

  it('Marked: every arrow marks, and the party hits a mark harder; Exposed harder still', () => {
    const marked = (cards: string[]) => {
      const { s, p, e } = scene(cards);
      scoutMark(s, p, e, false);
      return { live: !!e.scoutMark, mult: markedMult(s, e, p, false) };
    };
    expect(marked([]).live).toBe(false);
    expect(marked(['ranger.marked'])).toEqual({ live: true, mult: 1 + tuning.specs.markDamageBonus });
    expect(marked(['ranger.marked', 'ranger.exposed']).mult).toBeCloseTo(1 + tuning.specs.treeExposedBonus);
  });
});
