import { afterEach, describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { levelFromFloor } from '../level/floor';
import { generateFloor, type FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from './gear';
import { createEnemy, raisable, shieldNumbers } from './enemies';
import { breakChannel } from './combat';
import { NOT_BONES, ROAD_BAND, ROAD_MINIBOSS_NAMES, attackType, dressing, eliteNumbers, minibossNames, roleOf, roomKindAt, roomKindIn } from './roles';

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
    expect(seen.has('knight')).toBe(false);
    expect(seen.has('wraith')).toBe(false);
    expect(seen.has('priest')).toBe(false);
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

describe("the road's captain (Michael's B, 7 Dec)", () => {
  it("is the road's elite on the Knight's brain, its own numbers, and no Bone Priest raises it", () => {
    expect(roleOf('banditCaptain')).toBe('elite');
    expect(attackType({ kind: 'banditCaptain', attack: '' })).toBe('blunt');
    expect(dressing('banditCaptain').name).toBe('Bandit Captain');
    expect(NOT_BONES.has('banditCaptain')).toBe(true);
    expect(eliteNumbers({ kind: 'banditCaptain' })).toBe(tuning.banditCaptain);
    expect(eliteNumbers({ kind: 'knight' })).toBe(tuning.knight);
    expect(shieldNumbers({ kind: 'banditCaptain' })).toBe(tuning.banditCaptain);
    // Lighter than the barrow plate: quicker to start a rush and to turn, less health.
    expect(tuning.banditCaptain.maxHp).toBeLessThan(tuning.knight.maxHp);
    expect(tuning.banditCaptain.chargeTelegraphMs).toBeLessThan(tuning.knight.chargeTelegraphMs);
    expect(tuning.banditCaptain.turnRateDeg).toBeGreaterThan(tuning.knight.turnRateDeg);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'banditCaptain', ai: 'dead' } as never)).toBe(false);
  });

  it("stands in a road's Knights, the mini-boss's included, under a road name; off the road the Knight stays", () => {
    expect(roomKindIn('knight', 'hauntedCrypt', true)).toBe('banditCaptain');
    expect(roomKindIn('knight', 'hauntedCrypt')).toBe('knight');
    expect(roomKindIn('knight', 'goblinWarrens')).toBe('chieftain');
    expect(minibossNames('hauntedCrypt', true)).toBe(ROAD_MINIBOSS_NAMES);
    // As many names as the Crypt's, so a seed draws the same place in the list.
    expect(ROAD_MINIBOSS_NAMES.length).toBe(minibossNames('hauntedCrypt').length);
  });

  it('rushes from afar on its own wind-up and lands no more than its own rush or bash', () => {
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const cap = createEnemy(host.sim, world, 'banditCaptain', p.x + 7, p.z, -Math.PI / 2);
    expect(cap.maxHp).toBeGreaterThan(0);
    const hp0 = p.hp;
    let rushed = false;
    let windupTicks = 0;
    for (let i = 0; i < 60 * 15 && p.hp === hp0; i++) {
      for (const e of host.sim.enemies) if (e.id !== cap.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      host.tick();
      if (cap.ai === 'chargeWindup') windupTicks++;
      if (cap.ai === 'charge') rushed = true;
    }
    expect(rushed).toBe(true);
    // Its wind-up runs on its own numbers, not the Knight's longer one.
    expect(windupTicks / 60).toBeLessThan(tuning.knight.chargeTelegraphMs / 1000);
    expect(hp0 - p.hp).toBeGreaterThan(0);
    const most = Math.max(tuning.banditCaptain.chargeDamage, tuning.banditCaptain.bashDamage);
    expect(hp0 - p.hp).toBeLessThanOrEqual(most * (cap.hitMult ?? 1) * 1.5 + 1e-9);
  });
});

describe("the road's hedge witch (Michael's B, 7 Dec)", () => {
  it("is the road's caster on the Wraith's brain, her own numbers, and no Bone Priest raises her", () => {
    expect(roleOf('hedgeWitch')).toBe('caster');
    expect(attackType({ kind: 'hedgeWitch', attack: '' })).toBe('magic');
    expect(dressing('hedgeWitch').name).toBe('Hedge Witch');
    expect(NOT_BONES.has('hedgeWitch')).toBe(true);
    expect(roomKindIn('wraith', 'hauntedCrypt', true)).toBe('hedgeWitch');
    expect(roomKindIn('wraith', 'hauntedCrypt')).toBe('wraith');
    expect(roomKindIn('wraith', 'goblinWarrens')).toBe('shaman');
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'hedgeWitch', ai: 'dead' } as never)).toBe(false);
  });

  it('channels a circle at a hero from range that bursts for her own damage, and never Chills', () => {
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    tuning.debug.godMode = false;
    const witch = createEnemy(host.sim, world, 'hedgeWitch', p.x + 8, p.z, -Math.PI / 2);
    const hp0 = p.hp;
    let channel = 0;
    let landed = false;
    for (let i = 0; i < 60 * 15 && !landed; i++) {
      for (const e of host.sim.enemies) if (e.id !== witch.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      // The hero stands still in the circle.
      Object.assign(p, { vx: 0, vz: 0 });
      host.tick();
      if (witch.ai === 'chant') channel++;
      if (host.sim.events.some((ev) => ev.kind === 'circleLanded' && ev.enemyId === witch.id)) landed = true;
    }
    expect(landed).toBe(true);
    // Her channel is her own: longer than the Shaman's, shorter than the Wraith's.
    expect(channel / 60).toBeGreaterThanOrEqual(tuning.hedgeWitch.channelMs / 1000);
    expect(channel / 60).toBeLessThan((tuning.wraith.channelMs + tuning.coop.lagGraceMs) / 1000);
    expect(p.chill ?? 0).toBe(0);
    for (let i = 0; i < 30; i++) host.tick();
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.hedgeWitch.circleDamage * (witch.hitMult ?? 1) * 1.5 + 1e-9);
  });
});

describe("the road's hornblower (Michael's B, 7 Dec)", () => {
  it("leads the road's band, raises nothing, and no Bone Priest raises it", () => {
    expect(roleOf('hornblower')).toBe('leader');
    expect(dressing('hornblower').name).toBe('Bandit Hornblower');
    expect(NOT_BONES.has('hornblower')).toBe(true);
    expect(roomKindIn('priest', 'hauntedCrypt', true)).toBe('hornblower');
    expect(roomKindIn('priest', 'hauntedCrypt')).toBe('priest');
    expect(roomKindIn('priest', 'goblinWarrens')).toBe('packLeader');
    // The band is the road's kinds, the horn among them (a second hornblower is rallied too).
    for (const k of ['bandit', 'banditArcher', 'banditGuard', 'banditCaptain', 'hedgeWitch', 'wolf', 'ogre'] as const) expect(ROAD_BAND.has(k)).toBe(true);
    expect(ROAD_BAND.has('grunt')).toBe(false);
    expect(ROAD_BAND.has('cutter')).toBe(false);
    // With a hornblower standing, a fallen bandit still stays down: nothing on a road is bones.
    const state = { enemies: [{ kind: 'hornblower', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'bandit', ai: 'dead' } as never)).toBe(false);
  });

  function hornScene() {
    const { host, world } = gatehouse(road(1077));
    const p = host.sim.players[0];
    for (const e of host.sim.enemies) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false, ai: 'dead', hp: 0 });
    const horn = createEnemy(host.sim, world, 'hornblower', p.x + 6, p.z, -Math.PI / 2);
    const band = createEnemy(host.sim, world, 'bandit', p.x + 4, p.z + 1, -Math.PI / 2);
    const skeleton = createEnemy(host.sim, world, 'grunt', p.x + 4, p.z - 1, -Math.PI / 2);
    return { host, p, horn, band, skeleton };
  }

  it("draws breath and blows, rallying the band in its ring and none else, steadied; the rally runs out", () => {
    const { host, horn, band, skeleton } = hornScene();
    let rally = null as null | { rallied: number };
    let breath = 0;
    for (let i = 0; i < 60 * 10 && !rally; i++) {
      for (const e of [band, skeleton]) Object.assign(e, { cooldown: 999, hasToken: false });
      band.poise = 0.5;
      host.tick();
      if (horn.ai === 'chant') breath++;
      const ev = host.sim.events.find((x) => x.kind === 'rally' && x.enemyId === horn.id);
      if (ev && ev.kind === 'rally') rally = ev;
    }
    expect(rally).not.toBeNull();
    expect(breath / 60).toBeGreaterThanOrEqual(tuning.hornblower.hornMs / 1000 - 1e-9);
    expect(band.rallyUntil).toBeDefined();
    expect(band.poise).toBe(tuning.bandit.maxPoise);
    // A Skeleton Warrior is no bandit: the horn is not its call.
    expect(skeleton.rallyUntil).toBeUndefined();
    expect(horn.rallyUntil).toBeUndefined();
    for (let i = 0; i < Math.ceil((tuning.hornblower.rallyMs / 1000) * 60) + 2; i++) {
      Object.assign(band, { cooldown: 999, hasToken: false });
      host.tick();
    }
    expect(band.rallyUntil).toBeUndefined();
  });

  it('a hit while it draws breath breaks the blast', () => {
    const { host, horn } = hornScene();
    for (let i = 0; i < 60 * 10 && horn.ai !== 'chant'; i++) host.tick();
    expect(horn.ai).toBe('chant');
    breakChannel(horn);
    expect(horn.ai).toBe('recover');
    for (let i = 0; i < 30; i++) host.tick();
    expect(host.sim.events.some((x) => x.kind === 'rally')).toBe(false);
  });

  it('a rallied bandit hits its rally harder, from the same steps', () => {
    const swing = (rallied: boolean) => {
      const { host, p, band } = hornScene();
      host.sim.enemies = host.sim.enemies.filter((e) => e.id === band.id);
      tuning.debug.godMode = false;
      Object.assign(band, { x: p.x + 1.4, z: p.z, cooldown: 0 });
      const hp0 = p.hp;
      for (let i = 0; i < 60 * 10 && p.hp === hp0; i++) {
        if (rallied) band.rallyUntil = host.sim.time + 100;
        host.tick();
      }
      return hp0 - p.hp;
    };
    const plain = swing(false);
    const rallied = swing(true);
    expect(plain).toBeGreaterThan(0);
    expect(rallied).toBeCloseTo(plain * tuning.hornblower.rallyDamageMult, 6);
  });
});
