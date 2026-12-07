import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { heroInvulnerable } from './combat';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { stepPlayer } from './player';
import { dodgeCancelMs } from './talents';
import { idleCommand, type PlayerState } from './types';
import { createSimState } from './world';

const world = buildWorld(arena);
const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

/** Roll forward holding the stick, and report the tick the roll ended and whether the hero stayed safe through the i-frames. */
function roll(setup: (p: PlayerState) => void = () => {}) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  p.invulnTime = 0;
  setup(p);
  stepPlayer(p, { ...idleCommand(), aimX: 0, aimZ: 1 }, DT, world, s);
  stepPlayer(p, { ...idleCommand(), moveZ: 1, dodge: true }, DT, world, s);
  expect(p.mode).toBe('dodge');
  let endedAt = -1;
  let safe = true;
  for (let t = 1; t < 40; t++) {
    stepPlayer(p, { ...idleCommand(), moveZ: 1 }, DT, world, s);
    if (endedAt < 0 && p.mode !== 'dodge') endedAt = t;
    if (t * DT * 1000 < tuning.dodge.iframesMs - DT * 1000 && !heroInvulnerable(p)) safe = false;
  }
  return { endedAt, safe, p };
}

describe('the dodge’s recovery (D9)', () => {
  it('lets a held stick end the roll at cancelAfterMs, sooner than the slice’s 240 ms', () => {
    const { endedAt } = roll();
    expect(tuning.dodge.cancelAfterMs).toBeLessThan(240);
    expect(endedAt * DT * 1000).toBeLessThan(240);
    expect(endedAt * DT * 1000).toBeGreaterThanOrEqual(tuning.dodge.cancelAfterMs - DT * 1000);
  });

  it('keeps the whole i-frame window when the roll is cut short', () => {
    expect(roll().safe).toBe(true);
  });

  it('cuts sooner with Light step, never under the floor (Michael, 28 Oct)', () => {
    const dg = tuning.dodge;
    expect(dodgeCancelMs(roll().p)).toBe(dg.cancelAfterMs);
    const five = roll((p) => (p.champion = { xp: 0, ranks: { lightstep: 5 } }));
    expect(dodgeCancelMs(five.p)).toBe(Math.max(dg.cancelFloorMs, dg.cancelAfterMs - 5 * tuning.champion.lightstepCancelMsPerRank));
    expect(dodgeCancelMs(roll((p) => (p.champion = { xp: 0, ranks: { lightstep: 99 } })).p)).toBeGreaterThanOrEqual(dg.cancelFloorMs);
    expect(five.safe).toBe(true);
  });
});
