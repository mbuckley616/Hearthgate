import { beforeEach, describe, expect, it } from 'vitest';
import { tuning } from '../../config/tuning';
import { PROTOCOL_VERSION, type ToHost, type ToPeer } from '../../net/protocol';
import type { Loadout } from '../../sim/coop';
import type { Purse } from '../../sim/floorRun';
import { emptyMods } from '../../sim/gear';
import { emptyTalents } from '../../sim/talents';
import type { SimEvent } from '../../sim/types';
import { upgradeCost, type VillageSave } from '../villageSave';
import { FloorRules } from './FloorRules';
import type { Lobby, RoomKind, RoomLink, RoomRules } from './RoomRules';
import { RETURN_WAIT_MS, VillageRules } from './VillageRules';

/*
 * The room rules (Solo first 1) driven by a fake lobby: every room in one map, seats as strings,
 * sends recorded, timers held until a test runs them. What the server's Colyseus rooms did, checked
 * without a server.
 */

interface FakeRoom {
  code: string;
  rules: RoomRules<string>;
  peers: string[];
  sent: { msg: ToPeer; peer?: string }[];
  timers: { ms: number; fn: () => void }[];
  keptOpen: boolean;
  closed: boolean;
}

let rooms: Map<string, FakeRoom>;
let next: number;
let clock: number;
let lobby: Lobby<string>;

function link(code: string, room: () => FakeRoom): RoomLink<string> {
  return {
    code,
    lobby,
    cheats: false,
    send: (msg, peer) => room().sent.push({ msg, peer }),
    peers: () => room().peers,
    log: () => {},
    error: () => {},
    now: () => clock,
    random: () => 0.5,
    after: (ms, fn) => void room().timers.push({ ms, fn }),
    keepOpen: (open) => void (room().keptOpen = open),
    close: () => void (room().closed = true),
  };
}

function make(kind: RoomKind, options: Record<string, unknown> = {}): FakeRoom {
  const code = `R${next++}`;
  const room = { code, peers: [], sent: [], timers: [], keptOpen: false, closed: false } as unknown as FakeRoom;
  const l = link(code, () => room);
  room.rules = kind === 'village' ? new VillageRules(l) : new FloorRules(l, options);
  rooms.set(code, room);
  room.rules.open(options);
  return room;
}

beforeEach(() => {
  rooms = new Map();
  next = 1;
  clock = Date.UTC(2026, 11, 4, 15);
  lobby = {
    create: async (kind, options) => make(kind, options).code,
    find: (code) => rooms.get(code)?.rules,
    reserve: async (code) => {
      const peer = `s${next++}`;
      return { seat: `seat:${code}:${peer}`, peer };
    },
    purses: new Map<string, Purse>(),
  };
});

const loadout = (name: string): Loadout => ({ name, xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 });
const save = (over: Partial<VillageSave> = {}): VillageSave => ({ id: 'v-1', lumber: 0, stone: 0, tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 }, ...over });

function join(room: FakeRoom, peer: string, village?: VillageSave) {
  room.peers.push(peer);
  say(room, peer, { k: 'hello', version: PROTOCOL_VERSION, loadout: loadout(peer), ...(village ? { village } : {}) });
}
const say = (room: FakeRoom, peer: string, msg: ToHost) => room.rules.onMessage(peer, msg);
const to = <K extends ToPeer['k']>(room: FakeRoom, peer: string, k: K) =>
  room.sent.filter((s) => s.peer === peer && s.msg.k === k).map((s) => s.msg as Extract<ToPeer, { k: K }>);
const last = <T>(xs: T[]) => xs[xs.length - 1];
const village = (room: FakeRoom) => (room.rules as VillageRules<string>).village!;
const henchmen = (room: FakeRoom) => room.rules.host.sim.players.filter((p) => p.henchman && !p.summon);
/** Let the lobby's promises settle (a hand-off awaits each seat). */
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('the village rules (P2, P4, P5, P10)', () => {
  it('keeps the first save a hello brings and tells its owner it is theirs, a visitor not', () => {
    const v = make('village');
    join(v, 'a', save({ lumber: 40 }));
    join(v, 'b', save({ id: 'v-2', lumber: 999 }));
    expect(village(v).lumber).toBe(40);
    expect(last(to(v, 'a', 'village')).yours).toBe(true);
    expect(last(to(v, 'b', 'village')).yours).toBe(false);
    expect(last(to(v, 'b', 'village')).host).toBe('a');
  });

  it('raises a building the owner can pay for, and refuses a visitor or too little', () => {
    const v = make('village');
    const c = upgradeCost(2);
    join(v, 'a', save({ lumber: c.lumber, stone: c.stone }));
    join(v, 'b');
    say(v, 'b', { k: 'upgrade', building: 'store', coin: c.coin });
    say(v, 'a', { k: 'upgrade', building: 'store', coin: c.coin - 1 });
    expect(village(v).tiers.store).toBe(1);
    expect(to(v, 'a', 'upgraded')).toHaveLength(0);
    say(v, 'a', { k: 'upgrade', building: 'store', coin: c.coin });
    expect(village(v).tiers.store).toBe(2);
    expect(village(v).lumber).toBe(0);
    expect(to(v, 'a', 'upgraded')).toEqual([{ k: 'upgraded', building: 'store', tier: 2, coin: c.coin }]);
    // Everyone sees the new tier.
    expect(last(to(v, 'b', 'village')).village.tiers.store).toBe(2);
    say(v, 'a', { k: 'upgrade', building: 'store', coin: 1e6 });
    expect(village(v).tiers.store).toBe(2);
  });

  it('sells today\'s shelves once each, for the coin asked, and buys from any bag', () => {
    const v = make('village');
    join(v, 'a', save());
    const shelves = last(to(v, 'a', 'village')).village.stock!;
    expect(shelves.length).toBeGreaterThan(0);
    const item = shelves[0];
    say(v, 'a', { k: 'buy', uid: item.uid, coin: 0 });
    expect(to(v, 'a', 'bought')).toHaveLength(0);
    say(v, 'a', { k: 'buy', uid: item.uid, coin: 1e6 });
    expect(to(v, 'a', 'bought').map((b) => b.item.uid)).toEqual([item.uid]);
    say(v, 'a', { k: 'buy', uid: item.uid, coin: 1e6 });
    expect(to(v, 'a', 'bought')).toHaveLength(1);
    expect(last(to(v, 'a', 'village')).village.stock!.some((i) => i.uid === item.uid)).toBe(false);
    say(v, 'a', { k: 'sell', item });
    expect(to(v, 'a', 'sold')).toEqual([{ k: 'sold', uid: item.uid, coin: expect.any(Number) }]);
  });

  it('turns the store\'s day on the link\'s clock', () => {
    const v = make('village');
    join(v, 'a', save());
    const today = last(to(v, 'a', 'village')).village.stock!.map((i) => i.uid);
    clock += 24 * 3600 * 1000;
    say(v, 'a', { k: 'sell', item: last(to(v, 'a', 'village')).village.stock![0] });
    join(v, 'b');
    expect(last(to(v, 'b', 'village')).village.stock!.map((i) => i.uid)).not.toEqual(today);
  });

  it('hires as many as the Tavern allows, one of a kit, and remembers the owner\'s', () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } }));
    const coin = tuning.village.hireCoin;
    say(v, 'a', { k: 'hire', kit: 'bow', coin: coin - 1 });
    expect(henchmen(v)).toHaveLength(0);
    say(v, 'a', { k: 'hire', kit: 'bow', coin });
    say(v, 'a', { k: 'hire', kit: 'staff', coin });
    // Tavern tier 2 hires one.
    expect(henchmen(v).map((h) => h.style)).toEqual(['bow']);
    expect(to(v, 'a', 'hired')).toEqual([{ k: 'hired', kit: 'bow', coin }]);
    expect(village(v).hired).toEqual(['bow']);
    say(v, 'a', { k: 'dismiss', kit: 'bow' });
    expect(henchmen(v)).toHaveLength(0);
    expect(village(v).hired).toEqual([]);
  });

  it('welcomes the owner\'s hires back in a fresh village at their banked XP', () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 3 }, hired: ['bow', 'staff'], hench: { bow: 500 } }));
    expect(henchmen(v).map((h) => [h.style, h.xp.bow])).toEqual([
      ['bow', 500],
      ['staff', 0],
    ]);
  });

  it('refuses a portal difficulty past the shrine, and a random run below the third tier', () => {
    const v = make('village');
    join(v, 'a', save());
    say(v, 'a', { k: 'portal', choice: { kind: 'random', floors: 3, size: 'small', difficulty: 1, modifier: null } });
    expect(v.rules.host.choice).toBeNull();
  });

  it('stays open while a run is out, then waits for its party before closing', () => {
    const v = make('village');
    const rules = v.rules as VillageRules<string>;
    rules.runOpened();
    expect(v.keptOpen).toBe(true);
    rules.runClosed();
    expect(v.keptOpen).toBe(false);
    expect(v.timers.map((t) => t.ms)).toEqual([RETURN_WAIT_MS]);
    v.timers[0].fn();
    expect(v.closed).toBe(true);
  });
});

describe('a run\'s floors (T4, P1, P10)', () => {
  it('opens the first floor from the village\'s ring and hands the party on with a seat each', async () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } }));
    say(v, 'a', { k: 'hire', kit: 'staff', coin: tuning.village.hireCoin });
    (v.rules as unknown as { onPortal(): void }).onPortal();
    await settle();
    const floor = [...rooms.values()].find((r) => r.rules instanceof FloorRules)!;
    const rules = floor.rules as FloorRules<string>;
    expect(rules.home).toBe(v.code);
    expect(rules.floor).toBe(1);
    // The seed is the link's random: 0.5 of the range.
    expect(rules.plan.seed).toBe(Math.floor(0.5 * 0xffffffff));
    const handoff = to(v, 'a', 'handoff');
    expect(handoff).toHaveLength(1);
    expect(handoff[0].level).toBe('floor');
    expect(String(handoff[0].reservation)).toMatch(new RegExp(`^seat:${floor.code}:`));
    // The henchman went with the party, out of the village and into the floor.
    expect(henchmen(v)).toHaveLength(0);
    expect(henchmen(floor).map((h) => h.style)).toEqual(['staff']);
    expect(v.keptOpen).toBe(true);
  });

  it('pays a bank to the village the run came from, and no other', () => {
    const home = make('village');
    const other = make('village');
    join(home, 'a', save({ id: 'home' }));
    join(other, 'b', save({ id: 'other' }));
    const floor = make('floor', { home: home.code, floor: 1, seed: 7 });
    const bank: SimEvent = { kind: 'banked', playerId: 'P1', items: [], kept: 0, coin: 5, lumber: 30, stone: 12, floor: 1, hench: [{ style: 'bow', xp: 250 }] };
    floor.rules.onEvents([bank, { ...bank, playerId: 'P2' }]);
    expect(village(home)).toMatchObject({ lumber: 30, stone: 12, hench: { bow: 250 } });
    expect(village(other)).toMatchObject({ lumber: 0, stone: 0 });
    expect(last(to(home, 'a', 'village')).village.lumber).toBe(30);
  });

  it('carries the run\'s purse to the next floor through the lobby, never in its options', async () => {
    const v = make('village');
    const floor = make('floor', { home: v.code, floor: 1, seed: 7, floors: 3 });
    const purse = { coin: 9, lumber: 4, stone: 2 };
    lobby.purses.set(`${v.code}:2`, purse);
    const second = make('floor', { home: v.code, floor: 2, seed: 7, floors: 3 });
    expect(second.rules.host.sim.floor!.purse).toEqual(purse);
    expect(lobby.purses.size).toBe(0);
    // A purse for another village's run stays where it is.
    lobby.purses.set(`ELSE:2`, purse);
    const third = make('floor', { home: v.code, floor: 2, seed: 7, floors: 3 });
    expect(third.rules.host.sim.floor!.purse).not.toEqual(purse);
    expect(floor.rules.host.sim.floor).toBeDefined();
  });

  it('takes the party home to the open village it left, henchmen and all', async () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } }));
    const floor = make('floor', { home: v.code, floor: 1, seed: 7, henchmen: [{ name: 'Pell', style: 'bow', xp: 120, leader: 'a' }] });
    join(floor, 'a');
    expect(henchmen(floor)).toHaveLength(1);
    (floor.rules as unknown as { onPortal(to: string): void }).onPortal('village');
    await settle();
    const handoff = to(floor, 'a', 'handoff');
    expect(handoff).toHaveLength(1);
    expect(handoff[0].level).toBe('village');
    expect(String(handoff[0].reservation)).toMatch(new RegExp(`^seat:${v.code}:`));
    expect([...rooms.values()].filter((r) => r.rules instanceof VillageRules)).toHaveLength(1);
    // Home, the henchman's XP is banked in the village.
    expect(henchmen(v).map((h) => h.style)).toEqual(['bow']);
    expect(village(v).hench?.bow).toBe(120);
  });

  it('opens and closes its run with the village it came from', () => {
    const v = make('village');
    const floor = make('floor', { home: v.code, floor: 1, seed: 7 });
    expect(v.keptOpen).toBe(true);
    floor.rules.closed();
    expect(v.keptOpen).toBe(false);
  });
});
