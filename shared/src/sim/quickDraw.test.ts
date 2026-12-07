import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import type { HeroClass } from './classes';
import { addPlayer, type Loadout } from './coop';
import { emptyMods, xpForLevel } from './gear';
import { heavyLine } from './player';
import { emptyTalents } from './talents';
import { idleCommand, type PlayerState } from './types';
import { createSimState, stepSim } from './world';

/** Quick Draw (the Ranger's card, the cards item's last): a bow's charged shots are ready sooner. */
const world = buildWorld(arena);

function hero(cls: HeroClass, style: 'bow' | 'sword', cards: string[]) {
  const x = xpForLevel(50);
  const l: Loadout = { name: 'h', xp: { sword: x, bow: x, staff: x }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100, heroClass: cls, cards };
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', l, false);
  p.style = style;
  p.invulnTime = 0;
  p.stamina = 1000;
  return { s, p };
}

/** Hold attack from standing; the tick on which the step turns heavy, and on which it reaches charge 2. */
function hold(s: ReturnType<typeof hero>['s'], p: PlayerState): { heavy: number; charge2: number } {
  let heavy = -1;
  let charge2 = -1;
  for (let i = 0; i < 120; i++) {
    stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1, attack: i === 0, attackHeld: true } }, 1 / 60, world);
    if (heavy < 0 && p.attackCharge !== undefined) heavy = i;
    if (charge2 < 0 && p.attackCharge === 2) charge2 = i;
  }
  return { heavy, charge2 };
}

describe('Quick Draw', () => {
  it("a Ranger's bow turns heavy and reaches its second charge sooner once learned", () => {
    const plain = hero('ranger', 'bow', []);
    const quick = hero('ranger', 'bow', ['ranger.quick-draw']);
    const a = hold(plain.s, plain.p);
    const b = hold(quick.s, quick.p);
    expect(a.heavy).toBeGreaterThan(0);
    expect(a.charge2).toBeGreaterThan(a.heavy);
    expect(b.heavy).toBeGreaterThan(0);
    expect(b.heavy).toBeLessThan(a.heavy);
    expect(b.charge2).toBeLessThan(a.charge2);
    // The hold shrinks by the panel's share, to within a tick.
    const m = tuning.abilities.quickDrawMult;
    expect(Math.abs(b.heavy - a.heavy * m)).toBeLessThanOrEqual(2);
  });

  it('only the bow, and only with the card', () => {
    const c = tuning.combo;
    expect(heavyLine({ style: 'bow', heroClass: 'ranger', cards: [] }).heavyHoldMs).toBe(c.heavyHoldMs);
    expect(heavyLine({ style: 'sword', heroClass: 'ranger', cards: ['ranger.quick-draw'] }).heavyHoldMs).toBe(c.heavyHoldMs);
    const q = heavyLine({ style: 'bow', heroClass: 'ranger', cards: ['ranger.quick-draw'] });
    expect(q.heavyHoldMs).toBeCloseTo(c.heavyHoldMs * tuning.abilities.quickDrawMult);
    expect(q.chargeMs).toBeCloseTo(c.chargeMs * tuning.abilities.quickDrawMult);
  });
});
