import { describe, expect, it } from 'vitest';
import { ABILITIES, abilityTiming, tuning, type AbilityKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { abilityReady } from './abilities';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { magickaCost } from './magicka';
import { stepPlayer } from './player';
import { emptyTalents } from './talents';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from './types';
import { createSimState } from './world';

const world = buildWorld(arena);
const DT = 1 / 60;
const mg = tuning.magicka;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const KINDS: AbilityKind[] = ['charge', 'whirlwind', 'volley', 'disengage', 'frostRing', 'blink', 'shadowstep', 'fanOfKnives', 'bash', 'ward', 'deflect', 'quickShot', 'riposte', 'focus'];

function hero() {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  p.invulnTime = 0;
  return { s, p };
}

function step(s: SimState, p: PlayerState, cmd: Partial<PlayerCommand> = {}) {
  stepPlayer(p, { ...idleCommand(), ...cmd }, DT, world, s);
  s.time += DT;
}

describe('Magicka (the progression cut, item 3)', () => {
  it('every ability costs something, and no cooldown is over a few seconds', () => {
    for (const k of KINDS) {
      expect(magickaCost(k)).toBeGreaterThan(0);
      expect(magickaCost(k)).toBeLessThanOrEqual(mg.max);
      expect(abilityTiming(k).cooldown).toBeLessThanOrEqual(5);
    }
  });

  it('an ability spends its cost as it starts', () => {
    const { s, p } = hero();
    expect(p.magicka).toBe(mg.max);
    step(s, p, { ability1: true });
    expect(p.mode).toBe('ability');
    expect(p.magicka).toBeCloseTo(mg.max - magickaCost(ABILITIES.sword[0]), 6);
  });

  it('an ability the bar cannot pay is refused, by the host and the prediction alike', () => {
    const { s, p } = hero();
    p.magicka = magickaCost(ABILITIES.sword[0]) - 1;
    // The browser's copy is the snapshot's: plain JSON, stepped by the same code.
    const predicted: { s: SimState; p: PlayerState } = JSON.parse(JSON.stringify({ s, p }));
    predicted.p = predicted.s.players.find((q) => q.id === p.id)!;
    for (const side of [{ s, p }, predicted]) {
      expect(abilityReady(side.p, 0)).toBe(false);
      step(side.s, side.p, { ability1: true });
      expect(side.p.mode).not.toBe('ability');
      expect(side.p.cooldowns.sword[0]).toBe(0);
    }
    expect(predicted.p.magicka).toBe(p.magicka);
    // Enough back, it fires.
    const { s: s2, p: p2 } = hero();
    p2.magicka = magickaCost(ABILITIES.sword[0]);
    step(s2, p2, { ability1: true });
    expect(p2.mode).toBe('ability');
  });

  it('the off-hand ability pays too', () => {
    const { s, p } = hero();
    p.mods = { ...p.mods, offhand: 'shield' };
    p.magicka = 0;
    expect(abilityReady(p, 2)).toBe(false);
    p.magicka = mg.max;
    expect(abilityReady(p, 2)).toBe(true);
    step(s, p, { ability3: true });
    expect(p.mode).toBe('ability');
    expect(p.magicka).toBeLessThan(mg.max);
  });

  it('comes back at regenPerS a second, always, and never past the bar', () => {
    const { s, p } = hero();
    p.magicka = 10;
    for (let i = 0; i < 120; i++) step(s, p);
    expect(p.magicka).toBeCloseTo(10 + 2 * mg.regenPerS, 6);
    p.magicka = mg.max - 0.01;
    step(s, p);
    expect(p.magicka).toBe(mg.max);
  });
});
