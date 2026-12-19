import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { DungeonType } from '../level/dungeonTypes';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { jumpById } from '../game/jumps';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { raisable } from './enemies';
import { RUIN_FOLK, attackType, dressing, roleOf, roomKindIn } from './roles';

// Towns 6 (Michael's A on the Druid Ruins' twist, 14 Dec): the Ruins' roster, a kind a session. The
// Thornling is the Ruins' fodder: a knot of vines on the Skeleton Warrior's brain with its own numbers,
// spawned in a Ruins room wherever the composer puts a Skeleton Warrior.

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
  Object.assign(p, { x: mid.x, z: mid.z, y: room.y });
  for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
  return host;
}

describe('the Thornling (towns 6)', () => {
  it('is fodder that cuts, named for the Ruins, and no Bone Priest raises it', () => {
    expect(roleOf('thornling')).toBe('fodder');
    expect(attackType({ kind: 'thornling', attack: '' })).toBe('edge');
    expect(dressing('thornling', 'druidRuins').name).toBe('Thornling');
    expect(RUIN_FOLK.has('thornling')).toBe(true);
    expect(roomKindIn('grunt', 'druidRuins')).toBe('thornling');
    expect(roomKindIn('grunt', 'hauntedCrypt')).toBe('grunt');
    expect(roomKindIn('grunt', 'goblinWarrens')).toBe('cutter');
    // Every role has its Ruins kind now (towns 6): the Grove Speaker leads in the Priest's place.
    expect(roomKindIn('priest', 'druidRuins')).toBe('groveSpeaker');
    // Quick and light: under the skeleton it stands in for, and lighter than the Warrens' cutter.
    expect(tuning.thornling.maxHp).toBeLessThan(tuning.cutter.maxHp);
    expect(tuning.thornling.maxPoise).toBeLessThan(tuning.cutter.maxPoise);
    expect(tuning.thornling.moveSpeed).toBeGreaterThan(tuning.grunt.moveSpeed);
    expect(tuning.thornling.telegraphMs).toBeLessThan(tuning.grunt.telegraphMs);
    expect(tuning.thornling.knockbackTaken).toBeGreaterThan(tuning.grunt.knockbackTaken);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'grunt', ai: 'dead' } as never)).toBe(true);
    expect(raisable(state, { kind: 'thornling', ai: 'dead' } as never)).toBe(false);
  });

  it('takes the Skeleton Warrior’s place in a Ruins room, the room otherwise the Crypt’s to the spot', () => {
    let thornlings = 0;
    const share = tuning.ghoul.share;
    const cultists = tuning.cultist.share;
    const rats = tuning.rats.share;
    tuning.ghoul.share = 0;
    tuning.cultist.share = 0;
    tuning.rats.share = 0;
    try {
      for (const seed of [3, 7, 11]) {
        const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3 };
        const crypt = fightIn(spec).sim.enemies;
        const ruins = fightIn(spec, 'druidRuins').sim.enemies;
        expect(ruins.length).toBe(crypt.length);
        ruins.forEach((e, i) => {
          expect(e.kind).toBe(roomKindIn(crypt[i].kind, 'druidRuins'));
          expect(e.x).toBeCloseTo(crypt[i].x, 6);
          expect(e.z).toBeCloseTo(crypt[i].z, 6);
          if (e.kind === 'thornling') {
            thornlings++;
            expect(e.maxHp).toBeLessThan(crypt[i].maxHp);
          }
        });
        expect(crypt.some((e) => e.kind === 'thornling')).toBe(false);
        expect(ruins.some((e) => e.kind === 'grunt')).toBe(false);
      }
    } finally {
      tuning.ghoul.share = share;
      tuning.cultist.share = cultists;
      tuning.rats.share = rats;
    }
    expect(thornlings).toBeGreaterThan(0);
  });

  it('winds up for its own short telegraph and lashes for its own damage', () => {
    const host = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' });
    const p = host.sim.players[0];
    let thorn = host.sim.enemies.find((e) => e.kind === 'thornling')!;
    expect(thorn).toBeDefined();
    const hp0 = p.hp;
    let windAt = -1;
    let cutAt = -1;
    for (let i = 0; i < 60 * 20 && cutAt < 0; i++) {
      for (const e of host.sim.enemies) if (e !== thorn) Object.assign(e, { x: p.x + 40, z: p.z + 40, cooldown: 99, hasToken: false });
      host.tick();
      thorn = host.sim.enemies.find((e) => e.id === thorn.id)!;
      if (thorn.ai === 'windup' && windAt < 0) windAt = host.sim.time;
      if (thorn.ai === 'slash1' && windAt >= 0) cutAt = host.sim.time;
    }
    expect(cutAt).toBeGreaterThan(0);
    expect(cutAt - windAt).toBeCloseTo(tuning.thornling.telegraphMs / 1000, 1);
    for (let i = 0; i < 60; i++) host.tick();
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(2 * tuning.thornling.damage * (thorn.hitMult ?? 1) + 1e-9);
  });
});

describe('the druid-ruins jump (towns 6)', () => {
  it('is a Druid Ruins floor whose rooms spawn Thornlings for their warriors', () => {
    const j = jumpById('druid-ruins')!;
    expect(j.run.type).toBe('druidRuins');
    expect(j.run.seed).toBe(1011);
    const spec: FloorSpec = { seed: 1011, pieces: 20, floor: 1, floors: 3, type: 'druidRuins' };
    let thornlings = 0;
    for (const seed of [1011, 3, 7]) {
      const enemies = fightIn({ ...spec, seed }).sim.enemies;
      expect(enemies.some((e) => e.kind === 'grunt')).toBe(false);
      thornlings += enemies.filter((e) => e.kind === 'thornling').length;
    }
    expect(thornlings).toBeGreaterThan(0);
  });
});
