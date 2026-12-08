import { afterEach, describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { levelFromFloor } from '../level/floor';
import { generateFloor, type FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from './gear';
import { createEnemy, raisable, shieldNumbers } from './enemies';
import { NOT_BONES, attackType, dressing, roleOf, roomKindAt, roomKindIn } from './roles';

// Towns 3, the road's band ("Wolves, an ogre, bandits", docs/towns.md): the first of it. A grey wolf
// is a charger on the Crypt Hound's brain with its own numbers, and on a road an ambush's Hounds are
// wolves and its Brutes the Warrens' ogre, from the same draws, so a seed's clearing keeps its shape.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { gate: tuning.dungeon.gatehouseBudget, god: tuning.debug.godMode };
afterEach(() => {
  tuning.dungeon.gatehouseBudget = kept.gate;
  tuning.debug.godMode = kept.god;
});

const road = (seed: number, floor = 2, floors = 2): FloorSpec => ({ seed, pieces: 16, floor, floors, road: true, difficulty: 3 });

/** The gatehouse's first band on a road's last stretch: the hero walks in and the fight starts. */
function gatehouse(spec: FloorSpec) {
  const level = levelFromFloor(generateFloor(spec));
  const layout = level.dungeon!;
  const world = buildWorld(level);
  const host = new HostSession(world, () => {}, true, () => {});
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const gate = layout.pieces[layout.def.exit];
  Object.assign(host.sim.players[0], { x: gate.spots[0].x, z: gate.spots[0].z, y: gate.y });
  for (let i = 0; i < 600 && host.sim.run.phase !== 'wave'; i++) host.tick();
  return { host, world };
}

describe("the road's wolves", () => {
  it('is a charger that bites, named for the road, and no Bone Priest raises it', () => {
    expect(roleOf('wolf')).toBe('charger');
    expect(attackType({ kind: 'wolf', attack: '' })).toBe('edge');
    expect(dressing('wolf').name).toBe('Grey Wolf');
    expect(NOT_BONES.has('wolf')).toBe(true);
    // Quicker than a hound, a shorter lunge that shoves less, and back sooner.
    expect(tuning.wolf.moveSpeed).toBeGreaterThan(tuning.hound.moveSpeed);
    expect(tuning.wolf.chargeLength).toBeLessThan(tuning.hound.chargeLength);
    expect(tuning.wolf.chargePush).toBeLessThan(tuning.hound.chargePush);
    expect(tuning.wolf.cooldownMs).toBeLessThan(tuning.hound.cooldownMs);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'wolf', ai: 'dead' } as never)).toBe(false);
  });

  it("dresses a road's Hounds as wolves and its Brutes as the ogre, and nothing off the road", () => {
    expect(roomKindIn('hound', 'hauntedCrypt', true)).toBe('wolf');
    expect(roomKindIn('brute', 'hauntedCrypt', true)).toBe('ogre');
    expect(roomKindIn('grunt', 'hauntedCrypt', true)).toBe('bandit');
    // A road's warriors are all bandits: no Crypt Ghoul takes a share of them.
    expect([0, 1, 2, 3, 4].map((n) => roomKindAt('grunt', n, 'hauntedCrypt', true))).toEqual(['bandit', 'bandit', 'bandit', 'bandit', 'bandit']);
    // And its bows bandit archers, no Cultist among them.
    expect([0, 1, 2].map((n) => roomKindAt('archer', n, 'hauntedCrypt', true))).toEqual(['banditArcher', 'banditArcher', 'banditArcher']);
    expect(roomKindIn('shieldbearer', 'hauntedCrypt', true)).toBe('banditGuard');
    expect(roomKindIn('shieldbearer', 'goblinWarrens')).toBe('potlid');
    expect([0, 1, 2, 3].map((n) => roomKindAt('hound', n, 'hauntedCrypt', true))).toEqual(['wolf', 'wolf', 'wolf', 'wolf']);
    // Off the road, the Crypt and the Warrens keep their own.
    expect(roomKindIn('hound', 'hauntedCrypt')).toBe('hound');
    expect(roomKindIn('grunt', 'goblinWarrens')).toBe('cutter');
    expect(roomKindIn('hound', 'goblinWarrens')).toBe('warPig');
    expect(roomKindIn('brute', 'goblinWarrens')).toBe('ogre');
  });

  it("puts wolves, ogres and bandits in a road's fights, and never a Hound, a Brute or a Skeleton Warrior", () => {
    tuning.dungeon.gatehouseBudget = 3;
    const seen = new Set<EnemyKind>();
    for (const seed of [11, 1077, 31337, 4242, 9]) {
      const { host } = gatehouse(road(seed));
      expect(host.sim.run.phase).toBe('wave');
      for (const e of host.sim.enemies) seen.add(e.kind);
    }
    expect(seen.has('wolf')).toBe(true);
    expect(seen.has('ogre')).toBe(true);
    expect(seen.has('hound')).toBe(false);
    expect(seen.has('brute')).toBe(false);
    expect(seen.has('bandit')).toBe(true);
    expect(seen.has('grunt')).toBe(false);
    expect(seen.has('ghoul')).toBe(false);
    expect(seen.has('banditArcher')).toBe(true);
    expect(seen.has('archer')).toBe(false);
    expect(seen.has('cultist')).toBe(false);
    expect(seen.has('shieldbearer')).toBe(false);
  });

  it('rushes for its own wind-up and bites for its own damage', () => {
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const away = () => {
      for (const e of host.sim.enemies) if (e.id !== wolf.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
    };
    const wolf = createEnemy(host.sim, world, 'wolf', p.x + 4.5, p.z, -Math.PI / 2);
    const hp0 = p.hp;
    let windAt = -1;
    let rushAt = -1;
    for (let i = 0; i < 60 * 15 && p.hp === hp0; i++) {
      away();
      host.tick();
      const w = host.sim.enemies.find((e) => e.id === wolf.id)!;
      if (w.ai === 'chargeWindup' && windAt < 0) windAt = host.sim.time;
      if (w.ai === 'charge' && windAt >= 0 && rushAt < 0) rushAt = host.sim.time;
    }
    expect(rushAt).toBeGreaterThan(0);
    expect(rushAt - windAt).toBeCloseTo(tuning.wolf.telegraphMs / 1000, 1);
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.wolf.chargeDamage * (wolf.hitMult ?? 1) * 1.5 + 1e-9);
  });
});

describe("the road's bandits", () => {
  it('is fodder with a blade, named for the road, and no Bone Priest raises it', () => {
    expect(roleOf('bandit')).toBe('fodder');
    expect(attackType({ kind: 'bandit', attack: '' })).toBe('edge');
    expect(dressing('bandit').name).toBe('Road Bandit');
    expect(NOT_BONES.has('bandit')).toBe(true);
    // A little quicker to the blow and on its feet than a skeleton, a little more to put down.
    expect(tuning.bandit.telegraphMs).toBeLessThan(tuning.grunt.telegraphMs);
    expect(tuning.bandit.moveSpeed).toBeGreaterThan(tuning.grunt.moveSpeed);
    expect(tuning.bandit.maxHp).toBeGreaterThan(tuning.grunt.maxHp);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'bandit', ai: 'dead' } as never)).toBe(false);
  });

  it('winds up for its own time and cuts for its own damage', () => {
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const bandit = createEnemy(host.sim, world, 'bandit', p.x + 1.4, p.z, -Math.PI / 2);
    const hp0 = p.hp;
    let windAt = -1;
    let cutAt = -1;
    for (let i = 0; i < 60 * 15 && p.hp === hp0; i++) {
      for (const e of host.sim.enemies) if (e.id !== bandit.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      host.tick();
      const b = host.sim.enemies.find((e) => e.id === bandit.id)!;
      if (b.ai === 'windup' && windAt < 0) windAt = host.sim.time;
      if (b.ai === 'slash1' && windAt >= 0 && cutAt < 0) cutAt = host.sim.time;
    }
    expect(cutAt).toBeGreaterThan(0);
    expect(cutAt - windAt).toBeCloseTo(tuning.bandit.telegraphMs / 1000, 1);
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.bandit.damage * (bandit.hitMult ?? 1) * 1.5 + 1e-9);
  });

  it('a bandit archer is an archer with a bow, its own draw and its own arrow', () => {
    expect(roleOf('banditArcher')).toBe('archer');
    expect(attackType({ kind: 'banditArcher', attack: '' })).toBe('pierce');
    expect(dressing('banditArcher').name).toBe('Bandit Archer');
    expect(NOT_BONES.has('banditArcher')).toBe(true);
    expect(tuning.banditArcher.aimMs).toBeLessThan(tuning.archer.aimMs);
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const bow = createEnemy(host.sim, world, 'banditArcher', p.x + 7, p.z, -Math.PI / 2);
    let aimAt = -1;
    let shotAt = -1;
    let arrow = false;
    for (let i = 0; i < 60 * 15 && shotAt < 0; i++) {
      for (const e of host.sim.enemies) if (e.id !== bow.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      host.tick();
      const b = host.sim.enemies.find((e) => e.id === bow.id)!;
      if (b.ai === 'aim' && aimAt < 0) aimAt = host.sim.time;
      if (b.ai === 'shoot' && aimAt >= 0) shotAt = host.sim.time;
      arrow ||= host.sim.projectiles.some((pr) => pr.hostile && pr.kind === 'arrow');
    }
    expect(shotAt).toBeGreaterThan(0);
    expect(shotAt - aimAt).toBeCloseTo(tuning.banditArcher.aimMs / 1000, 1);
    for (let i = 0; i < 10 && !arrow; i++) {
      host.tick();
      arrow = host.sim.projectiles.some((pr) => pr.hostile && pr.kind === 'arrow');
    }
    expect(arrow).toBe(true);
  });

  it('a bandit shieldman guards its front with a round shield, and bashes for its own numbers', () => {
    expect(roleOf('banditGuard')).toBe('shield');
    expect(attackType({ kind: 'banditGuard', attack: '' })).toBe('blunt');
    expect(dressing('banditGuard').name).toBe('Bandit Shieldman');
    expect(NOT_BONES.has('banditGuard')).toBe(true);
    expect(shieldNumbers({ kind: 'banditGuard' })).toBe(tuning.banditGuard);
    // A narrower guard than the Crypt's tall shield, and quicker to turn it.
    expect(tuning.banditGuard.guardArcDeg).toBeLessThan(tuning.shieldbearer.guardArcDeg);
    expect(tuning.banditGuard.turnRateDeg).toBeGreaterThan(tuning.shieldbearer.turnRateDeg);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'banditGuard', ai: 'dead' } as never)).toBe(false);
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const guard = createEnemy(host.sim, world, 'banditGuard', p.x + 1.6, p.z, -Math.PI / 2);
    const hp0 = p.hp;
    for (let i = 0; i < 60 * 15 && p.hp === hp0; i++) {
      for (const e of host.sim.enemies) if (e.id !== guard.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      host.tick();
    }
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.banditGuard.bashDamage * (guard.hitMult ?? 1) * 1.5 + 1e-9);
  });
});
