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

/** The Heart where the arena has room for it, the hero `heroAt` in front of it (`across` to the side, past the arena's middle pillar); the arena's waves kept away. */
function scene(heroAt: number, across = 0) {
  tuning.debug.godMode = false;
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  // Past a new hero's spawn i-frames: the volley comes at once.
  p.invulnTime = 0;
  s.enemies = [];
  const h = createEnemy(s, world, 'briarHeart', 0, 0, 0);
  const root = { x: h.x, z: h.z };
  Object.assign(h, { ai: 'chase', aiTime: 0, cooldown: 0, yaw: 0 });
  const air = { on: false };
  const place = () => {
    Object.assign(p, { x: root.x + across, z: root.z + heroAt, y: h.y + (air.on ? tuning.jump.clearHeight + 0.6 : 0) });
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
    // The ring alone: no volley at a hero 7 m off.
    h.seedAt = Number.MAX_SAFE_INTEGER;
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
    h.seedAt = Number.MAX_SAFE_INTEGER;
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

  it('lobs three seed pods at a lone hero out of reach: one on them, two a spread either side; the one on them lands', () => {
    const b = tuning.briarHeart;
    const { s, p, h, step } = scene(12, -3);
    const hp0 = p.hp;
    let aimAt = -1;
    let pods: { x: number; z: number }[] = [];
    const landed: number[] = [];
    for (let i = 0; i < 60 * 8 && landed.length < 3; i++) {
      step(1);
      if (h.ai === 'aim' && aimAt < 0) {
        aimAt = s.time;
        pods = [...(h.circles ?? [])];
      }
      for (const e of s.events) if (e.kind === 'circleLanded' && e.enemyId === h.id) landed.push(e.caught);
      if (landed.length === 3) expect(s.time - aimAt).toBeGreaterThanOrEqual((b.seedAimMs + tuning.coop.lagGraceMs) / 1000 - 2 / 60);
    }
    expect(telegraphColour({ kind: 'briarHeart', attack: 'seeds' })).toBe('projectile');
    expect(attackType({ kind: 'briarHeart', attack: 'seeds' })).toBe('pierce');
    expect(pods.length).toBe(3);
    expect(Math.hypot(pods[0].x - p.x, pods[0].z - p.z)).toBeLessThan(1e-6);
    for (const q of pods.slice(1)) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeCloseTo(b.seedSpread, 6);
    expect(landed).toEqual([1, 0, 0]);
    expect(p.hp).toBeLessThan(hp0);
    expect(h.circles).toBeUndefined();
  });

  it('with two heroes far off, the farthest takes two pods and the next one', () => {
    const { s, p, h, root, step } = scene(14, -3);
    const q = addPlayer(s, world, 'p2', { ...loadout, name: 'q' }, false);
    let pods: { x: number; z: number }[] = [];
    for (let i = 0; i < 60 * 8 && pods.length === 0; i++) {
      Object.assign(q, { x: root.x + 8, z: root.z + 4, y: h.y, hp: Math.max(q.hp, 1) });
      step(1);
      if (h.ai === 'aim') pods = [...(h.circles ?? [])];
    }
    const near = (a: { x: number; z: number }, who: { x: number; z: number }) => Math.hypot(a.x - who.x, a.z - who.z) < 1e-6;
    expect(pods.length).toBe(3);
    expect(near(pods[0], p)).toBe(true);
    expect(near(pods[1], q)).toBe(true);
    expect(Math.hypot(pods[2].x - p.x, pods[2].z - p.z)).toBeCloseTo(tuning.briarHeart.seedSpread, 6);
  });

  it('a hero who steps out of the yellow circle before it lands is spared', () => {
    const { s, p, h, root } = scene(12, -3);
    const hp0 = p.hp;
    let back = 0;
    let landed = 0;
    // The pods lie across the line from the Heart, closer together than two circles' reach: the way out
    // is along the line, 2.5 m back toward the Heart.
    const ux = -3 / Math.hypot(3, 12);
    const uz = 12 / Math.hypot(3, 12);
    for (let i = 0; i < 60 * 8 && landed < 3; i++) {
      if (h.ai === 'aim') back = 2.5;
      Object.assign(p, { x: root.x - 3 - ux * back, z: root.z + 12 - uz * back, y: h.y });
      s.enemies = s.enemies.filter((e) => e === h);
      stepSim(s, { p1: idleCommand() }, 1 / 60, world);
      landed += s.events.filter((e) => e.kind === 'circleLanded' && e.enemyId === h.id).length;
    }
    expect(landed).toBe(3);
    expect(p.hp).toBe(hp0);
  });
});
