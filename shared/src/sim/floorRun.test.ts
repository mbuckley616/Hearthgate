import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { PORTAL_HOLD_S, homeRingIn, portalsFor, type PortalTo } from '../game/portal';
import { CATALOGUE, type GearItem } from './catalogue';
import { arena, buildWorld } from '../level/arena';
import { floorLevel, insidePiece, openMiddle, type PieceInfo } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { SIDE_DIR } from '../level/kit';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from './gear';
import { stepPlayer } from './player';
import { emptyTalents } from './talents';
import { idleCommand, type SimEvent } from './types';
import { floorWorldNow } from './floorRun';
import { ROOM_COST } from './roomMix';
import { createSimState } from './world';

// These pin P1's rest-room bank and D7's full heal, kept behind loop.bankAtRest and dungeon.restHeal;
// Michael's 31 Oct A (no heal, banking only at home or a win) is restRoomStakes.test.ts.
const restKept = { bankAtRest: tuning.loop.bankAtRest, restHeal: tuning.dungeon.restHeal };
beforeEach(() => {
  tuning.loop.bankAtRest = true;
  tuning.dungeon.restHeal = 1;
});
afterAll(() => {
  tuning.loop.bankAtRest = restKept.bankAtRest;
  tuning.dungeon.restHeal = restKept.restHeal;
});

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };

function floorSession(spec: FloorSpec) {
  const level = floorLevel(spec);
  const world = buildWorld(level);
  const taken: PortalTo[] = [];
  const home: string[] = [];
  const events: SimEvent[] = [];
  const host = new HostSession(world, () => {}, true, (to) => taken.push(to), (peer) => home.push(peer));
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  host.onMessage('b', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const pieces = level.dungeon!.pieces;
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) events.push(...host.tick());
  };
  const put = (id: string, at: { x: number; z: number }, room: PieceInfo) => {
    const p = host.sim.players.find((pl) => pl.id === id)!;
    p.x = at.x;
    p.z = at.z;
    p.y = room.y;
  };
  return { level, world, host, pieces, taken, home, events, tick, put };
}

const killAll = (host: HostSession) => host.onMessage('a', { k: 'cheat', cheat: 'killAll' });
const alive = (host: HostSession) => host.sim.enemies.filter((e) => e.ai !== 'dead');

describe('a generated floor’s run (T4)', () => {
  const spec: FloorSpec = { seed: 202, pieces: 18, floor: 1, floors: 3 };
  // T4's shut doors, kept behind a switch since D8 opened them.
  beforeAll(() => {
    tuning.dungeon.shutDoors = true;
  });
  afterAll(() => {
    tuning.dungeon.shutDoors = false;
  });

  it('shuts a fight room behind the party, spawns its group inside, and opens it once cleared', () => {
    const f = floorSession(spec);
    const room = f.pieces.find((p) => p.fight)!;
    const mid = openMiddle(room);
    f.put('p1', mid, room);
    f.put('p2', { x: mid.x + 1, z: mid.z }, room);
    f.tick(1);
    expect(f.host.sim.run.phase).toBe('intro');
    expect(f.host.sim.run.gateClosed).toBe(true);
    expect(f.host.sim.floor!.room).toBe(room.id);
    f.tick(Math.ceil((tuning.run.introMs / 1000) * 60) + 2);
    expect(f.host.sim.run.phase).toBe('wave');
    expect(alive(f.host).length).toBeGreaterThan(0);
    for (const e of alive(f.host)) {
      expect(insidePiece(room, e.x, e.z)).toBe(true);
      expect(e.y).toBeCloseTo(room.y, 5);
    }
    expect(f.events.some((ev) => ev.kind === 'waveStart' && ev.title === room.title)).toBe(true);

    // The doors are shut: a hero running out through one stays in.
    const door = room.doors.find((d) => d.open)!;
    const dir = SIDE_DIR[door.side];
    const p = f.host.sim.players[0];
    p.x = door.x - dir.x * 1.5;
    p.z = door.z - dir.z * 1.5;
    const world = { ...f.world, colliders: f.world.roomColliders![room.id] };
    for (let i = 0; i < 90; i++) stepPlayer(p, { ...idleCommand(), moveX: dir.x, moveZ: dir.z }, 1 / 60, world, f.host.sim);
    expect(insidePiece(room, p.x, p.z)).toBe(true);

    // Down to the reinforcements, then clear.
    for (let k = 0; k < 3 && f.host.sim.run.phase === 'wave'; k++) {
      killAll(f.host);
      f.tick(2);
    }
    expect(f.host.sim.run.phase).toBe('ante');
    expect(f.host.sim.run.gateClosed).toBe(false);
    expect(f.host.sim.floor!.cleared).toEqual([room.id]);
    expect(f.events.some((ev) => ev.kind === 'waveCleared')).toBe(true);
    // A cleared room never shuts again.
    f.tick(30);
    expect(f.host.sim.run.phase).toBe('ante');
  });

  it('waits for the party at the door, then brings the straggler in', () => {
    const f = floorSession(spec);
    const room = f.pieces.find((p) => p.fight)!;
    const entrance = f.pieces[f.level.dungeon!.def.entrance];
    f.put('p1', openMiddle(room), room);
    f.put('p2', openMiddle(entrance), entrance);
    f.tick(60);
    expect(f.host.sim.run.phase).toBe('ante');
    expect(f.host.sim.run.gateWait).toBeGreaterThan(0.9);
    f.tick(Math.ceil((tuning.run.gateWaitMs / 1000) * 60));
    expect(f.host.sim.run.phase).toBe('intro');
    for (const p of f.host.sim.players) expect(insidePiece(room, p.x, p.z)).toBe(true);
  });

  it('banks the party’s drops in the rest room, whose rings lead deeper or home', () => {
    const f = floorSession(spec);
    const rest = f.pieces[f.level.dungeon!.def.exit];
    expect(rest.kind).toBe('rest');
    f.host.sim.drops.push({ id: 999, owner: 'p1', x: 0, y: 0, z: 0, age: 0, item: { id: 'x', slot: 'weapon', rarity: 'common', name: 'x', perks: [] } as never });
    f.put('p1', openMiddle(rest), rest);
    f.put('p2', openMiddle(rest), rest);
    f.tick(1);
    expect(f.events.some((ev) => ev.kind === 'rested')).toBe(true);
    expect(f.events.some((ev) => ev.kind === 'banked' && ev.playerId === 'p1' && ev.items.length === 1)).toBe(true);
    const rings = portalsFor(f.world, f.host.sim);
    expect(rings.map((r) => r.to)).toEqual(['deeper', 'village']);
    for (const r of rings) expect(insidePiece(rest, r.x, r.z, r.radius)).toBe(true);
    f.put('p1', rings[0], rest);
    f.put('p2', { x: rings[0].x + 0.5, z: rings[0].z }, rest);
    f.tick(PORTAL_HOLD_S * 60 + 2);
    expect(f.taken).toEqual(['deeper']);
  });

  it('ends the last floor at the Warden, with a ring home where it fell', () => {
    const f = floorSession({ ...spec, floor: 3 });
    const boss = f.pieces[f.level.dungeon!.def.exit];
    expect(boss.kind).toBe('boss');
    f.put('p1', openMiddle(boss), boss);
    f.put('p2', { x: openMiddle(boss).x, z: openMiddle(boss).z + 2 }, boss);
    f.tick(Math.ceil((tuning.run.introMs / 1000) * 60) + 4);
    expect(alive(f.host).map((e) => e.kind)).toEqual(['warden']);
    for (let k = 0; k < 4 && f.host.sim.run.phase === 'wave'; k++) {
      killAll(f.host);
      f.tick(2);
    }
    expect(f.host.sim.run.phase).toBe('won');
    // Michael, 31 Oct: the ring waits out its count, then opens away from where the Warden fell.
    expect(portalsFor(f.world, f.host.sim)).toEqual([]);
    expect(homeRingIn(f.world, f.host.sim)).toBeGreaterThan(tuning.loop.homeRingDelayS - 1);
    f.tick(Math.ceil(tuning.loop.homeRingDelayS * 60) + 2);
    expect(homeRingIn(f.world, f.host.sim)).toBe(0);
    const rings = portalsFor(f.world, f.host.sim);
    expect(rings).toHaveLength(1);
    expect(rings[0].to).toBe('village');
    expect(insidePiece(boss, rings[0].x, rings[0].z)).toBe(true);
    const r = f.host.sim.run;
    expect(Math.hypot(rings[0].x - r.dropX, rings[0].z - r.dropZ)).toBeGreaterThan(tuning.loop.homeRingOffset - 3);
    // The Warden's special drops: one each at Normal, of a better material than the rooms give, beside
    // its signature piece (W1), the mace of its bane for a hero who did no other job.
    const all = f.host.sim.drops.filter((d) => d.owner === f.host.sim.players[0].id);
    expect(all.filter((d) => (d.item as GearItem).signature).map((d) => (d.item as GearItem).name)).toEqual(['Ward-iron Mace']);
    const mine = all.filter((d) => !(d.item as GearItem).signature);
    expect(mine).toHaveLength(1);
    expect(mine[0].item.rarity).toBe('rare');
    expect(CATALOGUE.get((mine[0].item as GearItem).id)!.tier).toBeGreaterThanOrEqual(tuning.loop.bossDropMinTier);
  });

  it('ends the run where the party wipes: it stays down, no ring, and each goes home by the end card (D10)', () => {
    const f = floorSession(spec);
    const room = f.pieces.find((p) => p.fight)!;
    f.put('p1', openMiddle(room), room);
    f.put('p2', openMiddle(room), room);
    f.tick(Math.ceil((tuning.run.introMs / 1000) * 60) + 4);
    f.host.onMessage('a', { k: 'home' });
    expect(f.home).toEqual([]);
    for (const p of f.host.sim.players) {
      p.mode = 'down';
      p.downTime = 0.5;
    }
    f.tick(1);
    expect(f.host.sim.run.phase).toBe('lost');
    expect(portalsFor(f.world, f.host.sim)).toEqual([]);
    f.tick(120);
    for (const p of f.host.sim.players) expect(p.mode).toBe('down');
    f.host.onMessage('b', { k: 'home' });
    expect(f.home).toEqual(['b']);
  });

  it('leaves the arena’s state as the slice’s: no floor in it', () => {
    const world = buildWorld(arena);
    const state = createSimState(arena, ['p1'], world);
    expect('floor' in state).toBe(false);
  });
});

describe('open doors (D8)', () => {
  const spec: FloorSpec = { seed: 202, pieces: 18, floor: 1, floors: 3 };

  it('starts the fight on the first hero in, never walls the room or pulls the straggler in', () => {
    const f = floorSession(spec);
    const room = f.pieces.find((p) => p.fight)!;
    const entrance = f.pieces[f.level.dungeon!.def.entrance];
    f.put('p1', openMiddle(room), room);
    f.put('p2', openMiddle(entrance), entrance);
    f.tick(1);
    expect(f.host.sim.run.phase).toBe('intro');
    expect(f.host.sim.run.gateClosed).toBe(false);
    expect(f.host.sim.run.gateWait).toBe(-1);
    f.tick(Math.ceil((tuning.run.introMs / 1000) * 60) + 2);
    expect(f.host.sim.run.phase).toBe('wave');
    const p2 = f.host.sim.players[1];
    expect(insidePiece(room, p2.x, p2.z)).toBe(false);
    expect(insidePiece(entrance, p2.x, p2.z)).toBe(true);

    // A hero runs out through a doorway mid-fight.
    const door = room.doors.find((d) => d.open)!;
    const dir = SIDE_DIR[door.side];
    const p = f.host.sim.players[0];
    p.x = door.x - dir.x * 1.5;
    p.z = door.z - dir.z * 1.5;
    const world = floorWorldNow(f.world, f.host.sim);
    for (let i = 0; i < 90; i++) stepPlayer(p, { ...idleCommand(), moveX: dir.x, moveZ: dir.z }, 1 / 60, world, f.host.sim);
    expect(insidePiece(room, p.x, p.z)).toBe(false);
  });
});

describe('healing on a floor (D7)', () => {
  const spec: FloorSpec = { seed: 202, pieces: 18, floor: 1, floors: 3 };

  it('heals nothing when a room is cleared, and fully in the rest room', () => {
    const f = floorSession(spec);
    const room = f.pieces.find((p) => p.fight)!;
    f.put('p1', openMiddle(room), room);
    f.put('p2', openMiddle(room), room);
    f.tick(Math.ceil((tuning.run.introMs / 1000) * 60) + 2);
    for (const p of f.host.sim.players) p.hp = 30;
    for (let k = 0; k < 3 && f.host.sim.run.phase === 'wave'; k++) {
      killAll(f.host);
      f.tick(2);
    }
    expect(f.host.sim.run.phase).toBe('ante');
    for (const p of f.host.sim.players) expect(p.hp).toBe(30);

    const rest = f.pieces[f.level.dungeon!.def.exit];
    f.put('p1', openMiddle(rest), rest);
    f.put('p2', openMiddle(rest), rest);
    f.tick(1);
    for (const p of f.host.sim.players) expect(p.hp).toBe(p.maxHp);
  });
});

describe('denser fights (D1)', () => {
  /** One hero at a fight room's middle, through the intro to the wave. */
  function soloFight(kind: PieceInfo['kind'], floor = 1) {
    for (let seed = 1; seed < 400; seed++) {
      const level = floorLevel({ seed, pieces: 24, floor, floors: 3 });
      const room = level.dungeon!.pieces.find((p) => p.fight && p.kind === kind);
      if (!room) continue;
      const world = buildWorld(level);
      const host = new HostSession(world, () => {}, true, () => {});
      host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
      const p = host.sim.players[0];
      const mid = openMiddle(room);
      p.x = mid.x;
      p.z = mid.z;
      p.y = room.y;
      for (let i = 0; i < Math.ceil((tuning.run.introMs / 1000) * 60) + 4; i++) host.tick();
      return { host, room };
    }
    throw new Error(`no ${kind} fight room in 400 seeds`);
  }

  it('meets one hero in a guard room with a group, not a pair', () => {
    const { host } = soloFight('guard');
    expect(host.sim.run.phase).toBe('wave');
    expect(alive(host).length).toBeGreaterThanOrEqual(3);
  });

  it('fills a large room, and a deeper floor fills it more', () => {
    const shallow = alive(soloFight('greatHall', 1).host);
    const deep = alive(soloFight('greatHall', 3).host);
    expect(shallow.length).toBeGreaterThanOrEqual(6);
    // Deeper spends more of the room's budget; since E1h it may spend it on fewer, harder bodies.
    // The Crypt's residents stand in a skeleton's place, at its cost.
    const stands: Record<string, string> = { ghoul: 'grunt', cultist: 'archer', rats: 'hound' };
    const spent = (es: typeof deep) => es.reduce((s, e) => s + (ROOM_COST as Record<string, number>)[stands[e.kind] ?? e.kind], 0);
    expect(spent(deep)).toBeGreaterThan(spent(shallow));
  });

  it('lets three enemies at a hero at once on a floor (the arena keeps the slice’s two)', () => {
    const { host } = soloFight('greatHall');
    let most = 0;
    for (let i = 0; i < 60 * 6; i++) {
      host.tick();
      most = Math.max(most, alive(host).filter((e) => e.hasToken).length);
    }
    expect(tuning.grunt.maxAttackers).toBe(2);
    expect(most).toBe(tuning.dungeon.attackersPerHero);
  });
});
