import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { STORY } from '../game/portalChoice';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from './gear';
import { createEnemy, raisable } from './enemies';
import { guardRoomOf } from './floorRun';
import { NOT_BONES, attackType, dressing, roleOf, roomKindAt } from './roles';
import { emptyTalents } from './talents';

// Michael, 4 Dec, B on "More varied enemies": the Crypt's third resident that is not bones. The
// grave-rat swarm is a charger on the Crypt Hound's brain: shorter, quicker, lighter rushes, taking a
// share of a Crypt room's Hounds without a draw from the seeded stream.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = { rats: tuning.rats.share };
afterEach(() => {
  tuning.rats.share = kept.rats;
});

/** A hero in the middle of the floor's guard room, its fight begun. */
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
  return { host, world };
}

describe('the grave-rat swarm', () => {
  it('is a charger that bites, named for the Crypt, and no Bone Priest raises it', () => {
    expect(roleOf('rats')).toBe('charger');
    expect(attackType({ kind: 'rats', attack: '' })).toBe('edge');
    expect(dressing('rats').name).toBe('Grave-rat Swarm');
    expect(NOT_BONES.has('rats')).toBe(true);
    // A shorter, lighter, more frequent rush than the hound's, and a swarm that goes down easier.
    expect(tuning.rats.chargeLength).toBeLessThan(tuning.hound.chargeLength);
    expect(tuning.rats.chargeDamage).toBeLessThan(tuning.hound.chargeDamage);
    expect(tuning.rats.chargePush).toBeLessThan(tuning.hound.chargePush);
    expect(tuning.rats.cooldownMs).toBeLessThan(tuning.hound.cooldownMs);
    expect(tuning.rats.maxHp).toBeLessThan(tuning.hound.maxHp);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'rats', ai: 'dead' } as never)).toBe(false);
  });

  it('takes its share of a Crypt room’s Hounds, and none of the Warrens’', () => {
    tuning.rats.share = 0.5;
    expect([0, 1, 2, 3].map((n) => roomKindAt('hound', n, 'hauntedCrypt'))).toEqual(['hound', 'rats', 'hound', 'rats']);
    expect(roomKindAt('hound', 1, 'goblinWarrens')).toBe('warPig');
    tuning.rats.share = 0;
    expect([0, 1].map((n) => roomKindAt('hound', n, 'hauntedCrypt'))).toEqual(['hound', 'hound']);
  });

  it('rushes for its own wind-up and bites for its own damage, lighter than a hound’s', () => {
    const { host, world } = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'hauntedCrypt' });
    const p = host.sim.players[0];
    // The room's own fight far off and quiet; a swarm spawned a rush away from the hero.
    for (const e of host.sim.enemies) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
    const rats = createEnemy(host.sim, world, 'rats', p.x + 4.5, p.z, -Math.PI / 2);
    const hp0 = p.hp;
    let windAt = -1;
    let rushAt = -1;
    for (let i = 0; i < 60 * 15 && p.hp === hp0; i++) {
      for (const e of host.sim.enemies) if (e.id !== rats.id) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
      host.tick();
      const r = host.sim.enemies.find((e) => e.id === rats.id)!;
      if (r.ai === 'chargeWindup' && windAt < 0) windAt = host.sim.time;
      if (r.ai === 'charge' && windAt >= 0 && rushAt < 0) rushAt = host.sim.time;
    }
    expect(rushAt).toBeGreaterThan(0);
    expect(rushAt - windAt).toBeCloseTo(tuning.rats.telegraphMs / 1000, 1);
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.rats.chargeDamage * (rats.hitMult ?? 1) * 1.5 + 1e-9);
  });

  it('is named beside the Hounds in the Crypt story dungeons on Wren’s menu', () => {
    for (const s of STORY.filter((d) => d.type === 'hauntedCrypt' && d.enemies.includes('hound'))) expect(s.enemies).toContain('rats');
  });
});
