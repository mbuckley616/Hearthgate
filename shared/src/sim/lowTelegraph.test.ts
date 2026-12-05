import { afterEach, describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { emptyMods } from './gear';
import { lowTelegraph } from './roles';
import { emptyTalents } from './talents';
import { idleCommand, type EnemyState } from './types';
import { createSimState, stepSim } from './world';

// The jump icon (menus 8) goes on exactly the blows a jump clears (M1): `lowTelegraph` names them for the views.
const world = buildWorld(arena);
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = tuning.jump.clearsLow;
afterEach(() => {
  tuning.jump.clearsLow = kept;
});

const tell = (kind: EnemyKind, ai: string, attack: string, shape = 'circle') => lowTelegraph({ kind, ai, attack, tele: { shape } });

describe('the low telegraph (menus 8)', () => {
  it('names the blows a jump clears', () => {
    expect(tell('warden', 'sweepWindup', 'sweep', 'cone')).toBe(true);
    for (const a of ['slam', 'chainSlam', 'farSlam']) expect(tell('warden', 'slamWindup', a)).toBe(true);
    expect(tell('brute', 'slamWindup', '')).toBe(true);
    expect(tell('ogre', 'slamWindup', '')).toBe(true);
    expect(tell('gravehand', 'slamWindup', 'knuckles')).toBe(true);
    expect(tell('gravehand', 'sweepWindup', 'sweep', 'cone')).toBe(true);
    expect(tell('mason', 'windup', 'string', 'circle')).toBe(true);
  });

  it('and no other', () => {
    expect(tell('gravehand', 'slamWindup', 'slam')).toBe(false);
    expect(tell('gravehand', 'aim', 'flick', 'cone')).toBe(false);
    expect(tell('mason', 'windup', 'string', 'cone')).toBe(false);
    expect(tell('mason', 'slamWindup', 'hod')).toBe(false);
    expect(tell('king', 'windup', 'string', 'cone')).toBe(false);
    expect(tell('grunt', 'windup', '', 'cone')).toBe(false);
    expect(tell('knight', 'windup', '', 'cone')).toBe(false);
    expect(tell('wardstone', 'slamWindup', '')).toBe(false);
    expect(tell('brute', 'slamWindup', '', 'none')).toBe(false);
  });

  it("agrees with the sim: the blows it names are cleared by a hero in the air", () => {
    tuning.jump.clearsLow = true;
    const cases: { kind: EnemyKind; set: (e: EnemyState, x: number, z: number) => void }[] = [
      {
        kind: 'warden',
        set: (e) => {
          Object.assign(e, { ai: 'sweepWindup', attack: 'sweep', aiTime: 99, recoverTime: 0 });
          e.tele = { shape: 'cone', x: e.x, z: e.z, radius: tuning.warden.sweepRadius, yaw: e.yaw, arcDeg: tuning.warden.sweepArcDeg };
        },
      },
      {
        kind: 'brute',
        set: (e, x, z) => {
          Object.assign(e, { ai: 'slamWindup', aiTime: 99 });
          e.tele = { shape: 'circle', x, z, radius: tuning.brute.slamRadius, yaw: e.yaw, arcDeg: 360 };
        },
      },
    ];
    for (const c of cases) {
      const s = createSimState(arena, [], world);
      const p = addPlayer(s, world, 'p1', loadout, false);
      Object.assign(p, { x: 0, z: 10, yaw: 0, invulnTime: 0 });
      const e = createEnemy(s, world, c.kind, 0, 12, Math.PI);
      Object.assign(e, { x: 0, z: 12, yaw: Math.PI, ai: 'idle', aiTime: 0, recoverTime: 99 });
      stepSim(s, { p1: { ...idleCommand(), jump: true } }, 1 / 60, world);
      for (let i = 0; i < 60 && p.y < 0.6 && p.vy > 0; i++) stepSim(s, { p1: idleCommand() }, 1 / 60, world);
      c.set(e, p.x, p.z);
      expect(lowTelegraph(e), c.kind).toBe(true);
      stepSim(s, { p1: idleCommand() }, 1 / 60, world);
      expect(s.events.some((v) => v.kind === 'cleared'), c.kind).toBe(true);
    }
  });
});
