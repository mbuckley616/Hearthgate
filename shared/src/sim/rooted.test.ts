import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { stepPlayer } from './player';
import { rootHero } from './rooted';
import type { PlayerCommand, PlayerState, SimState } from './types';
import { createSimState } from './world';

// Towns 6 (Michael's A, 14 Dec): Rooted, the Druid Ruins' twist. A rooted hero cannot walk or roll for
// `rooted.durationS`; swings and blocks still work, and a jump tears free at once. Stepped in
// stepPlayer, so the server and prediction agree.

const world = buildWorld(arena);
const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

function scene(): { s: SimState; p: PlayerState } {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  return { s, p };
}

const cmd = (over: Partial<PlayerCommand> = {}): PlayerCommand =>
  ({ seq: 0, moveX: 0, moveZ: 0, aimX: 0, aimZ: 1, attack: false, dodge: false, block: false, jump: false, sprint: false, ...over }) as PlayerCommand;

function run(s: SimState, p: PlayerState, c: Partial<PlayerCommand>, ticks: number): void {
  for (let i = 0; i < ticks; i++) stepPlayer(p, cmd(c), DT, world, s);
}

describe('Rooted (towns 6)', () => {
  it('stops a running hero where they stand, and holds them for its time', () => {
    const { s, p } = scene();
    run(s, p, { moveZ: -1 }, 30);
    expect(Math.hypot(p.vx, p.vz)).toBeGreaterThan(1);
    rootHero(s, p);
    expect(p.rooted).toBe(tuning.rooted.durationS);
    expect(s.events.some((e) => e.kind === 'rooted' && e.playerId === p.id)).toBe(true);
    const at = { x: p.x, z: p.z };
    run(s, p, { moveZ: -1 }, Math.floor(tuning.rooted.durationS * 60) - 2);
    expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeLessThan(1e-6);
    expect(p.rooted).toBeDefined();
    run(s, p, { moveZ: -1 }, 20);
    expect(p.rooted).toBeUndefined();
    expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThan(0.2);
  });

  it('refuses a roll, but lets a swing and a block through', () => {
    const { s, p } = scene();
    rootHero(s, p);
    run(s, p, { dodge: true, moveZ: -1 }, 1);
    expect(p.mode).not.toBe('dodge');
    run(s, p, { block: true }, 2);
    expect(p.mode).toBe('guard');
    run(s, p, {}, 2);
    run(s, p, { attack: true }, 1);
    expect(p.mode).toBe('attack');
  });

  it('is torn free by a jump at once', () => {
    const { s, p } = scene();
    rootHero(s, p);
    run(s, p, { jump: true }, 1);
    expect(p.rooted).toBeUndefined();
    expect(p.grounded).toBe(false);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('does not grip a hero in the air or one who is down, and a second root restarts the clock', () => {
    const { s, p } = scene();
    run(s, p, { jump: true }, 3);
    rootHero(s, p);
    expect(p.rooted).toBeUndefined();
    const b = scene();
    b.p.mode = 'down';
    rootHero(b.s, b.p);
    expect(b.p.rooted).toBeUndefined();
    const c = scene();
    rootHero(c.s, c.p);
    run(c.s, c.p, {}, 30);
    rootHero(c.s, c.p);
    expect(c.p.rooted).toBe(tuning.rooted.durationS);
  });

  it('survives a JSON copy, so a browser taking up a snapshot predicts the same', () => {
    const { s, p } = scene();
    rootHero(s, p);
    run(s, p, {}, 10);
    const copy = JSON.parse(JSON.stringify(p)) as PlayerState;
    run(s, p, { moveX: 1 }, 20);
    run(s, copy, { moveX: 1 }, 20);
    expect(copy.x).toBe(p.x);
    expect(copy.rooted).toBe(p.rooted);
  });
});
