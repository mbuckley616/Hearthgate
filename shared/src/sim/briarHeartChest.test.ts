import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { readCarry } from '../game/room/carry';
import { HostSession } from '../game/HostSession';
import { buildWorld } from '../level/arena';
import { floorLevel } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { PROTOCOL_VERSION } from '../net/protocol';
import { leaveFloor } from './floorRun';
import { emptyMods } from './gear';
import type { SimEvent } from './types';

// Towns 6, the Briar Heart's chest (`docs/bosses.md` 2.6): a handful of heartwood, Mossford's
// material, banked with the run as a Crypt boss's grave silver is, in place of the boss's silver.

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
type Banked = Extract<SimEvent, { kind: 'banked' }>;

function hall(spec: FloorSpec) {
  const world = buildWorld(floorLevel(spec));
  const host = new HostSession(world, () => undefined, true);
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const layout = world.level.dungeon!;
  const boss = layout.pieces.find((pc) => pc.kind === 'boss')!;
  const room = layout.pieces.find((pc) => pc.fight && pc.kind !== 'boss')!;
  return { world, host, boss, room };
}

describe("the Briar Heart's heartwood (towns 6)", () => {
  const l = tuning.loop;
  const mult = 1 + l.depthBonus * 2;

  it("pays its hall's heartwood in place of the boss's grave silver, at the floor's depth", () => {
    const s = hall({ seed: 1001, pieces: 20, floor: 3, floors: 3, type: 'druidRuins' });
    expect(s.boss).toBeDefined();
    s.host.sim.floor!.cleared.push(s.room.id);
    expect(s.host.runPurse()!.heartwood).toBeUndefined();
    s.host.sim.floor!.cleared.push(s.boss.id);
    const purse = s.host.runPurse()!;
    expect(l.bossHeartwood).toBeGreaterThan(0);
    expect(purse.heartwood).toBe(Math.round(l.bossHeartwood * mult));
    expect(purse.graveSilver).toBe(Math.round(2 * l.graveSilverPerRoom * mult));
  });

  it('banks it with the run, and a Crypt hall pays none', () => {
    const s = hall({ seed: 1001, pieces: 20, floor: 3, floors: 3, type: 'druidRuins' });
    s.host.sim.floor!.cleared.push(s.room.id, s.boss.id);
    leaveFloor(s.host.sim, s.world, 'village');
    const b = s.host.sim.events.find((e): e is Banked => e.kind === 'banked')!;
    expect(b.heartwood).toBe(Math.round(l.bossHeartwood * mult));

    const crypt = hall({ seed: 1001, pieces: 20, floor: 3, floors: 3 });
    crypt.host.sim.floor!.cleared.push(crypt.room.id, crypt.boss.id);
    expect(crypt.host.runPurse()!.heartwood).toBeUndefined();
    expect(crypt.host.runPurse()!.graveSilver).toBe(Math.round((2 * l.graveSilverPerRoom + l.bossGraveSilver) * mult));
    leaveFloor(crypt.host.sim, crypt.world, 'village');
    expect(crypt.host.sim.events.find((e): e is Banked => e.kind === 'banked')!.heartwood).toBeUndefined();
  });

  it('carries across hosts in a purse, checked as the other materials are', () => {
    expect(readCarry({ purse: { coin: 1, lumber: 2, stone: 3, heartwood: 6 } }).purse).toEqual({ coin: 1, lumber: 2, stone: 3, heartwood: 6 });
    expect(readCarry({ purse: { coin: 1, lumber: 2, stone: 3, heartwood: -1 } }).purse).toBeUndefined();
    // A purse handed to the next floor keeps it.
    const s = hall({ seed: 1001, pieces: 20, floor: 3, floors: 3, type: 'druidRuins' });
    s.host.receivePurse({ coin: 0, lumber: 0, stone: 0, heartwood: 4 });
    expect(s.host.runPurse()!.heartwood).toBe(4);
  });
});
