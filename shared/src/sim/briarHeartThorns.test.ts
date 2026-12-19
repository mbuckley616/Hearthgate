import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { raiseThorns, stepThorns, thornColliders, thornPosts } from './briarHeart';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { emptyMods } from './gear';
import { stepPlayer } from './player';
import { idleCommand, type EnemyState } from './types';
import { createSimState, stepSim, worldNow } from './world';

// Towns 6 (Michael's A, 14 Dec, `docs/bosses.md` 2.6): the Briar Heart's phase 2 bramble wall. Each
// Root ring leaves a ring of thorns standing 4 s where it stopped, blunt on contact, open in a few
// gaps, so a hero who jumped the ring must still pick one.

const world = buildWorld(arena);
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const god = tuning.debug.godMode;
afterEach(() => {
  tuning.debug.godMode = god;
});
const b = tuning.briarHeart;

/** The Heart in phase `phase` with its ring due, a hero `heroAt` in front of it held there. */
function scene(phase: number, heroAt = 6) {
  tuning.debug.godMode = true;
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  s.enemies = [];
  const h = createEnemy(s, world, 'briarHeart', 0, 0, 0);
  Object.assign(h, { ai: 'chase', aiTime: 0, cooldown: 0, yaw: 0, phase, ringAt: 0, seedAt: 1e9 });
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      Object.assign(p, { x: h.x, z: h.z + heroAt, y: h.y });
      s.enemies = s.enemies.filter((e) => e === h);
      stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
    }
  };
  return { s, p, h, step };
}

/** Ticks for a ring to telegraph, roll out to its radius and be judged there. */
const ringTicks = Math.ceil((b.ringTelegraphMs / 1000 + b.ringRadius / b.ringSpeed + tuning.coop.lagGraceMs / 1000) * 60) + 4;

describe('the Briar Heart (towns 6), phase 2: the bramble wall', () => {
  it('a phase 2 Root ring leaves a ring of thorns where it stopped; a phase 1 ring leaves none', () => {
    const one = scene(1);
    one.step(ringTicks);
    expect(one.s.events.some((ev) => ev.kind === 'enemySlam') || one.h.ringAt! > 0).toBe(true);
    expect(one.s.thorns).toBeUndefined();

    const { s, h, step } = scene(2);
    let rose = false;
    for (let i = 0; i < ringTicks; i++) {
      step(1);
      rose ||= s.events.some((ev) => ev.kind === 'thornsRose' && ev.enemyId === h.id);
    }
    expect(rose).toBe(true);
    expect(s.thorns).toHaveLength(1);
    const r = s.thorns![0];
    expect(r.radius).toBe(b.ringRadius);
    expect([r.x, r.z]).toEqual([h.x, h.z]);
    expect(r.gaps).toHaveLength(b.thornGaps);
  });

  it('stands in posts with gaps at least a gap wide, and is a wall in the world everyone steps', () => {
    const { s, h } = scene(2);
    const r = raiseThorns(s, h)!;
    const posts = thornPosts(r);
    const all = Math.round((Math.PI * 2 * r.radius) / b.thornSpacingM);
    expect(posts.length).toBeLessThan(all);
    expect(posts.length).toBeGreaterThan(all / 2);
    for (const g of r.gaps) {
      const gx = r.x + Math.sin(g) * r.radius;
      const gz = r.z + Math.cos(g) * r.radius;
      // The nearest post's edge is half a gap off the gap's middle.
      const near = Math.min(...posts.map((q) => Math.hypot(q.x - gx, q.z - gz)));
      expect(near - b.thornPostRadius).toBeGreaterThanOrEqual(b.thornGapM / 2 - 0.05);
    }
    const ids = worldNow(world, s).colliders.map((c) => c.id);
    for (const c of thornColliders(r)) expect(ids).toContain(c.id);
    expect(thornColliders(r)).toBe(thornColliders(r));
  });

  it('stops a hero walking out through the thorns; a gap lets one through', () => {
    const { s, p, h } = scene(2);
    const r = raiseThorns(s, h)!;
    const w = worldNow(world, s);
    const walk = (a: number) => {
      Object.assign(p, { x: h.x + Math.sin(a) * (r.radius - 3), z: h.z + Math.cos(a) * (r.radius - 3), y: h.y, vx: 0, vz: 0, mode: 'move', rooted: undefined });
      for (let i = 0; i < 90; i++) stepPlayer(p, { ...idleCommand(), moveX: Math.sin(a), moveZ: Math.cos(a) }, 1 / 60, w, s);
      return Math.hypot(p.x - h.x, p.z - h.z);
    };
    // Halfway between two gaps is thorns.
    const wall = r.gaps[0] + Math.atan2(Math.sin(r.gaps[1] - r.gaps[0]), Math.cos(r.gaps[1] - r.gaps[0])) / 2;
    expect(walk(wall)).toBeLessThan(r.radius - b.thornPostRadius);
    expect(walk(r.gaps[0])).toBeGreaterThan(r.radius + 1);
  });

  it('pricks a hero who touches it once (blunt), withers after its time, and all of it once the Heart falls', () => {
    const { s, p, h } = scene(2);
    tuning.debug.godMode = false;
    const r = raiseThorns(s, h)!;
    const post = thornPosts(r)[0];
    // Just inside the ring, touching the first post; out of any spawn grace.
    Object.assign(p, { invulnTime: 0, invulnerable: false, x: h.x + (post.x - h.x) * (1 - (b.thornPostRadius + tuning.movement.radius) / r.radius), z: h.z + (post.z - h.z) * (1 - (b.thornPostRadius + tuning.movement.radius) / r.radius) });
    const hp = p.hp;
    stepThorns(s);
    expect(r.hit).toEqual(['p1']);
    expect(hp - p.hp).toBeCloseTo(b.thornDamage, 5);
    stepThorns(s);
    expect(hp - p.hp).toBeCloseTo(b.thornDamage, 5);
    // A hero well inside the ring is not pricked.
    const q = addPlayer(s, world, 'p2', loadout, false);
    Object.assign(q, { x: h.x + 2, z: h.z, y: h.y });
    stepThorns(s);
    expect(r.hit).toEqual(['p1']);

    s.time = r.until + 0.01;
    stepThorns(s);
    expect(s.thorns).toBeUndefined();

    raiseThorns(s, h);
    expect(s.thorns).toHaveLength(1);
    (h as EnemyState).ai = 'dead';
    stepThorns(s);
    expect(s.thorns).toBeUndefined();
  });

  it('survives JSON as a snapshot does, posts and all', () => {
    const { s, h } = scene(2);
    const r = raiseThorns(s, h)!;
    const copy = JSON.parse(JSON.stringify(s.thorns))[0];
    expect(thornPosts(copy)).toEqual(thornPosts(r));
  });
});
