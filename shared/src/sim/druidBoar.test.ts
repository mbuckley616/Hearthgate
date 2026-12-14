import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { DungeonType } from '../level/dungeonTypes';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { brainFor, createEnemy, raisable } from './enemies';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { RUIN_FOLK, attackType, dressing, roleOf, roomKindIn } from './roles';

// Towns 6 (Michael's A on the Druid Ruins' twist, 14 Dec): the Tusked Boar is the Ruins' charger, on
// the Crypt Hound's brain with its own numbers. It commits early and runs far: its line locks sooner
// than a hound's, the rush is longer and faster, it gores (pierce), and a wall stuns it longest.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const god = tuning.debug.godMode;
afterEach(() => {
  tuning.debug.godMode = god;
});

function fightIn(spec: FloorSpec, roster?: DungeonType) {
  const level = floorLevel(spec);
  if (roster) level.dungeon!.def.spec = { ...spec, type: roster };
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

describe('the Tusked Boar (towns 6)', () => {
  it('is the Ruins’ charger, gores, takes the Hound’s place there, and no Bone Priest raises it', () => {
    expect(roleOf('tuskedBoar')).toBe('charger');
    expect(brainFor('tuskedBoar')).toBe(brainFor('hound'));
    expect(attackType({ kind: 'tuskedBoar', attack: '' })).toBe('pierce');
    expect(dressing('tuskedBoar', 'druidRuins').name).toBe('Tusked Boar');
    expect(RUIN_FOLK.has('tuskedBoar')).toBe(true);
    expect(roomKindIn('hound', 'druidRuins')).toBe('tuskedBoar');
    expect(roomKindIn('hound', 'hauntedCrypt')).toBe('hound');
    expect(roomKindIn('hound', 'goblinWarrens')).toBe('warPig');
    // It commits: the line locks sooner, the rush runs farther and faster, and a wall stuns it longest.
    expect(tuning.tuskedBoar.trackFrac).toBeLessThan(tuning.hound.trackFrac);
    expect(tuning.tuskedBoar.chargeLength).toBeGreaterThan(tuning.hound.chargeLength);
    expect(tuning.tuskedBoar.chargeSpeed).toBeGreaterThan(tuning.hound.chargeSpeed);
    for (const k of ['hound', 'warPig', 'wolf'] as const) expect(tuning.tuskedBoar.wallStunMs).toBeGreaterThan(tuning[k].wallStunMs);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'tuskedBoar', ai: 'dead' } as never)).toBe(false);
  });

  it('stands in a Ruins room where the Crypt’s would have a Hound, on the same spot', () => {
    let boars = 0;
    for (const seed of [3, 7, 11, 19, 23, 31, 41, 53]) {
      const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3 };
      const crypt = fightIn(spec).host.sim.enemies;
      const ruins = fightIn(spec, 'druidRuins').host.sim.enemies;
      crypt.forEach((e, i) => {
        if (e.kind === 'hound') {
          expect(ruins[i].kind).toBe('tuskedBoar');
          expect(ruins[i].x).toBeCloseTo(e.x, 6);
          expect(ruins[i].z).toBeCloseTo(e.z, 6);
        }
      });
      boars += ruins.filter((e) => e.kind === 'tuskedBoar').length;
      expect(ruins.some((e) => e.kind === 'hound')).toBe(false);
    }
    expect(boars).toBeGreaterThan(0);
  });

  it('winds up for its own telegraph, rushes and gores a hero who stands still for its own damage, pierce', () => {
    const { host, world } = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' });
    tuning.debug.godMode = false;
    const p = host.sim.players[0];
    const boar = createEnemy(host.sim, world, 'tuskedBoar', p.x + 6, p.z, -Math.PI / 2);
    const away = () => {
      for (const e of host.sim.enemies) if (e.id !== boar.id && e.ai !== 'dead') Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
    };
    let windAt = -1;
    let rushAt = -1;
    let gored: { damage: number; type?: string } | undefined;
    for (let i = 0; i < 60 * 15 && !gored; i++) {
      away();
      host.tick();
      const b = host.sim.enemies.find((e) => e.id === boar.id)!;
      if (b.ai === 'chargeWindup' && windAt < 0) windAt = host.sim.time;
      if (b.ai === 'charge' && windAt >= 0 && rushAt < 0) rushAt = host.sim.time;
      const hurt = host.sim.events.find((ev) => ev.kind === 'heroHurt');
      if (hurt && hurt.kind === 'heroHurt') gored = hurt;
    }
    expect(rushAt).toBeGreaterThan(0);
    expect(rushAt - windAt).toBeCloseTo(tuning.tuskedBoar.telegraphMs / 1000, 1);
    expect(gored).toBeDefined();
    expect(gored!.type).toBe('pierce');
    expect(gored!.damage).toBeCloseTo(tuning.tuskedBoar.chargeDamage * (boar.hitMult ?? 1), 5);
  });
});
