import { describe, expect, it } from 'vitest';
import { abilityTiming, tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import type { HeroClass } from './classes';
import { wornMods, type GearItem } from './catalogue';
import { hurtHero } from './combat';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { xpForLevel } from './gear';
import { emptyTalents } from './talents';
import { idleCommand, type EnemyState, type SimState } from './types';
import { createSimState, stepSim } from './world';

/**
 * The cards of the cards item that had nothing to move from a specialization: Shield Slam, Triple
 * Shot, Quick Riposte and Steady Guard, each the off-hand's ability on 3 a little changed once learned.
 */
const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });

function hero(cls: HeroClass, weapon: string, offhand: string, cards: string[]): Loadout {
  const x = xpForLevel(50);
  return {
    name: 'h',
    xp: { sword: x, bow: x, staff: x },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item(weapon), shield: item(offhand) }),
    maxHp: 100,
    heroClass: cls,
    look: [weapon, offhand],
    cards,
  };
}

function scene(l: Loadout, style: 'sword' | 'bow') {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', l, false);
  p.style = style;
  p.invulnTime = 0;
  p.magicka = 1000;
  return { s, p };
}

function grunt(s: SimState, x: number, z: number): EnemyState {
  const e = createEnemy(s, world, 'grunt', x, z, 0);
  Object.assign(e, { x, z, y: 0, ai: 'chase', aiTime: 0, cooldown: 0, hp: 10000, maxHp: 10000 });
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return e;
}

function offhand(s: SimState, ticks: number): void {
  for (let i = 0; i < ticks; i++) stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1, ...(i === 0 ? { ability3: true } : {}) } }, 1 / 60, world);
}

describe('the small cards', () => {
  it("Shield Slam: the bash knocks down every enemy in front, not only the nearest", () => {
    const hurt = (cards: string[]) => {
      const { s, p } = scene(hero('knight', 'iron-sword', 'iron-kiteshield', cards), 'sword');
      expect(p.mods.offhand).toBeDefined();
      const a = grunt(s, p.x - 0.4, p.z - 1.2);
      const b = grunt(s, p.x + 0.4, p.z - 1.4);
      offhand(s, 20);
      return [a, b].filter((e) => e.hp < 10000).length;
    };
    expect(hurt([])).toBe(1);
    expect(hurt(['knight.shield-slam'])).toBe(2);
  });

  it('Triple Shot: Quick Shot looses three bolts', () => {
    const loosed = (cards: string[]) => {
      const { s, p } = scene(hero('rogue', 'iron-knives', 'oak-handCrossbow', cards), 'bow');
      expect(p.mods.offhand).toBe('handCrossbow');
      const before = s.projectiles.length;
      let most = 0;
      offhand(s, 1);
      for (let i = 0; i < 20; i++) {
        stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
        most = Math.max(most, s.projectiles.length - before);
      }
      return most;
    };
    expect(loosed([])).toBe(2);
    expect(loosed(['rogue.triple-shot'])).toBe(3);
  });

  it('Quick Riposte: the riposte comes back sooner', () => {
    const cooldown = (cards: string[]) => {
      const { s, p } = scene(hero('rogue', 'iron-daggers', 'iron-parryingDagger', cards), 'sword');
      expect(p.mods.offhand).toBe('parryingDagger');
      offhand(s, 1);
      return p.offhandCooldown ?? 0;
    };
    const plain = cooldown([]);
    expect(plain).toBeGreaterThan(0);
    expect(cooldown(['rogue.quick-riposte'])).toBeCloseTo(plain * tuning.abilities.quickRiposteCooldownMult, 1);
  });

  it('Steady Guard: the deflect parries a moment past its own window', () => {
    const parried = (cards: string[]) => {
      const { s, p } = scene(hero('ranger', 'oak-crossbow', 'leather-buckler', cards), 'bow');
      expect(p.mods.offhand).toBe('buckler');
      offhand(s, 1);
      const t = abilityTiming('deflect');
      p.abilityTime = t.windup + t.active + tuning.abilities.steadyGuardMs / 2000;
      expect(p.ability).toBe('deflect');
      return hurtHero(s, p, { damage: 5, fromX: p.x, fromZ: p.z - 1 });
    };
    expect(parried([])).not.toBe('parried');
    expect(parried(['ranger.steady-guard'])).toBe('parried');
  });
});
