import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { wornMods, type GearItem } from './catalogue';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { spawnBolt, stepProjectiles } from './projectiles';
import { attunedElement, bloomSelfHeal, stepGroves, warlockHex } from './specs';
import { skeletonCap } from './summons';
import { emptyTalents } from './talents';
import { idleCommand, type EnemyState, type PlayerCommand, type PlayerState, type ProjectileState, type SimState } from './types';
import { createSimState, stepSim } from './world';

/**
 * The Sorceress's cards (the cards item: each card's effect), with no specialization anywhere: the
 * rings (Thorn, Curse, Grave Call) and the Blinks (Wild Growth, Shadow Swap, Bone Step, Fire Step) act
 * when their card is on the slot that fired, never for the class's own Frost Ring or Blink; Bloom,
 * Leech, Strangling Thorns, Lifespring, Binding Swap, Legion and Corpse Burst once learned; the
 * attunement worn gives the bolts its element.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });
const DT = 1 / 60;

function sorceress(cards: string[], slotted?: [string, string], attunement?: string): Loadout {
  const x = xpForLevel(50);
  return {
    name: 's',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item('oak-staff') }),
    maxHp: 100,
    heroClass: 'sorceress',
    look: ['oak-staff'],
    cards,
    ...(slotted ? { slotted } : {}),
    ...(attunement ? { attunement } : {}),
  };
}

function grunt(s: SimState, x: number, z: number): EnemyState {
  const e = createEnemy(s, world, 'grunt', x, z, 0);
  Object.assign(e, { x, z, y: 0, ai: 'chase', aiTime: 0, cooldown: 0 });
  e.hp = e.maxHp = 10000;
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return e;
}

function scene(l: Loadout, d = 3) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', l, false);
  p.style = 'staff';
  p.invulnTime = 0;
  p.magicka = 1000;
  const e = grunt(s, p.x, p.z - d);
  e.y = p.y;
  return { s, p, e };
}

const press = (over: Partial<PlayerCommand>): PlayerCommand => ({ ...idleCommand(), aimX: 0, aimZ: -1, ...over });

function fire(s: SimState, slot: 0 | 1, ticks = 90): void {
  for (let i = 0; i < ticks; i++) stepSim(s, { p1: press(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) }, DT, world);
}

/** Press 2 (the Blink) and step until it has gone off. */
function untilFired(s: SimState, p: PlayerState): void {
  fire(s, 1, 1);
  for (let i = 0; i < 60 && !p.abilityFired; i++) stepSim(s, { p1: press({}) }, DT, world);
}

const ring = (card: string) => [card, 'blink'] as [string, string];
const blink = (card: string) => ['frostRing', card] as [string, string];

describe("the Sorceress's ring cards", () => {
  it("Curse Ring on its slot hexes and freezes nothing; the class's own Frost Ring freezes and hexes nothing", () => {
    const plain = scene(sorceress(['sorceress.curse-ring']));
    fire(plain.s, 0, 30);
    expect(plain.e.hex).toBeUndefined();
    expect(plain.e.frozen).toBeGreaterThan(0);

    const curse = scene(sorceress(['sorceress.curse-ring'], ring('sorceress.curse-ring')));
    fire(curse.s, 0, 30);
    expect(curse.p.abilityCard).toBe('sorceress.curse-ring');
    expect(curse.e.hex?.by).toBe('p1');
    expect(curse.e.frozen).toBe(0);
  });

  it('Thorn Ring on its slot roots a light enemy; Strangling Thorns holds it longer', () => {
    const rooted = (cards: string[]) => {
      const { s, e } = scene(sorceress(cards, ring('sorceress.thorn-ring')));
      fire(s, 0, 30);
      return e.rootUntil ?? 0;
    };
    const plain = scene(sorceress(['sorceress.thorn-ring']));
    fire(plain.s, 0, 30);
    expect(plain.e.rootUntil).toBeUndefined();
    const short = rooted(['sorceress.thorn-ring']);
    expect(short).toBeGreaterThan(0);
    expect(rooted(['sorceress.thorn-ring', 'sorceress.strangling-thorns']) - short).toBeCloseTo(tuning.specs.treeThornRingRootS - tuning.specs.thornRingRootS, 3);
  });

  it('Grave Call on its slot raises a skeleton; Legion lets one more stand; the class\'s ring raises none', () => {
    const plain = scene(sorceress(['sorceress.grave-call']));
    fire(plain.s, 0, 30);
    expect(plain.s.players.some((o) => o.summon)).toBe(false);

    const call = scene(sorceress(['sorceress.grave-call'], ring('sorceress.grave-call')));
    fire(call.s, 0, 30);
    const raised = call.s.players.filter((o) => o.summon?.owner === 'p1');
    expect(raised).toHaveLength(1);
    const life = raised[0]!.summon!.until;

    const legion = scene(sorceress(['sorceress.grave-call', 'sorceress.legion'], ring('sorceress.grave-call')));
    expect(skeletonCap(50, legion.p)).toBe(skeletonCap(50, call.p) + Math.round(tuning.necro.treeRestlessExtra));
    fire(legion.s, 0, 30);
    const long = legion.s.players.find((o) => o.summon)!;
    expect(long.summon!.until - life).toBeCloseTo(tuning.necro.treeLongLifeS - tuning.necro.skeletonLifeS, 3);
  });

  it('Corpse Burst: a crumbling skeleton hurts the enemy beside it', () => {
    const hurt = (cards: string[]) => {
      const { s, p, e } = scene(sorceress(cards, ring('sorceress.grave-call')), 6);
      fire(s, 0, 30);
      const k = s.players.find((o) => o.summon)!;
      Object.assign(e, { x: k.x, z: k.z + 0.5, hp: 10000 });
      k.summon!.until = s.time;
      stepSim(s, { p1: press({}) }, DT, world);
      expect(s.players.some((o) => o.summon)).toBe(false);
      expect(p.hp).toBeGreaterThan(0);
      return 10000 - e.hp;
    };
    expect(hurt(['sorceress.grave-call', 'sorceress.corpse-burst'])).toBeGreaterThan(hurt(['sorceress.grave-call']));
  });
});

describe("the Sorceress's Blink cards", () => {
  it('Wild Growth on its slot grows a grove where she stood; Lifespring makes it wider and heal faster', () => {
    const plain = scene(sorceress(['sorceress.wild-growth']));
    fire(plain.s, 1, 30);
    expect(plain.s.groves).toBeUndefined();

    const grove = scene(sorceress(['sorceress.wild-growth'], blink('sorceress.wild-growth')));
    fire(grove.s, 1, 30);
    expect(grove.s.groves?.[0]?.radius).toBeCloseTo(tuning.specs.groveRadius);

    const spring = scene(sorceress(['sorceress.wild-growth', 'sorceress.lifespring'], blink('sorceress.wild-growth')));
    fire(spring.s, 1, 30);
    expect(spring.s.groves?.[0]?.radius).toBeCloseTo(tuning.specs.groveRadius * tuning.specs.treeGroveRadiusMult);

    const healed = (sc: ReturnType<typeof scene>) => {
      const g = sc.s.groves![0]!;
      Object.assign(sc.p, { x: g.x, z: g.z, y: g.y, hp: 10 });
      stepGroves(sc.s, 1);
      return sc.p.hp - 10;
    };
    expect(healed(spring)).toBeCloseTo(healed(grove) * tuning.specs.treeGroveHealMult);
  });

  it('Shadow Swap on its slot trades places with the target; Binding Swap hexes it', () => {
    const plain = scene(sorceress(['sorceress.shadow-swap']));
    const stood = { x: plain.p.x, z: plain.p.z };
    untilFired(plain.s, plain.p);
    expect(Math.hypot(plain.e.x - stood.x, plain.e.z - stood.z)).toBeGreaterThan(2);

    const swap = scene(sorceress(['sorceress.shadow-swap'], blink('sorceress.shadow-swap')));
    const from = { x: swap.p.x, z: swap.p.z };
    const at = { x: swap.e.x, z: swap.e.z };
    untilFired(swap.s, swap.p);
    // Swapped on the Blink's first tick: she stands where it stood, it where she stood.
    expect(Math.hypot(swap.p.x - at.x, swap.p.z - at.z)).toBeLessThan(0.5);
    expect(Math.hypot(swap.e.x - from.x, swap.e.z - from.z)).toBeLessThan(0.5);
    expect(swap.e.hex).toBeUndefined();

    const bind = scene(sorceress(['sorceress.shadow-swap', 'sorceress.binding-swap'], blink('sorceress.shadow-swap')));
    fire(bind.s, 1, 30);
    expect(bind.e.hex?.by).toBe('p1');
  });

  it('Fire Step on its slot leaves a fire trail; Bone Step a skeleton where she stood; the class\'s Blink neither', () => {
    const plain = scene(sorceress(['sorceress.fire-step', 'sorceress.bone-step']));
    fire(plain.s, 1, 30);
    expect(plain.s.trails).toBeUndefined();
    expect(plain.s.players.some((o) => o.summon)).toBe(false);

    const step = scene(sorceress(['sorceress.fire-step'], blink('sorceress.fire-step')));
    fire(step.s, 1, 30);
    expect(step.s.trails?.[0]?.element).toBe('fire');

    const bone = scene(sorceress(['sorceress.bone-step'], blink('sorceress.bone-step')), 20);
    const from = { x: bone.p.x, z: bone.p.z };
    fire(bone.s, 1, 30);
    const k = bone.s.players.find((o) => o.summon);
    expect(k).toBeDefined();
    expect(Math.hypot(k!.x - from.x, k!.z - from.z)).toBeLessThan(1);
  });
});

describe("the Sorceress's passives and attunements", () => {
  const bolt = (owner: string): ProjectileState => ({ kind: 'bolt', style: 'staff', ownerId: owner } as unknown as ProjectileState);

  it('Bloom: her bolts heal her as they land, once learned', () => {
    const healed = (cards: string[]) => {
      const { s, p } = scene(sorceress(cards));
      p.hp = 10;
      bloomSelfHeal(s, p, bolt('p1'));
      return p.hp - 10;
    };
    expect(healed([])).toBe(0);
    expect(healed(['sorceress.bloom'])).toBeGreaterThan(0);
  });

  it('Leech: her staff hits on a hexed enemy heal her, and hex nothing themselves', () => {
    const drained = (cards: string[], hexed: boolean) => {
      const { s, p, e } = scene(sorceress(cards));
      p.hp = 10;
      warlockHex(s, e, p, { attackerId: 'p1', damage: 100, poise: 0, knockback: 0, heavy: false, style: 'staff', dirX: 0, dirZ: 1, x: 0, y: 0, z: 0 }, 100, hexed);
      expect(e.hex).toBeUndefined();
      return p.hp - 10;
    };
    expect(drained([], true)).toBe(0);
    expect(drained(['sorceress.leech'], false)).toBe(0);
    expect(drained(['sorceress.leech'], true)).toBeCloseTo(100 * tuning.specs.treeHexDrain);
  });

  it('the attunement worn gives her bolts its element; none, plain bolts', () => {
    const el = (attunement?: string) => {
      const { p } = scene(sorceress(attunement ? [attunement] : [], undefined, attunement));
      return attunedElement(p, bolt('p1'));
    };
    expect(el()).toBeUndefined();
    expect(el('sorceress.fire-bolts')).toBe('fire');
    expect(el('sorceress.frost-bolts')).toBe('frost');
    expect(el('sorceress.storm-bolts')).toBe('air');
    expect(el('sorceress.stone-bolts')).toBe('earth');
  });

  it('Fire Bolts in a fight: a bolt bursts on the enemy beside the one it hits', () => {
    const burst = (attunement?: string) => {
      const { s, p, e } = scene(sorceress(attunement ? [attunement] : [], undefined, attunement), 3);
      const other = grunt(s, e.x + 1.2, e.z);
      Object.assign(p, { mode: 'move', yaw: Math.atan2(e.x - p.x, e.z - p.z) });
      spawnBolt(s, p, { damage: 10, poise: 0.5, knockback: 0, heavy: false }, 0);
      for (let i = 0; i < 60; i++) {
        stepProjectiles(s, DT, world.colliders);
        s.time += DT;
      }
      expect(e.hp).toBeLessThan(10000);
      return 10000 - other.hp;
    };
    expect(burst()).toBe(0);
    expect(burst('sorceress.fire-bolts')).toBeGreaterThan(0);
  });
});
