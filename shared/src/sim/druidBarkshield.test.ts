import { describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { DungeonType } from '../level/dungeonTypes';
import type { FloorSpec } from '../level/generate';
import { HostSession } from '../game/HostSession';
import { PROTOCOL_VERSION } from '../net/protocol';
import { addPlayer, type Loadout } from './coop';
import { damageEnemy, type HitSpec } from './combat';
import { brainFor, createEnemy, raisable, shieldNumbers, stepEnemies } from './enemies';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { RUIN_FOLK, attackType, dressing, roleOf, roomKindIn } from './roles';
import type { EnemyState, PlayerState, SimState } from './types';
import { createSimState } from './world';

// Towns 6 (Michael's A on the Druid Ruins' twist, 14 Dec): the Barkshield is the Ruins' shield, a
// sapling warrior behind a slab of bark on the Shieldbearer's brain and block: a broader guard than the
// tower shield, slower to turn, so circling it is the answer, as with every shield.

const world = buildWorld(arena);
const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

function scene(kind: EnemyKind): { s: SimState; p: PlayerState; e: EnemyState } {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  Object.assign(p, { x: 0, z: 2, invulnerable: false, invulnTime: 0 });
  const e = createEnemy(s, world, kind, 0, 0, 0);
  Object.assign(e, { x: 0, z: 0, yaw: 0, ai: 'chase', aiTime: 0 });
  return { s, p, e };
}

function swing(p: PlayerState, e: EnemyState, from: { x: number; z: number }): HitSpec {
  const len = Math.hypot(from.x, from.z);
  return { attackerId: p.id, damage: 10, poise: 1, knockback: 0, heavy: false, dirX: -from.x / len, dirZ: -from.z / len, x: e.x, y: 1, z: e.z, style: 'sword' };
}

function fightIn(spec: FloorSpec, roster?: DungeonType) {
  const level = floorLevel(spec);
  if (roster) level.dungeon!.def.spec = { ...spec, type: roster };
  const w = buildWorld(level);
  const host = new HostSession(w, () => {}, true, () => {});
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const room = level.dungeon!.pieces[guardRoomOf(w)];
  const p = host.sim.players[0];
  const mid = openMiddle(room);
  Object.assign(p, { x: mid.x, z: mid.z, y: room.y });
  for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
  return host;
}

describe('the Barkshield (towns 6)', () => {
  it('is the Ruins’ shield, bashes blunt, takes the Shieldbearer’s place there, and no Bone Priest raises it', () => {
    expect(roleOf('barkshield')).toBe('shield');
    expect(brainFor('barkshield')).toBe(brainFor('shieldbearer'));
    expect(attackType({ kind: 'barkshield', attack: 'bash' })).toBe('blunt');
    expect(dressing('barkshield', 'druidRuins').name).toBe('Barkshield');
    expect(RUIN_FOLK.has('barkshield')).toBe(true);
    expect(roomKindIn('shieldbearer', 'druidRuins')).toBe('barkshield');
    expect(roomKindIn('shieldbearer', 'hauntedCrypt')).toBe('shieldbearer');
    expect(shieldNumbers({ kind: 'barkshield' })).toBe(tuning.barkshield);
    // A slab broader and slower than the tower shield, split open longer, harder to shove.
    expect(tuning.barkshield.guardArcDeg).toBeGreaterThan(tuning.shieldbearer.guardArcDeg);
    expect(tuning.barkshield.turnRateDeg).toBeLessThan(tuning.shieldbearer.turnRateDeg);
    expect(tuning.barkshield.moveSpeed).toBeLessThan(tuning.shieldbearer.moveSpeed);
    expect(tuning.barkshield.guardBreakMs).toBeGreaterThan(tuning.shieldbearer.guardBreakMs);
    expect(tuning.barkshield.knockbackTaken).toBeLessThan(tuning.shieldbearer.knockbackTaken);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'shieldbearer', ai: 'dead' } as never)).toBe(true);
    expect(raisable(state, { kind: 'barkshield', ai: 'dead' } as never)).toBe(false);
  });

  it('turns a blow 70° off the front that a tower shield lets through, and not one from its side', () => {
    const at70 = { x: Math.sin((70 * Math.PI) / 180) * 2, z: Math.cos((70 * Math.PI) / 180) * 2 };
    const bark = scene('barkshield');
    const full = bark.e.hp;
    damageEnemy(bark.s, bark.e, swing(bark.p, bark.e, { x: 0, z: 2 }));
    expect(bark.e.hp).toBe(full);
    damageEnemy(bark.s, bark.e, swing(bark.p, bark.e, at70));
    expect(bark.e.hp).toBe(full);
    damageEnemy(bark.s, bark.e, swing(bark.p, bark.e, { x: 2, z: -0.5 }));
    expect(bark.e.hp).toBe(full - 10);
    const tower = scene('shieldbearer');
    const tfull = tower.e.hp;
    damageEnemy(tower.s, tower.e, swing(tower.p, tower.e, at70));
    expect(tower.e.hp).toBe(tfull - 10);
  });

  it('turns to face a hero at its side slower than a Shieldbearer', () => {
    const turned = (kind: EnemyKind) => {
      const { s, p, e } = scene(kind);
      Object.assign(p, { x: 2, z: 0 });
      Object.assign(e, { cooldown: 99 });
      for (let i = 0; i < 15; i++) stepEnemies(s, DT, world);
      return e.yaw;
    };
    expect(turned('barkshield')).toBeGreaterThan(0);
    expect(turned('barkshield')).toBeLessThan(turned('shieldbearer') * 0.9);
  });

  it('stands in a Ruins room where the Crypt’s would have a Shieldbearer, on the same spot', () => {
    let barkshields = 0;
    for (const seed of [3, 7, 11, 19, 23, 31]) {
      const spec: FloorSpec = { seed, pieces: 20, floor: 2, floors: 3 };
      const crypt = fightIn(spec).sim.enemies;
      const ruins = fightIn(spec, 'druidRuins').sim.enemies;
      crypt.forEach((e, i) => {
        if (e.kind === 'shieldbearer') {
          expect(ruins[i].kind).toBe('barkshield');
          expect(ruins[i].x).toBeCloseTo(e.x, 6);
          expect(ruins[i].z).toBeCloseTo(e.z, 6);
        }
      });
      barkshields += ruins.filter((e) => e.kind === 'barkshield').length;
      expect(ruins.some((e) => e.kind === 'shieldbearer')).toBe(false);
    }
    expect(barkshields).toBeGreaterThan(0);
  });
});
