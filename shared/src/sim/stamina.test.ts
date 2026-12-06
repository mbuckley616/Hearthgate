import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { hurtHero } from './combat';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { stepPlayer } from './player';
import { emptyTalents } from './talents';
import { idleCommand, type PlayerCommand, type PlayerState } from './types';
import { createSimState } from './world';

const world = buildWorld(arena);
const DT = 1 / 60;
const st = tuning.stamina;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };

function hero() {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  p.invulnTime = 0;
  const step = (cmd: Partial<PlayerCommand> = {}) => {
    stepPlayer(p, { ...idleCommand(), ...cmd }, DT, world, s);
    s.time += DT;
  };
  return { s, p, step };
}

/** Run a hero dry: empty bar, run out. */
function empty(p: PlayerState) {
  p.stamina = 0;
  p.staminaOut = true;
  p.staminaIdle = 0;
}

describe('stamina (the progression cut, item 2)', () => {
  it('starts full; a dodge costs dodgeCost', () => {
    const { p, step } = hero();
    expect(p.stamina).toBe(st.max);
    step({ moveZ: 1, dodge: true });
    expect(p.mode).toBe('dodge');
    expect(p.stamina).toBeCloseTo(st.max - st.dodgeCost);
  });

  it('a moving sprint costs sprintPerS a second; a walk or a stand costs nothing', () => {
    const { p, step } = hero();
    p.yaw = 0;
    for (let i = 0; i < 60; i++) step({ moveZ: 1, aimZ: 1, sprint: true });
    expect(p.stamina).toBeCloseTo(st.max - st.sprintPerS, 0);
    const { p: q, step: stand } = hero();
    for (let i = 0; i < 60; i++) stand({ sprint: true });
    expect(q.stamina).toBe(st.max);
  });

  it('a heavy costs heavyCost as the hold turns it; a light never costs', () => {
    const { p, step } = hero();
    step({ attack: true, attackHeld: true });
    expect(p.mode).toBe('attack');
    expect(p.stamina).toBe(st.max);
    for (let i = 0; i < Math.ceil(tuning.combo.heavyHoldMs / 1000 / DT) + 2; i++) step({ attackHeld: true });
    expect(p.attackCharge).toBe(1);
    expect(p.stamina).toBeCloseTo(st.max - st.heavyCost);
    const light = hero();
    for (let i = 0; i < 40; i++) light.step({ attack: i % 10 === 0 });
    expect(light.p.stamina).toBe(st.max);
  });

  it('a blocked hit costs blockCost, a heavy blow blockHeavyCost; a parry costs nothing', () => {
    const guarded = (heavy: boolean, parry: boolean) => {
      const { s, p } = hero();
      p.mode = 'guard';
      p.parryOpen = parry;
      p.guardTime = 0;
      hurtHero(s, p, { damage: 10, heavy, fromX: p.x + Math.sin(p.yaw) * 2, fromZ: p.z + Math.cos(p.yaw) * 2 });
      return st.max - p.stamina;
    };
    expect(guarded(false, false)).toBe(st.blockCost);
    expect(guarded(true, false)).toBe(st.blockHeavyCost);
    expect(guarded(false, true)).toBe(0);
  });

  it('empty: no dodge, sprint or heavy until a third is back; a light attack still swings', () => {
    const { p, step } = hero();
    empty(p);
    step({ moveZ: 1, dodge: true });
    expect(p.mode).not.toBe('dodge');
    p.yaw = 0;
    for (let i = 0; i < 30; i++) step({ moveZ: 1, aimZ: 1 });
    const z0 = p.z;
    for (let i = 0; i < 30; i++) step({ moveZ: 1, aimZ: 1, sprint: true });
    // Faster than a run never: the sprint waits on the bar.
    expect((p.z - z0) / (30 * DT)).toBeLessThanOrEqual(tuning.movement.runSpeed + 1e-6);
    const swing = hero();
    empty(swing.p);
    swing.step({ attack: true, attackHeld: true });
    expect(swing.p.mode).toBe('attack');
    for (let i = 0; i < 30; i++) swing.step({ attackHeld: true });
    expect(swing.p.attackCharge).toBeUndefined();
    // A third back lifts the rule.
    const back = hero();
    empty(back.p);
    let ticks = 0;
    while (back.p.staminaOut && ticks < 600) {
      back.step();
      ticks++;
    }
    expect(back.p.stamina).toBeGreaterThanOrEqual(st.max * st.emptyRecoverFrac - 1e-9);
    back.step({ moveZ: 1, dodge: true });
    expect(back.p.mode).toBe('dodge');
  });

  it('regen waits regenDelayMs after a spend, then runs at regenPerS', () => {
    const { p, step } = hero();
    p.stamina = 50;
    p.staminaIdle = 0;
    for (let i = 0; i < Math.floor(st.regenDelayMs / 1000 / DT) - 1; i++) step();
    expect(p.stamina).toBe(50);
    for (let i = 0; i < 31; i++) step();
    expect(p.stamina).toBeGreaterThan(50 + st.regenPerS * 0.4);
    expect(p.stamina).toBeLessThanOrEqual(50 + st.regenPerS * 0.55);
  });

  it('dodge spam runs the bar dry, and it recovers in about 2.5 s', () => {
    const { p, step } = hero();
    let dodges = 0;
    let last = p.stamina;
    let ticks = 0;
    while (!p.staminaOut && ticks < 600) {
      step({ moveZ: 1, dodge: true });
      if (last - p.stamina > st.dodgeCost / 2) dodges++;
      last = p.stamina;
      ticks++;
    }
    expect(p.staminaOut).toBe(true);
    expect(dodges).toBe(Math.ceil(st.max / st.dodgeCost));
    // Still pressing: nothing more comes out while it is run dry.
    step({ moveZ: 1, dodge: true });
    expect(p.stamina).toBe(0);
    let t = 0;
    while (p.stamina < st.max && t < 600) {
      step();
      t++;
    }
    // 0.6 s of rest and 2 s of regen: "empty to full in about 2.5 s" (docs/progression.md).
    expect(t * DT).toBeLessThanOrEqual(2.65);
    expect(t * DT).toBeGreaterThanOrEqual(2.4);
  });
});
