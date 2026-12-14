import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { DungeonType } from '../level/dungeonTypes';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { raisable } from './enemies';
import { attackType, dressing, roleOf, roomKindIn } from './roles';

// Towns 6 (Michael's A, 14 Dec): the Druid Ruins' archer, the Briar Spitter, on the Skeleton Archer's
// brain with a seed pod lobbed as the Goblin Slinger lobs its stone, landing blunt where the aim locked.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

/**
 * A fight in the floor's guard room. `roster` dresses the same floor as another type: since dungeon
 * scale 3 a type also weights the kit, so the Crypt's and the Warrens' floors from one seed differ.
 */
function fightIn(spec: FloorSpec, roster?: DungeonType) {
  const level = floorLevel(spec);
  if (roster) level.dungeon!.def.spec = { ...spec, type: roster };
  const world = buildWorld(level);
  const host = new HostSession(world, () => {}, true, () => {});
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const room = level.dungeon!.pieces[guardRoomOf(world)];
  const p = host.sim.players[0];
  const mid = openMiddle(room);
  Object.assign(p, { x: mid.x, z: mid.z, y: room.y, maxHp: 10000, hp: 10000 });
  for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
  return host;
}

describe('the Briar Spitter (towns 6)', () => {
  it('is the Ruins’ archer, lobs blunt, and no Bone Priest raises it', () => {
    expect(roleOf('briarSpitter')).toBe('archer');
    expect(attackType({ kind: 'briarSpitter', attack: '' })).toBe('blunt');
    expect(dressing('briarSpitter', 'druidRuins').name).toBe('Briar Spitter');
    expect(roomKindIn('archer', 'druidRuins')).toBe('briarSpitter');
    expect(roomKindIn('archer', 'goblinWarrens')).toBe('slinger');
    expect(roomKindIn('archer', 'hauntedCrypt')).toBe('archer');
    // Rooted where it stands: slower to aim and on its feet than the slinger, a slower pod that hits harder.
    expect(tuning.briarSpitter.aimMs).toBeGreaterThan(tuning.slinger.aimMs);
    expect(tuning.briarSpitter.moveSpeed).toBeLessThan(tuning.slinger.moveSpeed);
    expect(tuning.briarSpitter.arrowSpeed).toBeLessThan(tuning.slinger.arrowSpeed);
    expect(tuning.briarSpitter.damage).toBeGreaterThan(tuning.slinger.damage);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'briarSpitter', ai: 'dead' } as never)).toBe(false);
  });

  it('stands in a Ruins room where the Crypt’s would have a Skeleton Archer', () => {
    let spitters = 0;
    for (const seed of [3, 7, 11, 19]) {
      const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3 };
      const crypt = fightIn(spec).sim.enemies;
      const ruins = fightIn(spec, 'druidRuins').sim.enemies;
      crypt.forEach((e, i) => {
        if (e.kind === 'archer') expect(ruins[i].kind).toBe('briarSpitter');
      });
      spitters += ruins.filter((e) => e.kind === 'briarSpitter').length;
      expect(ruins.some((e) => e.kind === 'archer')).toBe(false);
    }
    expect(spitters).toBeGreaterThan(0);
  });

  it('lobs a pod up and over that comes down on a hero standing still, blunt, for its damage, after its own aim', () => {
    let seed = 0;
    let host!: HostSession;
    do host = fightIn({ seed: ++seed, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' });
    while (!host.sim.enemies.some((e) => e.kind === 'briarSpitter') && seed < 40);
    const p = host.sim.players[0];
    const spitter = host.sim.enemies.find((e) => e.kind === 'briarSpitter')!;
    let launchVy: number | undefined;
    let aimAt = -1;
    let looseAt = -1;
    let landed: { damage: number; type?: string } | undefined;
    for (let i = 0; i < 60 * 20 && !landed; i++) {
      for (const e of host.sim.enemies) if (e !== spitter && e.ai !== 'dead') Object.assign(e, { x: p.x + 40, z: p.z + 40, cooldown: 99, hasToken: false });
      host.tick();
      const s = host.sim.enemies.find((e) => e.id === spitter.id)!;
      if (s.ai === 'aim' && aimAt < 0) aimAt = host.sim.time;
      const pod = host.sim.projectiles.find((pr) => pr.stone);
      if (pod && launchVy === undefined) {
        launchVy = pod.vy;
        looseAt = host.sim.time;
      }
      const hurt = host.sim.events.find((ev) => ev.kind === 'heroHurt');
      if (hurt && hurt.kind === 'heroHurt') landed = hurt;
    }
    expect(launchVy).toBeGreaterThan(0);
    expect(looseAt - aimAt).toBeGreaterThanOrEqual(tuning.briarSpitter.aimMs / 1000 - 0.05);
    expect(landed).toBeDefined();
    expect(landed!.type).toBe('blunt');
    expect(landed!.damage).toBeCloseTo(tuning.briarSpitter.damage * (spitter.hitMult ?? 1), 5);
  });
});
