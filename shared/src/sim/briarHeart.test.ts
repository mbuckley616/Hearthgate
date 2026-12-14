import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { barkMult, barkOpen } from './briarHeart';
import { damageEnemy, type HitSpec } from './combat';
import { addPlayer, type Loadout } from './coop';
import { brainFor, createEnemy } from './enemies';
import { emptyMods } from './gear';
import { attackType, lowTelegraph, roleOf, telegraphColour } from './roles';
import { idleCommand } from './types';
import { createSimState, stepSim } from './world';

// Towns 6 (Michael's A, 14 Dec, `docs/bosses.md` 2.6): the Briar Heart, the Ruins' boss, phase 1's
// first part. Rooted where it grew, its bark takes 0.4 of a hit and opens for 1.5x after its
// three-lash string, the tank's: edge, a red cone, blockable.

const world = buildWorld(arena);
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const god = tuning.debug.godMode;
afterEach(() => {
  tuning.debug.godMode = god;
});

/** The Heart where the arena has room for it, the hero `heroAt` in front of it; the arena's waves kept away. */
function scene(heroAt: number) {
  tuning.debug.godMode = false;
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  s.enemies = [];
  const h = createEnemy(s, world, 'briarHeart', 0, 0, 0);
  const root = { x: h.x, z: h.z };
  Object.assign(h, { ai: 'chase', aiTime: 0, cooldown: 0, yaw: 0 });
  const air = { on: false };
  const place = () => {
    Object.assign(p, { x: root.x, z: root.z + heroAt, y: h.y + (air.on ? tuning.jump.clearHeight + 0.6 : 0) });
    if (air.on) Object.assign(p, { grounded: false, vy: 0 });
  };
  place();
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      p.hp = Math.max(p.hp, 1);
      place();
      s.enemies = s.enemies.filter((e) => e === h);
      stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
    }
  };
  return { s, p, h, root, step, air };
}

const hit = (attackerId: string, knockback = 0): HitSpec => ({ attackerId, damage: 10, poise: 0, knockback, heavy: false, dirX: 0, dirZ: 1, x: 0, y: 1, z: 0, style: 'sword' });

describe('the Briar Heart (towns 6), phase 1’s lash and bark', () => {
  it('is a boss with a brain of its own whose lash is an edge strike', () => {
    expect(roleOf('briarHeart')).toBe('boss');
    expect(brainFor('briarHeart')).toBeDefined();
    expect(brainFor('briarHeart')).not.toBe(brainFor('mason'));
    expect(attackType({ kind: 'briarHeart', attack: 'lash' })).toBe('edge');
    expect(telegraphColour({ kind: 'briarHeart', attack: 'lash' })).toBe('strike');
  });

  it('never leaves its root: a hero out of reach is turned to, not walked to, and a blow does not shift it', () => {
    const { s, p, h, root, step } = scene(12);
    let swung = false;
    for (let i = 0; i < 60 * 3; i++) {
      step(1);
      if (s.events.some((e) => e.kind === 'enemySwing' && e.enemyId === h.id)) swung = true;
    }
    expect(Math.hypot(h.x - root.x, h.z - root.z)).toBeLessThan(1e-9);
    expect(swung).toBe(false);
    damageEnemy(s, h, hit(p.id, 6));
    step(30);
    expect(Math.hypot(h.x - root.x, h.z - root.z)).toBeLessThan(1e-9);
  });

  it('lashes three times at a hero in front, then its bark stands open for the window', () => {
    const { s, p, h, step } = scene(3);
    const hp0 = p.hp;
    let swings = 0;
    let opened = -1;
    for (let i = 0; i < 60 * 6 && opened < 0; i++) {
      step(1);
      swings += s.events.filter((e) => e.kind === 'enemySwing' && e.enemyId === h.id).length;
      if (s.events.some((e) => e.kind === 'barkOpened' && e.enemyId === h.id)) opened = s.time;
    }
    expect(swings).toBe(tuning.briarHeart.lashSteps);
    expect(opened).toBeGreaterThan(0);
    step(20);
    expect(p.hp).toBeLessThan(hp0);
    expect(barkOpen(s, h)).toBe(true);
    // Its window runs out: closed again `barkOpenMs` after it opened.
    step(Math.ceil((tuning.briarHeart.barkOpenMs / 1000) * 60));
    expect(barkOpen(s, h)).toBe(false);
  });

  it('takes 0.4 of a hit with its bark closed and 1.5x with it open; nothing else is touched', () => {
    const { s, p, h } = scene(12);
    expect(barkMult(s, h)).toBe(tuning.briarHeart.barkTaken);
    let hp = h.hp;
    damageEnemy(s, h, hit(p.id));
    expect(hp - h.hp).toBeCloseTo(10 * tuning.briarHeart.barkTaken, 6);
    h.barkOpenUntil = s.time + 1;
    hp = h.hp;
    s.time += 0.5;
    h.hitstop = 0;
    damageEnemy(s, h, hit(p.id));
    expect(hp - h.hp).toBeCloseTo(10 * tuning.briarHeart.barkOpenTaken, 6);
    const brute = createEnemy(s, world, 'brute', 4, 4, 0);
    expect(barkMult(s, brute)).toBe(1);
  });

  /** Runs until the first Root ring has rolled past, a hero 7 m off (out of the lash's reach). */
  function ring(inAir: boolean) {
    const { s, p, h, step, air } = scene(7);
    const hp0 = p.hp;
    let circleAt = -1;
    let rootedAt = -1;
    for (let i = 0; i < 60 * 12 && !(circleAt > 0 && h.ai === 'recover'); i++) {
      step(1);
      if (h.ai === 'chant' && circleAt < 0) circleAt = s.time;
      // Leaping as the circle shows: a hero already in the air never starts one (it means a hero on its floor).
      if (circleAt > 0) air.on = inAir;
      if (s.events.some((e) => e.kind === 'rooted' && e.playerId === p.id) && rootedAt < 0) rootedAt = s.time;
    }
    step(30);
    return { s, p, h, hp0, circleAt, rootedAt };
  }

  it('rolls a Root ring out from its feet after `ringFirstMs`: a hero it reaches on the ground is Rooted and hurt', () => {
    const b = tuning.briarHeart;
    const { p, h, hp0, circleAt, rootedAt } = ring(false);
    expect(circleAt).toBeGreaterThanOrEqual(b.ringFirstMs / 1000 - 1e-9);
    expect(rootedAt).toBeGreaterThan(0);
    // The circle, then the wave's travel to the hero's edge, then the lag grace.
    const travel = (7 - tuning.movement.radius) / b.ringSpeed;
    expect(rootedAt - circleAt).toBeGreaterThanOrEqual(b.ringTelegraphMs / 1000 + travel + tuning.coop.lagGraceMs / 1000 - 2 / 60);
    expect(p.hp).toBeLessThan(hp0);
    expect(h.ringHit).toBeUndefined();
    expect(h.ringAt).toBeGreaterThan(rootedAt);
    expect(lowTelegraph({ kind: 'briarHeart', attack: 'roots', ai: 'chant', tele: { shape: 'circle' } })).toBe(true);
    expect(telegraphColour({ kind: 'briarHeart', attack: 'roots' })).toBe('magic');
  });

  it('a hero in the air as the ring reaches them is cleared: not rooted, not hurt', () => {
    const { p, hp0, circleAt, rootedAt } = ring(true);
    expect(circleAt).toBeGreaterThan(0);
    expect(rootedAt).toBe(-1);
    expect(p.hp).toBe(hp0);
  });

  it('a hero who walks in behind the front, once it has passed, is not caught', () => {
    const { s, p, h, step } = scene(9.5);
    let rolling = -1;
    for (let i = 0; i < 60 * 12 && rolling < 0; i++) {
      step(1);
      if (h.ai === 'slam') rolling = s.time;
    }
    // Wait until the front (judged a grace late) is well past 3 m, then stand the hero at 3 m.
    while (s.time < rolling + tuning.coop.lagGraceMs / 1000 + 5 / tuning.briarHeart.ringSpeed) step(1);
    let rooted = false;
    for (let i = 0; i < 60 * 3 && h.ai === 'slam'; i++) {
      Object.assign(p, { x: h.x, z: h.z + 3, y: h.y, hp: Math.max(p.hp, 1) });
      s.enemies = s.enemies.filter((e) => e === h);
      stepSim(s, { p1: idleCommand() }, 1 / 60, world);
      if (s.events.some((e) => e.kind === 'rooted')) rooted = true;
    }
    expect(rooted).toBe(false);
  });
});
