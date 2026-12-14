import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { brainFor, createEnemy, heavyNumbers, raisable } from './enemies';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { RUIN_FOLK, attackType, dressing, roleOf, roomKindIn } from './roles';

// Towns 6 (Michael's A, 14 Dec): the Mossback Treant is the Ruins' heavy, the Bone Brute's brain with
// the slowest, widest slam of the heavies, low along the ground (M1), so a jump clears it.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const god = tuning.debug.godMode;
afterEach(() => {
  tuning.debug.godMode = god;
});

function fightIn(spec: FloorSpec) {
  const level = floorLevel(spec);
  const world = buildWorld(level);
  const host = new HostSession(world, () => {}, true, () => {});
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const room = level.dungeon!.pieces[guardRoomOf(world)];
  const p = host.sim.players[0];
  const mid = openMiddle(room);
  Object.assign(p, { x: mid.x, z: mid.z, y: room.y });
  for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
  return { host, world };
}

/** A treant 2.5 m off the hero, the room sent away; runs until its slam lands or is cleared. */
function slamOn(jumpAt?: (t: number) => boolean) {
  const { host, world } = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' });
  tuning.debug.godMode = false;
  const p = host.sim.players[0];
  const t = createEnemy(host.sim, world, 'mossbackTreant', p.x + 2.5, p.z, -Math.PI / 2);
  Object.assign(t, { ai: 'chase', aiTime: 0, cooldown: 0 });
  let windAt = -1;
  let slamAt = -1;
  let hurt: { damage: number; type?: string } | undefined;
  let cleared = false;
  for (let i = 0; i < 60 * 10 && !hurt && !cleared; i++) {
    for (const e of host.sim.enemies) if (e.id !== t.id && e.ai !== 'dead') Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
    const now = host.sim.enemies.find((e) => e.id === t.id)!;
    const jump = windAt >= 0 && !!jumpAt?.(host.sim.time - windAt);
    host.onMessage('a', { k: 'input', cmds: [{ seq: i + 1, cmd: { moveX: 0, moveZ: 0, aimX: -1, aimZ: 0, attack: false, dodge: false, block: false, jump, sprint: false } }] } as never);
    host.tick();
    if (now.ai === 'slamWindup' && windAt < 0) windAt = host.sim.time;
    if (now.ai === 'slam' && windAt >= 0 && slamAt < 0) slamAt = host.sim.time;
    for (const ev of host.sim.events) {
      if (ev.kind === 'heroHurt' && ev.playerId === p.id) hurt = ev;
      if (ev.kind === 'cleared' && ev.playerId === p.id) cleared = true;
    }
  }
  return { t, windAt, slamAt, hurt, cleared };
}

describe('the Mossback Treant (towns 6)', () => {
  it('is the Ruins’ heavy, blunt, takes the Brute’s place there, and no Bone Priest raises it', () => {
    expect(roleOf('mossbackTreant')).toBe('heavy');
    expect(brainFor('mossbackTreant')).toBe(brainFor('brute'));
    expect(heavyNumbers({ kind: 'mossbackTreant' })).toBe(tuning.mossbackTreant);
    expect(attackType({ kind: 'mossbackTreant', attack: '' })).toBe('blunt');
    expect(dressing('mossbackTreant', 'druidRuins').name).toBe('Mossback Treant');
    expect(RUIN_FOLK.has('mossbackTreant')).toBe(true);
    expect(roomKindIn('brute', 'druidRuins')).toBe('mossbackTreant');
    expect(roomKindIn('brute', 'hauntedCrypt')).toBe('brute');
    // The slowest and widest of the heavies.
    for (const k of ['brute', 'ogre'] as const) {
      expect(tuning.mossbackTreant.telegraphMs).toBeGreaterThan(tuning[k].telegraphMs);
      expect(tuning.mossbackTreant.moveSpeed).toBeLessThan(tuning[k].moveSpeed);
      expect(tuning.mossbackTreant.slamRadius).toBeGreaterThan(tuning[k].slamRadius);
    }
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'mossbackTreant', ai: 'dead' } as never)).toBe(false);
  });

  it('winds up for its own telegraph and slams a hero standing still for its damage, blunt', () => {
    const { t, windAt, slamAt, hurt } = slamOn();
    expect(slamAt).toBeGreaterThan(0);
    expect(slamAt - windAt).toBeCloseTo(tuning.mossbackTreant.telegraphMs / 1000, 1);
    expect(hurt).toBeDefined();
    expect(hurt!.type).toBe('blunt');
    expect(hurt!.damage).toBeCloseTo(tuning.mossbackTreant.damage * (t.hitMult ?? 1), 5);
  });

  it('is cleared by a jump timed to its landing', () => {
    const land = tuning.mossbackTreant.telegraphMs / 1000;
    const { hurt, cleared } = slamOn((s) => s > land - 0.1 && s < land - 0.05);
    expect(hurt).toBeUndefined();
    expect(cleared).toBe(true);
  });
});
