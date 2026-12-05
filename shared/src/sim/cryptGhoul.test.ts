import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { STORY } from '../game/portalChoice';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { raisable } from './enemies';
import { attackType, dressing, roleOf, roomKindAt } from './roles';
import { emptyTalents } from './talents';

// Michael, 4 Dec, B on "More varied enemies": the Crypt's residents that are not bones, one a session.
// The Crypt Ghoul is the first: fodder on the Skeleton Warrior's brain with its own numbers, taking a
// share of a Crypt room's Skeleton Warriors without a draw from the seeded stream.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const share = tuning.ghoul.share;
afterEach(() => {
  tuning.ghoul.share = share;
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
  return host;
}

describe('the Crypt Ghoul', () => {
  it('is fodder that claws, named for the Crypt, and no Bone Priest raises it', () => {
    expect(roleOf('ghoul')).toBe('fodder');
    expect(attackType({ kind: 'ghoul', attack: '' })).toBe('edge');
    expect(dressing('ghoul').name).toBe('Crypt Ghoul');
    // Quicker to come on and to strike than the skeleton, with more flesh and a lighter blow.
    expect(tuning.ghoul.moveSpeed).toBeGreaterThan(tuning.grunt.moveSpeed);
    expect(tuning.ghoul.telegraphMs).toBeLessThan(tuning.grunt.telegraphMs);
    expect(tuning.ghoul.maxHp).toBeGreaterThan(tuning.grunt.maxHp);
    expect(tuning.ghoul.damage).toBeLessThan(tuning.grunt.damage);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'grunt', ai: 'dead' } as never)).toBe(true);
    expect(raisable(state, { kind: 'ghoul', ai: 'dead' } as never)).toBe(false);
  });

  it('takes its share of a Crypt room’s Skeleton Warriors, and none of the Warrens’', () => {
    tuning.ghoul.share = 0.4;
    // Of five warriors the third and fifth; of two, none; nothing else is touched.
    expect([0, 1, 2, 3, 4].map((n) => roomKindAt('grunt', n, 'hauntedCrypt'))).toEqual(['grunt', 'grunt', 'ghoul', 'grunt', 'ghoul']);
    expect(roomKindAt('shieldbearer', 2, 'hauntedCrypt')).toBe('shieldbearer');
    expect(roomKindAt('grunt', 2, 'goblinWarrens')).toBe('cutter');
    tuning.ghoul.share = 1;
    expect([0, 1, 2].map((n) => roomKindAt('grunt', n, 'hauntedCrypt'))).toEqual(['ghoul', 'ghoul', 'ghoul']);
    tuning.ghoul.share = 0;
    expect([0, 1, 2].map((n) => roomKindAt('grunt', n, 'hauntedCrypt'))).toEqual(['grunt', 'grunt', 'grunt']);
  });

  it('stands where a Skeleton Warrior would, the room otherwise the same to the spot', () => {
    let ghouls = 0;
    for (const seed of [3, 7, 11]) {
      const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3, type: 'hauntedCrypt' };
      tuning.ghoul.share = 0;
      const bones = fightIn(spec).sim.enemies;
      tuning.ghoul.share = share;
      const mixed = fightIn(spec).sim.enemies;
      expect(mixed.length).toBe(bones.length);
      mixed.forEach((e, i) => {
        expect(e.x).toBeCloseTo(bones[i].x, 6);
        expect(e.z).toBeCloseTo(bones[i].z, 6);
        if (e.kind === 'ghoul') {
          ghouls++;
          expect(bones[i].kind).toBe('grunt');
          expect(e.maxHp).toBeGreaterThan(bones[i].maxHp);
        } else expect(e.kind).toBe(bones[i].kind);
      });
      expect(bones.some((e) => e.kind === 'ghoul')).toBe(false);
    }
    expect(ghouls).toBeGreaterThan(0);
  });

  it('winds up for its own telegraph and claws for its own damage', () => {
    tuning.ghoul.share = 1;
    const host = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'hauntedCrypt' });
    const p = host.sim.players[0];
    let ghoul = host.sim.enemies.find((e) => e.kind === 'ghoul')!;
    expect(ghoul).toBeDefined();
    const hp0 = p.hp;
    let windAt = -1;
    let clawAt = -1;
    for (let i = 0; i < 60 * 20 && clawAt < 0; i++) {
      for (const e of host.sim.enemies) if (e !== ghoul) Object.assign(e, { x: p.x + 40, z: p.z + 40, cooldown: 99, hasToken: false });
      host.tick();
      ghoul = host.sim.enemies.find((e) => e.id === ghoul.id)!;
      if (ghoul.ai === 'windup' && windAt < 0) windAt = host.sim.time;
      if (ghoul.ai === 'slash1' && windAt >= 0) clawAt = host.sim.time;
    }
    expect(clawAt).toBeGreaterThan(0);
    expect(clawAt - windAt).toBeCloseTo(tuning.ghoul.telegraphMs / 1000, 1);
    for (let i = 0; i < 60; i++) host.tick();
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(2 * tuning.ghoul.damage * (ghoul.hitMult ?? 1) + 1e-9);
  });

  it('is named among the Crypt story dungeons’ residents on Wren’s menu', () => {
    for (const s of STORY.filter((d) => d.type === 'hauntedCrypt' && d.enemies.includes('grunt'))) expect(s.enemies).toContain('ghoul');
  });
});
