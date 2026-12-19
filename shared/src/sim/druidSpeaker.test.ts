import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel, openMiddle } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { breakChannel } from './combat';
import { createEnemy, raisable } from './enemies';
import { guardRoomOf } from './floorRun';
import { emptyMods } from './gear';
import { RUIN_FOLK, attackType, dressing, roleOf, roomKindIn } from './roles';

// Towns 6 (Michael's A on what the Grove Speaker does, 14 Dec, Mend): the Ruins' leader channels over
// the most wounded of its folk within 8 m and, unless struck, heals it 35% of its health.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

/** A Ruins guard room with its own enemies sent away; a Speaker 7 m off the hero and two Thornlings near it. */
function scene() {
  const spec: FloorSpec = { seed: 7, pieces: 20, floor: 2, floors: 3, type: 'druidRuins' };
  const level = floorLevel(spec);
  const world = buildWorld(level);
  const host = new HostSession(world, () => {}, true, () => {});
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const room = level.dungeon!.pieces[guardRoomOf(world)];
  const p = host.sim.players[0];
  const mid = openMiddle(room);
  Object.assign(p, { x: mid.x, z: mid.z, y: room.y });
  for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
  for (const e of host.sim.enemies) Object.assign(e, { x: p.x + 60, z: p.z + 60, cooldown: 999, hasToken: false, ai: 'dead', hp: 0 });
  const speaker = createEnemy(host.sim, world, 'groveSpeaker', p.x + 7, p.z, -Math.PI / 2);
  Object.assign(speaker, { ai: 'chase', aiTime: 0, cooldown: 0 });
  const light = createEnemy(host.sim, world, 'thornling', p.x + 5, p.z + 1, -Math.PI / 2);
  const worst = createEnemy(host.sim, world, 'thornling', p.x + 5, p.z - 1, -Math.PI / 2);
  for (const t of [light, worst]) Object.assign(t, { ai: 'chase', aiTime: 0 });
  light.hp = light.maxHp * 0.7;
  worst.hp = worst.maxHp * 0.3;
  const hold = () => {
    for (const t of [light, worst]) Object.assign(t, { cooldown: 999, hasToken: false });
  };
  return { host, world, p, speaker, light, worst, hold };
}

describe('the Grove Speaker (towns 6)', () => {
  it('is the Ruins’ leader in the Priest’s place, magic, and raises nothing', () => {
    expect(roleOf('groveSpeaker')).toBe('leader');
    expect(attackType({ kind: 'groveSpeaker', attack: '' })).toBe('magic');
    expect(dressing('groveSpeaker', 'druidRuins').name).toBe('Grove Speaker');
    expect(RUIN_FOLK.has('groveSpeaker')).toBe(true);
    expect(roomKindIn('priest', 'druidRuins')).toBe('groveSpeaker');
    expect(roomKindIn('priest', 'hauntedCrypt')).toBe('priest');
    // A fallen Thornling stays down with a Speaker standing: nothing in the Ruins is bones.
    const state = { enemies: [{ kind: 'groveSpeaker', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'thornling', ai: 'dead' } as never)).toBe(false);
  });

  it('channels over the most wounded of its folk and mends it 35% of its health', () => {
    const { host, speaker, light, worst, hold } = scene();
    const before = { light: light.hp, worst: worst.hp };
    let mend = null as null | { targetId: number; amount: number };
    let chant = 0;
    for (let i = 0; i < 60 * 8 && !mend; i++) {
      hold();
      host.tick();
      if (speaker.ai === 'chant') {
        chant++;
        expect(speaker.raiseId).toBe(worst.id);
      }
      const ev = host.sim.events.find((x) => x.kind === 'mended' && x.enemyId === speaker.id);
      if (ev && ev.kind === 'mended') mend = ev;
    }
    expect(mend?.targetId).toBe(worst.id);
    expect(chant / 60).toBeGreaterThanOrEqual(tuning.groveSpeaker.mendMs / 1000 - 1e-9);
    expect(worst.hp).toBeCloseTo(before.worst + worst.maxHp * tuning.groveSpeaker.mendFraction, 6);
    expect(mend!.amount).toBeCloseTo(worst.maxHp * tuning.groveSpeaker.mendFraction, 6);
    expect(light.hp).toBe(before.light);
    expect(speaker.ai).toBe('recover');
  });

  it('a hit while it channels breaks the mend', () => {
    const { host, speaker, worst, hold } = scene();
    for (let i = 0; i < 60 * 8 && speaker.ai !== 'chant'; i++) {
      hold();
      host.tick();
    }
    expect(speaker.ai).toBe('chant');
    const hp = worst.hp;
    breakChannel(speaker);
    expect(speaker.ai).toBe('recover');
    expect(speaker.raiseId).toBeUndefined();
    for (let i = 0; i < 60; i++) {
      hold();
      host.tick();
    }
    expect(host.sim.events.some((x) => x.kind === 'mended')).toBe(false);
    expect(worst.hp).toBe(hp);
  });

  it('mends no one at full health, out of reach, or not of the Ruins', () => {
    const { host, world, speaker, light, worst, hold, p } = scene();
    light.hp = light.maxHp;
    Object.assign(worst, { x: p.x + 7 + tuning.groveSpeaker.mendRange + 6, z: p.z });
    const skel = createEnemy(host.sim, world, 'grunt', p.x + 5, p.z, -Math.PI / 2);
    Object.assign(skel, { ai: 'chase', aiTime: 0, hp: 1 });
    let mended = false;
    for (let i = 0; i < 60 * 4; i++) {
      hold();
      Object.assign(skel, { cooldown: 999, hasToken: false });
      worst.x = speaker.x + tuning.groveSpeaker.mendRange + 6;
      worst.z = speaker.z;
      host.tick();
      if (host.sim.events.some((x) => x.kind === 'mended')) mended = true;
      expect(speaker.ai).not.toBe('chant');
    }
    expect(mended).toBe(false);
  });
});
