import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { grantXp } from './combat';
import { addPlayer, type Loadout } from './coop';
import { emptyMods, heroLevel, levelFor, oneHeroXp, xpForLevel } from './gear';
import { magickaMax } from './magicka';
import { stepPlayer } from './player';
import { staminaMax } from './stamina';
import { emptyTalents } from './talents';
import { idleCommand } from './types';
import { createSimState } from './world';

const world = buildWorld(arena);
const g = tuning.progression;

function hero(xp: Loadout['xp']) {
  const s = createSimState(arena, [], world);
  const l: Loadout = { name: 'p', xp: oneHeroXp(xp), talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
  const p = addPlayer(s, world, 'p1', l, false);
  return { s, p };
}

describe('one hero level (the progression cut, item 5)', () => {
  it('an old save keeps its highest weapon level, in every weapon', () => {
    const xp = oneHeroXp({ sword: xpForLevel(3), bow: xpForLevel(12), staff: 5 });
    expect(xp).toEqual({ sword: xpForLevel(12), bow: xpForLevel(12), staff: xpForLevel(12) });
    const { p } = hero({ sword: xpForLevel(3), bow: xpForLevel(12), staff: 5 });
    expect(heroLevel(p)).toBe(12);
    p.style = 'sword';
    expect(levelFor(p.xp[p.style])).toBe(12);
  });

  it('XP goes to the hero whatever is in hand; a level grows all three bars', () => {
    const { s, p } = hero({ sword: 0, bow: 0, staff: 0 });
    expect(heroLevel(p)).toBe(1);
    const hp0 = p.maxHp;
    const mag0 = magickaMax(p);
    const stam0 = staminaMax(p);
    expect(p.magicka).toBe(mag0);
    expect(p.stamina).toBe(stam0);
    p.style = 'staff';
    grantXp(s, p, 'staff', xpForLevel(2));
    expect(p.xp).toEqual({ sword: xpForLevel(2), bow: xpForLevel(2), staff: xpForLevel(2) });
    expect(s.events.filter((e) => e.kind === 'levelUp')).toHaveLength(1);
    p.style = 'bow';
    grantXp(s, p, 'bow', xpForLevel(3) - xpForLevel(2));
    expect(heroLevel(p)).toBe(3);
    expect(s.events.filter((e) => e.kind === 'levelUp').map((e) => (e.kind === 'levelUp' ? e.level : 0))).toEqual([2, 3]);
    stepPlayer(p, idleCommand(), 1 / 60, world, s);
    expect(p.maxHp).toBe(hp0 + 2 * g.healthPerLevel);
    expect(magickaMax(p)).toBe(mag0 + 2 * g.magickaPerLevel);
    expect(staminaMax(p)).toBe(stam0 + 2 * g.staminaPerLevel);
    expect([g.healthPerLevel, g.magickaPerLevel, g.staminaPerLevel]).toEqual([10, 5, 2]);
  });

  it('a henchman still earns to its kit alone', () => {
    const { s, p } = hero({ sword: 0, bow: 0, staff: 0 });
    p.henchman = true;
    grantXp(s, p, 'bow', 50);
    expect(p.xp).toEqual({ sword: 0, bow: 50, staff: 0 });
  });
});
