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
import { attackType, dressing, roleOf, roomKindAt, telegraphTell } from './roles';
import { emptyTalents } from './talents';

// Michael, 4 Dec, B on "More varied enemies": the Crypt's second resident that is not bones. The Crypt
// Cultist is an archer on the Skeleton Archer's brain that hurls a violet hex bolt (magic) for an arrow,
// taking a share of a Crypt room's Skeleton Archers without a draw from the seeded stream.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = { cultist: tuning.cultist.share, ghoul: tuning.ghoul.share };
afterEach(() => {
  tuning.cultist.share = kept.cultist;
  tuning.ghoul.share = kept.ghoul;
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

describe('the Crypt Cultist', () => {
  it('is an archer that hexes, named for the Crypt, told as magic, and no Bone Priest raises it', () => {
    expect(roleOf('cultist')).toBe('archer');
    expect(attackType({ kind: 'cultist', attack: '' })).toBe('magic');
    expect(telegraphTell({ kind: 'cultist', attack: 'shoot' }, true).colour).toBe('magic');
    expect(dressing('cultist').name).toBe('Crypt Cultist');
    // A slower shot than an arrow, a longer aim, a harder blow.
    expect(tuning.cultist.arrowSpeed).toBeLessThan(tuning.archer.arrowSpeed);
    expect(tuning.cultist.aimMs).toBeGreaterThan(tuning.archer.aimMs);
    expect(tuning.cultist.damage).toBeGreaterThan(tuning.archer.damage);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'archer', ai: 'dead' } as never)).toBe(true);
    expect(raisable(state, { kind: 'cultist', ai: 'dead' } as never)).toBe(false);
  });

  it('takes its share of a Crypt room’s Skeleton Archers, and none of the Warrens’', () => {
    tuning.cultist.share = 0.4;
    expect([0, 1, 2, 3, 4].map((n) => roomKindAt('archer', n, 'hauntedCrypt'))).toEqual(['archer', 'archer', 'cultist', 'archer', 'cultist']);
    expect(roomKindAt('archer', 2, 'goblinWarrens')).toBe('slinger');
    tuning.cultist.share = 0;
    expect([0, 1, 2].map((n) => roomKindAt('archer', n, 'hauntedCrypt'))).toEqual(['archer', 'archer', 'archer']);
  });

  it('stands where a Skeleton Archer would, the room otherwise the same to the spot', () => {
    tuning.ghoul.share = 0;
    let cultists = 0;
    for (const seed of [3, 7, 11, 19, 23]) {
      const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3, type: 'hauntedCrypt' };
      tuning.cultist.share = 0;
      const bones = fightIn(spec).sim.enemies;
      tuning.cultist.share = 1;
      const mixed = fightIn(spec).sim.enemies;
      expect(mixed.length).toBe(bones.length);
      mixed.forEach((e, i) => {
        expect(e.x).toBeCloseTo(bones[i].x, 6);
        expect(e.z).toBeCloseTo(bones[i].z, 6);
        if (bones[i].kind === 'archer') {
          expect(e.kind).toBe('cultist');
          cultists++;
        } else expect(e.kind).toBe(bones[i].kind);
      });
    }
    expect(cultists).toBeGreaterThan(0);
  });

  it('hurls a hex bolt that lands as magic for its damage', () => {
    tuning.cultist.share = 1;
    tuning.ghoul.share = 0;
    let host: HostSession | null = null;
    for (const seed of [3, 7, 11, 19, 23, 29, 31]) {
      const h = fightIn({ seed, pieces: 20, floor: 2, floors: 3, type: 'hauntedCrypt' });
      if (h.sim.enemies.some((e) => e.kind === 'cultist')) {
        host = h;
        break;
      }
    }
    expect(host).not.toBeNull();
    const p = host!.sim.players[0];
    const cultist = host!.sim.enemies.find((e) => e.kind === 'cultist')!;
    const hp0 = p.hp;
    let bolt = false;
    const types = new Set<string | undefined>();
    for (let i = 0; i < 60 * 20 && p.hp === hp0; i++) {
      // Everyone else far off and quiet; the cultist a fair shot away with a clear line.
      for (const e of host!.sim.enemies) if (e.id !== cultist.id) Object.assign(e, { x: p.x + 40, z: p.z + 40, cooldown: 99, hasToken: false });
      host!.tick();
      if (host!.sim.projectiles.some((pr) => pr.hostile && pr.kind === 'bolt' && pr.owner === `e${cultist.id}`)) bolt = true;
      for (const ev of host!.sim.events) if (ev.kind === 'heroHurt') types.add(ev.type);
    }
    expect(bolt).toBe(true);
    // Damage types (B3) are on by default: the hex lands as magic.
    if (tuning.bosses.damageTypes) expect([...types]).toEqual(['magic']);
    expect(hp0 - p.hp).toBeGreaterThan(0);
    expect(hp0 - p.hp).toBeLessThanOrEqual(tuning.cultist.damage * (cultist.hitMult ?? 1) * 1.5 + 1e-9);
    expect(host!.sim.projectiles.some((pr) => pr.hostile && pr.kind === 'arrow' && pr.owner === `e${cultist.id}`)).toBe(false);
  });

  it('is named among the Crypt story dungeons’ residents on Wren’s menu, beside the archers', () => {
    for (const s of STORY.filter((d) => d.type === 'hauntedCrypt' && d.enemies.includes('archer'))) expect(s.enemies).toContain('cultist');
  });
});
