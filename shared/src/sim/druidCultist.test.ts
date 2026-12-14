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

// Towns 6 (Michael's A, 14 Dec, Rooted): the Rooted Cultist is the Ruins' caster, the Wraith's brain
// whose circle roots (`rootHero`) as it lands instead of chilling. A jump over it is spared.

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

/** A cultist 7 m off the hero, the rest of the room sent away; runs until its circle lands. */
function castAt(jumpAt?: (t: number) => boolean) {
  const { host, world } = fightIn({ seed: 7, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' });
  tuning.debug.godMode = false;
  const p = host.sim.players[0];
  const c = createEnemy(host.sim, world, 'rootedCultist', p.x + 7, p.z, -Math.PI / 2);
  Object.assign(c, { ai: 'chase', aiTime: 0, cooldown: 0 });
  let chantAt = -1;
  let landed: { caught: number } | undefined;
  let rooted = false;
  for (let i = 0; i < 60 * 12 && !landed; i++) {
    for (const e of host.sim.enemies) if (e.id !== c.id && e.ai !== 'dead') Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false });
    const now = host.sim.enemies.find((e) => e.id === c.id)!;
    const jump = chantAt >= 0 && !!jumpAt?.(host.sim.time - chantAt);
    host.onMessage('a', { k: 'input', cmds: [{ seq: i + 1, cmd: { moveX: 0, moveZ: 0, aimX: 0, aimZ: 1, attack: false, dodge: false, block: false, jump, sprint: false } }] } as never);
    host.tick();
    if (now.ai === 'chant' && chantAt < 0) chantAt = host.sim.time;
    for (const ev of host.sim.events) {
      if (ev.kind === 'circleLanded' && ev.enemyId === c.id) landed = ev;
      if (ev.kind === 'rooted' && ev.playerId === p.id) rooted = true;
    }
  }
  return { host, p, chantAt, landed, rooted };
}

describe('the Rooted Cultist (towns 6)', () => {
  it('is the Ruins’ caster, magic, takes the Wraith’s place there, and no Bone Priest raises it', () => {
    expect(roleOf('rootedCultist')).toBe('caster');
    expect(brainFor('rootedCultist')).toBe(brainFor('wraith'));
    expect(attackType({ kind: 'rootedCultist', attack: '' })).toBe('magic');
    expect(dressing('rootedCultist', 'druidRuins').name).toBe('Rooted Cultist');
    expect(RUIN_FOLK.has('rootedCultist')).toBe(true);
    expect(roomKindIn('wraith', 'druidRuins')).toBe('rootedCultist');
    expect(roomKindIn('wraith', 'hauntedCrypt')).toBe('wraith');
    expect(roomKindIn('wraith', 'goblinWarrens')).toBe('shaman');
    expect(tuning.rootedCultist.channelMs).toBeLessThan(tuning.wraith.channelMs);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'rootedCultist', ai: 'dead' } as never)).toBe(false);
  });

  it('roots a hero standing in its circle as it lands, and chills no one', () => {
    const { p, chantAt, landed, rooted } = castAt();
    expect(chantAt).toBeGreaterThan(0);
    expect(landed?.caught).toBe(1);
    expect(rooted).toBe(true);
    expect(p.rooted).toBeGreaterThan(tuning.rooted.durationS - 0.1);
    expect(p.chill).toBeUndefined();
  });

  it('spares a hero who jumps as it lands', () => {
    const land = (tuning.rootedCultist.channelMs + tuning.coop.lagGraceMs) / 1000;
    const { landed, rooted, p } = castAt((t) => t > land - 0.25 && t < land - 0.2);
    expect(landed).toBeDefined();
    expect(rooted).toBe(false);
    expect(p.rooted).toBeUndefined();
  });
});
