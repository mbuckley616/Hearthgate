import { describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, type Loadout } from './coop';
import { damageEnemy, type HitSpec } from './combat';
import { createEnemy, stepEnemies } from './enemies';
import { emptyMods } from './gear';
import type { EnemyState, PlayerState, SimState } from './types';
import { createSimState } from './world';

const world = buildWorld(arena);
const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
function scene(kind: EnemyKind): { s: SimState; p: PlayerState; e: EnemyState } {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  Object.assign(p, { x: -10, z: 3 });
  const e = createEnemy(s, world, kind, -8, 3, 0);
  Object.assign(e, { x: -8, z: 3, ai: 'chase', aiTime: 0, hp: 10_000 });
  return { s, p, e };
}

const blow = (p: PlayerState, e: EnemyState): HitSpec => ({ attackerId: p.id, damage: 10, poise: 100, knockback: 0.5, heavy: true, dirX: 1, dirZ: 0, x: e.x, y: e.y + 1, z: e.z, style: 'sword' });

/** Break its poise, then let the stagger run out. */
function breakAndRise(s: SimState, p: PlayerState, e: EnemyState): void {
  damageEnemy(s, e, blow(p, e));
  expect(e.ai).toBe('stagger');
  for (let i = 0; i < Math.ceil((tuning.combat.staggerMs / 1000) / DT) + 30 && e.ai === 'stagger'; i++) stepEnemies(s, DT, world);
  expect(e.ai).not.toBe('stagger');
}

describe('armour after a stagger (G1; Michael, 2 Nov)', () => {
  it.each(['brute', 'warden'] as const)('a %s gets up armoured: hits hurt it but neither break its poise nor push it, until the armour runs out', (kind) => {
    const { s, p, e } = scene(kind);
    breakAndRise(s, p, e);
    expect(e.armour).toBeGreaterThan(3.5);
    const hp = e.hp;
    const poise = e.poise;
    for (let i = 0; i < 5; i++) damageEnemy(s, e, blow(p, e));
    expect(e.hp).toBeLessThan(hp);
    expect(e.poise).toBe(poise);
    expect(e.ai).not.toBe('stagger');
    expect(Math.hypot(e.kbx, e.kbz)).toBeLessThan(0.01);
    for (let i = 0; i < Math.ceil(tuning.combat.postStaggerArmourMs / 1000 / DT) + 30; i++) stepEnemies(s, DT, world);
    expect(e.armour).toBeUndefined();
    e.hitstop = 0;
    damageEnemy(s, e, blow(p, e));
    expect(e.ai).toBe('stagger');
  });

  it('a grunt gets up as before', () => {
    const g = scene('grunt');
    g.e.poise = 0.1;
    breakAndRise(g.s, g.p, g.e);
    expect(g.e.armour).toBeUndefined();
  });

  it('a boss keeps its armour past the timer until it has wound up an attack and finished it (Michael, 7 Dec: stun-locked bosses)', () => {
    const { s, p, e } = scene('warden');
    breakAndRise(s, p, e);
    expect(e.armourTells).toBe(tuning.bosses.armourTells);
    // The timer runs out before it has swung: still armoured, and a party's blows still cannot break it.
    e.armour = 0.001;
    e.ai = 'chase';
    stepEnemies(s, DT, world);
    expect(e.armour).toBeDefined();
    e.hitstop = 0;
    damageEnemy(s, e, blow(p, e));
    expect(e.ai).not.toBe('stagger');
    // It winds up (its telegraph counts), the attack plays out, and only then does the armour lift.
    let told = false;
    let liftedMidAttack = false;
    for (let i = 0; i < 60 * 15 && e.armour !== undefined; i++) {
      s.events.length = 0;
      Object.assign(p, { hp: p.maxHp, mode: 'normal' });
      stepEnemies(s, DT, world);
      if (s.events.some((ev) => ev.kind === 'enemyTelegraph' && ev.enemyId === e.id)) told = true;
      if (e.armour === undefined && e.ai !== 'chase' && e.ai !== 'recover') liftedMidAttack = true;
    }
    expect(told).toBe(true);
    expect(liftedMidAttack).toBe(false);
    expect(e.armour).toBeUndefined();
    expect(e.armourTells).toBeUndefined();
  });

  it('a boss that never reaches anyone still drops its armour after the hold cap', () => {
    const { s, p, e } = scene('warden');
    breakAndRise(s, p, e);
    e.armour = -tuning.bosses.armourHoldMaxS + 0.001;
    e.armourTells = 1;
    e.ai = 'chase';
    stepEnemies(s, DT, world);
    expect(e.armour).toBeUndefined();
  });

  it('with bosses.armourTells at 0 a boss keeps the timer alone', () => {
    const was = tuning.bosses.armourTells;
    tuning.bosses.armourTells = 0;
    try {
      const { s, p, e } = scene('warden');
      breakAndRise(s, p, e);
      expect(e.armourTells).toBeUndefined();
    } finally {
      tuning.bosses.armourTells = was;
    }
  });

  it('a boss gets up armoured for longer against a bigger party; a brute keeps its own (Michael, 7 Dec)', () => {
    const base = tuning.combat.postStaggerArmourMs / 1000;
    const two = createSimState(arena, [], world);
    const p = addPlayer(two, world, 'p1', loadout, false);
    addPlayer(two, world, 'p2', loadout, false);
    Object.assign(p, { x: -10, z: 3 });
    const boss = createEnemy(two, world, 'warden', -8, 3, 0);
    Object.assign(boss, { x: -8, z: 3, ai: 'chase', aiTime: 0, hp: 10_000 });
    breakAndRise(two, p, boss);
    expect(boss.armour).toBeGreaterThan(base * (1 + tuning.bosses.extraPlayerArmour) - 0.6);
    const brute = createEnemy(two, world, 'brute', -8, 6, 0);
    Object.assign(brute, { x: -8, z: 6, ai: 'chase', aiTime: 0, hp: 10_000 });
    breakAndRise(two, p, brute);
    expect(brute.armour).toBeLessThanOrEqual(base);
    const solo = scene('warden');
    breakAndRise(solo.s, solo.p, solo.e);
    expect(solo.e.armour).toBeLessThanOrEqual(base);
  });

  it('a boss gets up from a stagger on time under a party hitstop and slows; a brute still waits them out (Michael, 7 Dec)', () => {
    const rise = (kind: EnemyKind) => {
      const { s, p, e } = scene(kind);
      damageEnemy(s, e, blow(p, e));
      expect(e.ai).toBe('stagger');
      let ticks = 0;
      for (; ticks < 60 * 20 && e.ai === 'stagger'; ticks++) {
        // A party's blows: hitstop every third tick and a staff's slow kept fresh.
        if (ticks % 3 === 0) e.hitstop = Math.max(e.hitstop, 0.03);
        e.slowTime = 2;
        stepEnemies(s, DT, world);
      }
      return ticks * DT;
    };
    const window = tuning.combat.staggerMs / 1000;
    expect(rise('warden')).toBeLessThan(window + 0.1);
    expect(rise('brute')).toBeGreaterThan(window * 1.5);
    const was = tuning.bosses.staggerRealTime;
    tuning.bosses.staggerRealTime = false;
    try {
      expect(rise('warden')).toBeGreaterThan(window * 1.5);
    } finally {
      tuning.bosses.staggerRealTime = was;
    }
  });
});
