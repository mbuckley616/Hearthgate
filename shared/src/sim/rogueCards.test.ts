import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { wornMods, type GearItem } from './catalogue';
import type { HitSpec } from './combat';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { deadeye, fanOfKnives, isHidden, shadowPass, shadowStrike, shadowstep, smokeBomb, stepVenom } from './specs';
import { damageEnemy } from './combat';
import { idleCommand } from './types';
import { stepSim } from './world';
import { emptyTalents } from './talents';
import type { EnemyState, ProjectileState, SimState } from './types';
import { createSimState } from './world';

/**
 * The Rogue's cards (the cards item: each card's effect), with no specialization anywhere: Smoke Bomb
 * acts when its card is on the slot that fired; From the Shadows, Deadeye and the upgrades of Shadowstep,
 * Fan of Knives, Smoke Bomb, From the Shadows and Deadeye once learned.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });

function rogue(cards: string[]): Loadout {
  const x = xpForLevel(50);
  return {
    name: 'r',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item('iron-knives') }),
    maxHp: 100,
    heroClass: 'rogue',
    look: ['iron-knives'],
    cards,
  };
}

function scene(cards: string[], d = 3) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', rogue(cards), false);
  p.style = 'bow';
  const e: EnemyState = createEnemy(s, world, 'grunt', p.x, p.z - d, 0);
  Object.assign(e, { x: p.x, z: p.z - d, y: p.y, ai: 'chase', hp: 10000, maxHp: 10000 });
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return { s, p, e };
}

const hit = (): HitSpec => ({ attackerId: 'p1', damage: 10, poise: 0, knockback: 0, heavy: false, dirX: 0, dirZ: -1, x: 0, y: 0, z: 0 });

function primed(cards: string[]): { s: SimState; mult: number; until: number } {
  const { s, p, e } = scene(cards);
  Object.assign(p, { x: e.x, z: e.z });
  shadowPass(s, p);
  const until = (p.shadowUntil ?? s.time) - s.time;
  return { s, until, mult: shadowStrike(s, p, hit()) };
}

describe("the Rogue's cards", () => {
  it('From the Shadows: a roll through an enemy primes a crit; Patient Blade waits longer; Deep Cut harder', () => {
    expect(primed([]).mult).toBe(1);
    const plain = primed(['rogue.from-the-shadows']);
    expect(plain.until).toBeCloseTo(tuning.specs.shadowWindowS);
    expect(plain.mult).toBe(tuning.specs.shadowCritMult);
    expect(primed(['rogue.from-the-shadows', 'rogue.patient-blade']).until).toBeCloseTo(tuning.specs.treeShadowWindowS);
    expect(primed(['rogue.from-the-shadows', 'rogue.deep-cut']).mult).toBe(tuning.specs.treeShadowCritMult);
  });

  it('Long Shadow: Shadowstep reaches further; Vanishing Step primes From the Shadows', () => {
    const reach = tuning.abilities.shadowstepReachM;
    const far = (tuning.specs.treeShadowstepReach - tuning.specs.shadowstepReach) / 2 + reach + 0.6;
    const stepped = (cards: string[]) => {
      const { s, p, e } = scene(cards, far);
      p.attackTarget = e.id;
      return !!shadowstep(s, p, world.colliders, true);
    };
    expect(stepped([])).toBe(false);
    expect(stepped(['rogue.long-shadow'])).toBe(true);
    const { s, p, e } = scene(['rogue.vanishing-step']);
    p.attackTarget = e.id;
    expect(shadowstep(s, p, world.colliders, true)).toBe(e);
    expect(p.shadowUntil).toBeGreaterThan(s.time);
  });

  it('Knife Storm throws more knives; Honed Knives hit harder', () => {
    const thrown = (cards: string[]) => {
      const { s, p } = scene(cards);
      fanOfKnives(s, p, true);
      return s.projectiles;
    };
    const base = thrown([]);
    expect(thrown(['rogue.knife-storm']).length).toBe(Math.round(base.length * (tuning.specs.treeFanKnives / tuning.specs.fanKnives)));
    expect(thrown(['rogue.honed-knives'])[0]!.damage).toBeCloseTo(base[0]!.damage * tuning.specs.treeKnifeMult);
  });

  it("Smoke Bomb on its slot hides him; Thick Smoke longer; Smoke Step primes From the Shadows", () => {
    const smoke = (cards: string[], card?: string) => {
      const { s, p } = scene(cards);
      if (card) p.abilityCard = card;
      smokeBomb(s, p);
      return { s, p, hidden: isHidden(s, p), for: (p.hiddenUntil ?? s.time) - s.time };
    };
    expect(smoke(['rogue.smoke-bomb']).hidden).toBe(false);
    expect(smoke(['rogue.smoke-bomb'], 'rogue.smoke-bomb').for).toBeCloseTo(tuning.specs.smokeSeconds);
    expect(smoke(['rogue.smoke-bomb', 'rogue.thick-smoke'], 'rogue.smoke-bomb').for).toBeCloseTo(tuning.specs.treeSmokeSeconds);
    const step = smoke(['rogue.smoke-bomb', 'rogue.smoke-step'], 'rogue.smoke-bomb');
    expect(step.p.shadowUntil).toBeGreaterThan(step.s.time);
    expect(shadowStrike(step.s, step.p, hit())).toBe(tuning.specs.shadowCritMult);
  });

  it("Deadeye: any knife in an enemy's back crits; Cold Eye a wider back; Killing Blow harder", () => {
    const knife = { kind: 'arrow', style: 'bow', charged: false } as ProjectileState;
    const crit = (cards: string[], offDeg: number) => {
      const { p, e } = scene(cards);
      e.yaw = 0;
      const a = (offDeg * Math.PI) / 180;
      return deadeye(p, knife, e, Math.sin(a), Math.cos(a));
    };
    expect(crit([], 0)).toBe(1);
    expect(crit(['rogue.deadeye'], 0)).toBe(tuning.specs.deadeyeCritMult);
    const between = (tuning.specs.deadeyeBackDeg + tuning.specs.treeDeadeyeBackDeg) / 2;
    expect(crit(['rogue.deadeye'], between)).toBe(1);
    expect(crit(['rogue.deadeye', 'rogue.cold-eye'], between)).toBe(tuning.specs.deadeyeCritMult);
    expect(crit(['rogue.deadeye', 'rogue.killing-blow'], 0)).toBe(tuning.specs.treeDeadeyeCritMult);
  });

  it('Venom Blades: every dagger blow or knife adds a stack of poison; Lingering Venom higher; Toxic Bite harder', () => {
    const stabbed = (cards: string[], n = 1) => {
      const { s, e } = scene(cards);
      for (let i = 0; i < n; i++) damageEnemy(s, e, { ...hit(), style: 'sword' });
      return { s, e };
    };
    expect(stabbed([]).e.venom).toBeUndefined();
    expect(stabbed(['rogue.venom-blades']).e.venom?.stacks).toBe(1);
    expect(stabbed(['rogue.venom-blades'], 20).e.venom?.stacks).toBe(Math.round(tuning.specs.venomMaxStacks));
    expect(stabbed(['rogue.venom-blades', 'rogue.lingering-venom'], 20).e.venom?.stacks).toBe(Math.round(tuning.specs.treeVenomStacks));
    // A poison's own tick adds nothing.
    const { s, e } = stabbed(['rogue.venom-blades']);
    damageEnemy(s, e, { ...hit(), style: 'bow', dot: true });
    expect(e.venom?.stacks).toBe(1);
    const bite = (cards: string[]) => {
      const t = stabbed(cards);
      const before = t.e.hp;
      t.s.time = t.e.venom!.next;
      stepVenom(t.s, t.e, 1.8);
      return before - t.e.hp;
    };
    expect(bite(['rogue.venom-blades', 'rogue.toxic-bite'])).toBeCloseTo(bite(['rogue.venom-blades']) * tuning.specs.treeVenomMult);
  });

  it('Vanish: every dodge hides him a moment, in a puff of smoke', () => {
    const dodge = (cards: string[]) => {
      const { s, p } = scene(cards, 8);
      p.stamina = 1000;
      stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1, moveX: 1, dodge: true } }, 1 / 60, world);
      expect(p.mode).toBe('dodge');
      return { hidden: isHidden(s, p), smoke: s.events.some((ev) => ev.kind === 'smokeBomb') };
    };
    expect(dodge([])).toEqual({ hidden: false, smoke: false });
    expect(dodge(['rogue.vanish'])).toEqual({ hidden: true, smoke: true });
  });
});
