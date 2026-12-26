import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { barkOpen } from './briarHeart';
import { damageEnemy, type HitSpec } from './combat';
import { addPlayer, type Loadout } from './coop';
import { HEART_ADDS, brainFor, createEnemy, heartAdds, nearestTarget } from './enemies';
import { emptyMods } from './gear';
import { ADD_WEAKNESS, RUIN_FOLK, lowTelegraph, roleOf, telegraphTell } from './roles';
import { idleCommand, type EnemyState, type SimState } from './types';
import { createSimState, stepSim } from './world';

// Towns 6 (Michael's A, 14 Dec, `docs/bosses.md` 2.6): the Briar Heart's phase 2, its first part. At
// 60% the stones wake and a Stone-singer comes (warded, the archer's job); while it channels, the
// Heart mends 1% a second and its bark does not open.

const world = buildWorld(arena);
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const god = tuning.debug.godMode;
afterEach(() => {
  tuning.debug.godMode = god;
});

/** The Heart, a hero `heroAt` in front of it, kept alive; the arena's waves kept away. */
function scene(heroAt = 14) {
  tuning.debug.godMode = true;
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  s.enemies = [];
  const h = createEnemy(s, world, 'briarHeart', 0, 0, 0);
  Object.assign(h, { ai: 'chase', aiTime: 0, cooldown: 0, yaw: 0 });
  const place = () => Object.assign(p, { x: h.x, z: h.z + heroAt, y: h.y });
  place();
  const keep = new Set<EnemyState>([h]);
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      place();
      for (const e of s.enemies) if (e.kind !== 'briarHeart') keep.add(e);
      s.enemies = s.enemies.filter((e) => keep.has(e));
      stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
    }
  };
  return { s, p, h, step };
}

/** A Stone-singer standing `side` m to the Heart's side, ready to channel. */
function singer(s: SimState, h: EnemyState, side = 6): EnemyState {
  const g = createEnemy(s, world, 'stoneSinger', h.x + side, h.z, 0);
  Object.assign(g, { ai: 'chase', aiTime: 0, cooldown: 0 });
  return g;
}

const hit = (style: HitSpec['style'], projectile = false): HitSpec => ({ attackerId: 'p1', damage: 10, poise: 0, knockback: 0, heavy: false, dirX: 0, dirZ: 1, x: 0, y: 1, z: 0, style, ...(projectile ? { projectile: true } : {}) });

describe('the Briar Heart (towns 6), phase 2: the stones wake', () => {
  it('the Stone-singer is a warded caster of the Ruins with a brain of its own', () => {
    expect(roleOf('stoneSinger')).toBe('caster');
    expect(ADD_WEAKNESS.stoneSinger).toBe('warded');
    expect(RUIN_FOLK.has('stoneSinger')).toBe(true);
    expect(brainFor('stoneSinger')).toBeDefined();
    expect(HEART_ADDS[0]).toBe('stoneSinger');
  });

  it('roars at 60% and raises one Stone-singer for a lone hero, once', () => {
    const { s, h, step } = scene();
    step(30);
    expect(h.phase).toBe(1);
    expect(s.enemies.some((e) => e.kind === 'stoneSinger')).toBe(false);
    h.hp = h.maxHp * (tuning.briarHeart.phase2At - 0.01);
    step(1);
    expect(h.ai).toBe('roar');
    expect(s.events.some((ev) => ev.kind === 'roar' && ev.heart && ev.phase === 2)).toBe(true);
    step(Math.ceil((tuning.briarHeart.roarMs / 1000) * 60) + 2);
    expect(h.phase).toBe(2);
    expect(heartAdds(s)).toBe(1);
    const raised = s.enemies.filter((e) => e.kind === 'stoneSinger');
    expect(raised).toHaveLength(1);
    expect(Math.hypot(raised[0].x - h.x, raised[0].z - h.z)).toBeGreaterThan(2.5);
    // It never roars again in phase 2.
    step(120);
    expect(s.enemies.filter((e) => e.kind === 'stoneSinger')).toHaveLength(1);
    expect(h.phase).toBe(2);
  });

  it('mends 1% of its health a second while a Stone-singer channels, and not otherwise', () => {
    const { s, h, step } = scene();
    h.phase = 2;
    h.hp = h.maxHp * 0.5;
    step(60);
    expect(h.hp).toBe(h.maxHp * 0.5);
    const g = singer(s, h);
    step(2);
    expect(g.ai).toBe('chant');
    const before = h.hp;
    step(60);
    expect(h.hp - before).toBeCloseTo(h.maxHp * tuning.briarHeart.mendPerS, 1);
    // An arrow breaks the channel, and the mending stops.
    damageEnemy(s, g, hit('bow', true));
    expect(g.ai).toBe('recover');
    const broken = h.hp;
    step(30);
    expect(h.hp).toBe(broken);
  });

  it('keeps its bark shut after a lash string while a Stone-singer channels', () => {
    const { s, h, step } = scene(3);
    h.phase = 2;
    const g = singer(s, h);
    // Long enough for a whole lash string, with the singer kept at its channel.
    let swings = 0;
    for (let i = 0; i < 240; i++) {
      if (g.ai !== 'chant') Object.assign(g, { ai: 'chase', cooldown: 0 });
      step(1);
      swings += s.events.filter((ev) => ev.kind === 'enemySwing' && ev.enemyId === h.id).length;
      expect(barkOpen(s, h)).toBe(false);
      expect(s.events.some((ev) => ev.kind === 'barkOpened')).toBe(false);
    }
    expect(swings).toBeGreaterThanOrEqual(3);
    expect(h.barkOpenUntil).toBeUndefined();
  });

  it('is the archer’s job: arrows 1.5x, a spell turned aside', () => {
    const { s, h } = scene();
    const g = singer(s, h);
    const hp = g.hp;
    damageEnemy(s, g, hit('staff'));
    expect(g.hp).toBe(hp);
    damageEnemy(s, g, hit('bow', true));
    expect(hp - g.hp).toBeCloseTo(10 * tuning.bosses.wardArrowMult, 5);
  });

  it('stops channelling once its Heart has fallen', () => {
    const { s, h, step } = scene();
    h.phase = 2;
    const g = singer(s, h);
    step(2);
    expect(g.ai).toBe('chant');
    h.ai = 'dead';
    step(2);
    expect(g.ai).not.toBe('chant');
  });

  it('a duo gets a Stone-singer and a Bark Elder', () => {
    const { s, h, step } = scene();
    addPlayer(s, world, 'p2', loadout, false);
    expect(heartAdds(s)).toBe(2);
    h.hp = h.maxHp * (tuning.briarHeart.phase2At - 0.01);
    step(Math.ceil((tuning.briarHeart.roarMs / 1000) * 60) + 4);
    expect(s.enemies.filter((e) => e.kind !== 'briarHeart').map((e) => e.kind).sort()).toEqual(['barkElder', 'stoneSinger']);
  });

  it('the Bark Elder is an armoured shield of the Ruins that walks at the mage', () => {
    expect(roleOf('barkElder')).toBe('shield');
    expect(ADD_WEAKNESS.barkElder).toBe('armoured');
    expect(RUIN_FOLK.has('barkElder')).toBe(true);
    expect(HEART_ADDS).toEqual(['stoneSinger', 'barkElder', 'knotling']);
    const { s, h, p } = scene();
    const mage = addPlayer(s, world, 'p2', loadout, false);
    const elder = createEnemy(s, world, 'barkElder', h.x + 6, h.z, 0);
    // The sword hero 2 m off, the mage 8 m: it means the mage all the same, while one stands.
    Object.assign(p, { x: elder.x + 2, z: elder.z, style: 'sword' });
    Object.assign(mage, { x: elder.x - 8, z: elder.z, style: 'staff' });
    expect(nearestTarget(s, elder)?.id).toBe('p2');
    mage.mode = 'down';
    expect(nearestTarget(s, elder)?.id).toBe('p1');
  });

  it('the Bark Elder is the mage’s job: a blade does little, a spell full', () => {
    const { s, h } = scene();
    const elder = createEnemy(s, world, 'barkElder', h.x + 6, h.z, 0);
    // Facing away from the blow (a push along its facing comes from behind), so its slab does not take it.
    Object.assign(elder, { ai: 'chase', yaw: 0 });
    const back = (style: HitSpec['style']): HitSpec => ({ ...hit(style), dirX: 0, dirZ: 1 });
    const hp = elder.hp;
    damageEnemy(s, elder, back('staff'));
    expect(hp - elder.hp).toBeCloseTo(10, 5);
    const mid = elder.hp;
    damageEnemy(s, elder, back('sword'));
    expect(mid - elder.hp).toBeCloseTo(10 * tuning.bosses.armourTaken, 5);
  });

  it('a trio gets all three: the singer, the Elder and a knot of three Thornlings', () => {
    const { s, h, step } = scene();
    addPlayer(s, world, 'p2', loadout, false);
    addPlayer(s, world, 'p3', loadout, false);
    expect(heartAdds(s)).toBe(3);
    h.hp = h.maxHp * (tuning.briarHeart.phase2At - 0.01);
    step(Math.ceil((tuning.briarHeart.roarMs / 1000) * 60) + 4);
    const kinds = s.enemies.filter((e) => e.kind !== 'briarHeart').map((e) => e.kind);
    expect(kinds.filter((k) => k === 'knotling')).toHaveLength(Math.round(tuning.briarHeart.knot));
    expect(kinds.filter((k) => k !== 'knotling').sort()).toEqual(['barkElder', 'stoneSinger']);
  });

  it('the knot is the blade’s job and runs at the archer', () => {
    expect(roleOf('knotling')).toBe('fodder');
    expect(RUIN_FOLK.has('knotling')).toBe(true);
    const { s, h, p } = scene();
    const archer = addPlayer(s, world, 'p2', loadout, false);
    const k = createEnemy(s, world, 'knotling', h.x + 6, h.z, 0);
    Object.assign(k, { ai: 'chase', aiTime: 0 });
    Object.assign(p, { x: k.x + 2, z: k.z, style: 'sword' });
    Object.assign(archer, { x: k.x - 9, z: k.z, style: 'bow' });
    expect(nearestTarget(s, k)?.id).toBe('p2');
    archer.mode = 'down';
    expect(nearestTarget(s, k)?.id).toBe('p1');
    // A blade's blow with no poise in it staggers one all the same; an arrow's does not.
    damageEnemy(s, k, { ...hit('bow', true), damage: 1 });
    expect(k.ai).not.toBe('stagger');
    damageEnemy(s, k, { ...hit('sword'), damage: 1 });
    expect(k.ai).toBe('stagger');
  });
});

describe('the Briar Heart (towns 6), phase 3: uprooted', () => {
  const b = tuning.briarHeart;
  /** The Heart in phase 2 just over 30%, a hero `heroAt` off and not held. */
  function uprooting(heroAt = 14) {
    const sc = scene(heroAt);
    sc.h.phase = 2;
    sc.h.hp = sc.h.maxHp * (b.phase3At - 0.01);
    return sc;
  }

  it('roars at 30% into phase 3, once, with the stones dark: its walls gone, its bark closed', () => {
    const { s, h, step } = uprooting();
    s.thorns = [{ id: 1, x: 0, y: 0, z: 0, radius: 10, gaps: [0], until: 99, hit: [] }];
    h.barkOpenUntil = s.time + 1;
    step(1);
    expect(h.ai).toBe('roar');
    expect(s.events.some((ev) => ev.kind === 'roar' && ev.heart && ev.phase === 3)).toBe(true);
    expect(s.thorns).toBeUndefined();
    expect(h.barkOpenUntil).toBeUndefined();
    step(Math.ceil((b.uprootMs / 1000) * 60) + 2);
    expect(h.phase).toBe(3);
    // No more adds, no second roar.
    expect(s.enemies.some((e) => (HEART_ADDS as readonly string[]).includes(e.kind))).toBe(false);
    step(120);
    expect(h.ai).not.toBe('roar');
  });

  it('walks on its roots to the hero it means, at its uprooted pace, and stops in lash reach', () => {
    const { s, p, h, step } = uprooting(14);
    step(Math.ceil((b.uprootMs / 1000) * 60) + 2);
    // The hero held still 11 m off across the arena; no volleys or rings, so it only walks and lashes.
    Object.assign(h, { seedAt: 1e9, ringAt: 1e9 });
    const hold = () => Object.assign(p, { x: h0x + 11, z: h0z, y: h.y, vx: 0, vz: 0 });
    const [h0x, h0z] = [h.x, h.z];
    const run = (n: number) => {
      for (let i = 0; i < n; i++) {
        hold();
        s.enemies = s.enemies.filter((e) => e === h);
        stepSim(s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1 } }, 1 / 60, world);
      }
    };
    run(60);
    const x0 = h.x;
    run(60);
    const moved = h.x - x0;
    expect(moved).toBeGreaterThan(b.uprootedSpeed * 0.8);
    expect(moved).toBeLessThan(b.uprootedSpeed * 1.05);
    let lashed = false;
    for (let i = 0; i < 60 * 12 && !lashed; i++) {
      run(1);
      lashed = h.attack === 'lash' && (h.ai === 'windup' || h.ai === 'slash1');
    }
    expect(lashed).toBe(true);
    expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeLessThanOrEqual(b.lashRange + b.radius + 0.1);
  });

  it('neither mends nor raises a wall once uprooted, and its rings come every 12 s', () => {
    const { s, h, step } = uprooting(6);
    step(Math.ceil((b.uprootMs / 1000) * 60) + 2);
    const g = singer(s, h);
    const hp = h.hp;
    h.ringAt = s.time;
    const rings: number[] = [];
    for (let i = 0; i < 60 * 30; i++) {
      step(1);
      if (s.events.some((ev) => ev.kind === 'enemySlam' && ev.enemyId === h.id)) rings.push(s.time);
      expect(s.thorns).toBeUndefined();
      expect(g.ai).not.toBe('chant');
    }
    expect(h.hp).toBeLessThanOrEqual(hp);
    expect(rings.length).toBe(2);
    // From one ring rolling out to the next: its roll, then 12 s (not phase 1's 9).
    expect(rings[1] - rings[0]).toBeGreaterThan(b.uprootedRingEveryMs / 1000);
  });

  it('sends its Stone-singers running', () => {
    const { s, p, h, step } = uprooting(6);
    step(Math.ceil((b.uprootMs / 1000) * 60) + 2);
    const g = singer(s, h, 14);
    const d0 = Math.hypot(g.x - p.x, g.z - p.z);
    step(120);
    expect(Math.hypot(g.x - p.x, g.z - p.z)).toBeGreaterThan(d0 + 2);
  });

  /** Uprooted already, a hero `at` m in front held there with `cmd`, god mode off; volleys and rings away. */
  function uprooted(at: number, cmd: Partial<ReturnType<typeof idleCommand>> = {}) {
    const sc = uprooting(at);
    sc.step(Math.ceil((b.uprootMs / 1000) * 60) + 2);
    expect(sc.h.phase).toBe(3);
    tuning.debug.godMode = false;
    Object.assign(sc.h, { seedAt: 1e9, ringAt: 1e9, ai: 'chase', cooldown: 0, yaw: 0, x: 0, z: 0 });
    const run = (n: number, each?: () => void) => {
      for (let i = 0; i < n; i++) {
        Object.assign(sc.p, { x: sc.h.x, z: sc.h.z + at, invulnTime: 0, maxHp: 1e6 }, sc.p.grounded ? { y: sc.h.y } : {});
        if (sc.p.hp < 1000) sc.p.hp = 1e6;
        sc.s.enemies = sc.s.enemies.filter((e) => e === sc.h);
        stepSim(sc.s, { p1: { ...idleCommand(), aimX: 0, aimZ: -1, ...cmd } }, 1 / 60, world);
        each?.();
      }
    };
    return { ...sc, run };
  }

  it('stamps a hero at its feet: a red low circle, blunt, and its bark parts after', () => {
    const { s, h, run } = uprooted(2);
    run(1);
    expect(h.attack).toBe('stomp');
    expect(h.ai).toBe('slamWindup');
    const tell = telegraphTell(h);
    expect(tell.colour).toBe('strike');
    expect(tell.rim).toBe(false);
    expect(tell.type).toBe('blunt');
    expect(lowTelegraph(h)).toBe(true);
    let hurt = 0;
    run(Math.ceil(((b.stompTelegraphMs + tuning.coop.lagGraceMs) / 1000) * 60) + 3, () => {
      for (const ev of s.events) if (ev.kind === 'heroHurt' && ev.playerId === 'p1') hurt += ev.damage;
    });
    expect(hurt).toBeCloseTo(b.stompDamage, 5);
    expect(h.stompAt).toBeGreaterThan(s.time + b.stompEveryMs / 1000 - 1.5);
    expect(barkOpen(s, h) || h.barkOpenUntil! > s.time - 0.5).toBe(true);
  });

  it('a jump clears its stomp', () => {
    const { s, h, p, run } = uprooted(2);
    run(1);
    expect(h.attack).toBe('stomp');
    run(Math.ceil((b.stompTelegraphMs / 1000) * 60) - 4);
    let cleared = false;
    let hurt = false;
    // Held in the air over its feet through the landing and the grace.
    for (let i = 0; i < 30; i++) {
      run(1, () => {
        cleared ||= s.events.some((ev) => ev.kind === 'cleared' && ev.playerId === 'p1');
        hurt ||= s.events.some((ev) => ev.kind === 'heroHurt' && ev.playerId === 'p1');
      });
      Object.assign(p, { grounded: false, y: h.y + 1, vy: 0 });
    }
    expect(cleared).toBe(true);
    expect(hurt).toBe(false);
  });

  it('its lash string ends on a rimmed lash that breaks a guard; the first two are blocked', () => {
    const { s, h, run } = uprooted(3.5, { block: true });
    h.stompAt = 1e9;
    const tells: boolean[] = [];
    const blocks: boolean[] = [];
    let last = '';
    run(60 * 5, () => {
      if (h.ai === 'windup' && h.attack + h.chain !== last) {
        last = h.attack + h.chain;
        tells.push(telegraphTell(h).rim);
      }
      for (const ev of s.events) if (ev.kind === 'block' && ev.playerId === 'p1') blocks.push(ev.broke);
    });
    expect(tells.slice(0, 3)).toEqual([false, false, true]);
    expect(blocks.slice(0, 3)).toEqual([false, false, true]);
  });
});
