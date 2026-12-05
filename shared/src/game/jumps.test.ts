import { describe, expect, it } from 'vitest';
import type { World } from '../level/arena';
import { insidePiece } from '../level/floor';
import { PROTOCOL_VERSION, type ToPeer } from '../net/protocol';
import { CATALOGUE } from '../sim/catalogue';
import { emptyMods, xpForLevel } from '../sim/gear';
import { bossOf, clearsLeft } from '../sim/floorRun';

const MOSSGATE_FLOOR2 = { seed: 5101, floors: 2, size: 'small', difficulty: 1, story: 'mossgate', type: 'hauntedCrypt', floor: 2 };
import { emptyTalents } from '../sim/talents';
import { JUMPS, jumpById, jumpLoadout } from './jumps';
import { FloorRules } from './room/FloorRules';
import type { Lobby, RoomLink } from './room/RoomRules';

// Jump-ins (docs/jump-ins.md): a room built from a jump's id alone, the same every time, with the
// table's hero whatever the browser said.

/** The room's world (HostSession keeps it to itself). */
const worldOf = (r: FloorRules<string>) => (r.host as unknown as { world: World }).world;

function floorRoom(options: Record<string, unknown>) {
  const sent: { msg: ToPeer; peer?: string }[] = [];
  const peers: string[] = [];
  const lobby = { create: async () => 'X', find: () => undefined, reserve: async () => ({ seat: 's', peer: 'p' }), purses: new Map() } as Lobby<string>;
  const link: RoomLink<string> = {
    code: 'JUMP',
    lobby,
    cheats: false,
    send: (msg, peer) => void sent.push({ msg, peer }),
    peers: () => peers,
    log: () => {},
    error: () => {},
    now: () => 0,
    random: () => 0.5,
    after: () => {},
    keepOpen: () => {},
    close: () => {},
  };
  const rules = new FloorRules(link, options);
  rules.open(options);
  const join = (peer: string) => {
    peers.push(peer);
    const starter = { name: peer, xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
    rules.onMessage(peer, { k: 'hello', version: PROTOCOL_VERSION, loadout: starter });
  };
  return { rules, sent, join };
}

describe('jump points', () => {
  it('have unique ids and only gear the catalogue knows', () => {
    expect(new Set(JUMPS.map((j) => j.id)).size).toBe(JUMPS.length);
    for (const j of JUMPS) for (const id of Object.values(j.hero.worn)) expect(CATALOGUE.has(id), `${j.id}: ${id}`).toBe(true);
    expect(jumpById('nope')).toBeUndefined();
    expect(jumpById(7)).toBeUndefined();
  });

  it('gravehand: Mossgate Barrow floor 2, the party just outside the boss hall, facing in', () => {
    const { rules } = floorRoom({ jump: 'gravehand', seed: 99, floor: 1 });
    const level = worldOf(rules).level;
    const layout = level.dungeon!;
    const spec = layout.def.spec;
    expect(spec).toMatchObject({ seed: expect.any(Number), floor: 2, floors: 2, story: 'mossgate', start: 'exit' });
    const hall = layout.pieces[layout.def.exit];
    expect(hall.kind).toBe('boss');
    expect(bossOf(spec.story, spec.type)).toBe('gravehand');
    const { x, z, yawDeg } = level.spawn;
    expect(insidePiece(hall, x, z)).toBe(false);
    const door = hall.doors.filter((d) => d.open).map((d) => Math.hypot(d.x - x, d.z - z));
    expect(Math.min(...door)).toBeCloseTo(3, 5);
    // Facing in: a step ahead is nearer the hall's middle.
    const mx = (hall.inner.minX + hall.inner.maxX) / 2;
    const mz = (hall.inner.minZ + hall.inner.maxZ) / 2;
    const ahead = { x: x + Math.sin((yawDeg * Math.PI) / 180), z: z + Math.cos((yawDeg * Math.PI) / 180) };
    expect(Math.hypot(ahead.x - mx, ahead.z - mz)).toBeLessThan(Math.hypot(x - mx, z - mz));
    // The way in is open: the clears before the hall are waived for a jump to it, and only for one.
    expect(clearsLeft(worldOf(rules), rules.host.sim)).toBe(0);
    expect(clearsLeft(worldOf(floorRoom({ ...MOSSGATE_FLOOR2 }).rules), rules.host.sim)).toBeGreaterThan(0);
    // The same every time: the seed the browser sent is ignored.
    expect(worldOf(floorRoom({ jump: 'gravehand', seed: 1 }).rules).level.spawn).toEqual(level.spawn);
  });

  it("gives the hero the table's loadout whatever the hello carried, and the company once", () => {
    const { rules, sent, join } = floorRoom({ jump: 'gravehand' });
    join('a');
    expect(sent.some((s) => s.peer === 'a' && s.msg.k === 'welcome')).toBe(true);
    const heroes = rules.host.sim.players.filter((p) => !p.henchman);
    expect(heroes).toHaveLength(1);
    expect(heroes[0].xp.sword).toBe(xpForLevel(5));
    expect(heroes[0].look).toEqual(jumpLoadout(jumpById('gravehand')!, 'a').look);
    expect(heroes[0].look).toContain('iron-sword');
    const hench = () => rules.host.sim.players.filter((p) => p.henchman && !p.summon);
    expect(hench().map((h) => h.style)).toEqual(['bow']);
    join('b');
    expect(hench()).toHaveLength(1);
  });

  it('a floor with no jump starts at the entrance, as before', () => {
    const plain = worldOf(floorRoom({ seed: 4242, floors: 3, size: 'small', difficulty: 1, type: 'hauntedCrypt', floor: 1 }).rules).level;
    const first = worldOf(floorRoom({ jump: 'crypt-first-room' }).rules).level;
    expect(first.spawn).toEqual(plain.spawn);
    const entrance = plain.dungeon!.pieces[plain.dungeon!.def.entrance];
    expect(insidePiece(entrance, plain.spawn.x, plain.spawn.z)).toBe(true);
  });
});
