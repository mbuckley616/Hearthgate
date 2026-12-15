import { beforeEach, describe, expect, it } from 'vitest';
import { tuning } from '../../config/tuning';
import { PROTOCOL_VERSION, type ToHost, type ToPeer } from '../../net/protocol';
import type { Loadout } from '../../sim/coop';
import type { Purse } from '../../sim/floorRun';
import { emptyMods } from '../../sim/gear';
import type { SimEvent } from '../../sim/types';
import { mossford } from '../../level/mossford';
import { village as hearthwick } from '../../level/village';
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

const loadout = (name: string): Loadout => ({ name, xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 });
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

  it("plays the town's own square and names it in the welcome, however the room learns the town (towns 5)", () => {
    const moss = { town: 'mossford' as const, roads: ['hearthwick-mossford' as const], tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 } };
    // Made by a hand-off naming the town.
    const handed = make('village', { town: 'mossford' });
    join(handed, 'a', save(moss));
    expect(handed.rules.host.played.level).toBe(mossford);
    expect(to(handed, 'a', 'welcome')[0]).toMatchObject({ town: 'mossford' });
    // A reload in Mossford: a fresh room, the first hello's save names it, before the welcome.
    const reloaded = make('village');
    join(reloaded, 'a', save(moss));
    expect(reloaded.rules.host.played.level).toBe(mossford);
    expect(to(reloaded, 'a', 'welcome')[0]).toMatchObject({ town: 'mossford' });
    expect(reloaded.rules.host.sim.players[0].x).toBeCloseTo(mossford.spawn.x);
    // Hearthwick keeps its square, and its welcome names no town (the page's default).
    const home = make('village');
    join(home, 'a', save());
    expect(home.rules.host.played.level).toBe(hearthwick);
    expect(to(home, 'a', 'welcome')[0]).not.toHaveProperty('town');
  });

  it("raises Mossford's Alchemist from a plot with what the road paid, and only in Mossford (towns 5)", () => {
    // The gatehouse's bank: about a hundred lumber and some stone (road-towns), the first build's few.
    const paid = { lumber: 100, stone: 40 };
    const first = upgradeCost(1);
    const moss = make('village', { town: 'mossford' });
    join(moss, 'a', save({ town: 'mossford', roads: ['hearthwick-mossford'], ...paid, tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 } }));
    expect(village(moss).tiers.alchemist).toBeUndefined();
    say(moss, 'a', { k: 'upgrade', building: 'alchemist', coin: first.coin });
    expect(village(moss).tiers.alchemist).toBe(1);
    expect(village(moss).lumber).toBe(paid.lumber - first.lumber);
    expect(to(moss, 'a', 'upgraded')).toEqual([{ k: 'upgraded', building: 'alchemist', tier: 1, coin: first.coin }]);
    expect(last(to(moss, 'a', 'village')).village.tiers.alchemist).toBe(1);
    // Hearthwick has no Alchemist to raise.
    const home = make('village');
    join(home, 'a', save(paid));
    say(home, 'a', { k: 'upgrade', building: 'alchemist', coin: first.coin });
    expect(village(home).tiers.alchemist).toBeUndefined();
    expect(to(home, 'a', 'upgraded')).toHaveLength(0);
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

  it('hires the Rogue (henchmen as classes) beside a Knight of the old sword kit, each its own, and a save keeps both', () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 3 }, hench: { sword: 300, rogue: 200 } }));
    const coin = tuning.village.hireCoin;
    say(v, 'a', { k: 'hire', kit: 'rogue', coin });
    say(v, 'a', { k: 'hire', kit: 'sword', coin });
    // The Rogue fights in the sword's style, but it is not the sword kit: both are hired, once each.
    say(v, 'a', { k: 'hire', kit: 'rogue', coin });
    expect(henchmen(v).map((h) => [h.name, h.style, h.heroClass])).toEqual([
      ['Sable', 'sword', 'rogue'],
      ['Garrick', 'sword', 'knight'],
    ]);
    expect(village(v).hired).toEqual(['rogue', 'sword']);
    say(v, 'a', { k: 'dismiss', kit: 'rogue' });
    expect(henchmen(v).map((h) => h.name)).toEqual(['Garrick']);
    expect(village(v).hired).toEqual(['sword']);
  });

  it('welcomes a hired Rogue back at its banked XP, and an old save\'s sword XP is the Knight\'s', () => {
    const v = make('village');
    join(v, 'a', save({ tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 4 }, hired: ['sword', 'rogue'], hench: { sword: 500, rogue: 120 } }));
    expect(henchmen(v).map((h) => [h.name, h.heroClass, h.xp.sword])).toEqual([
      ['Garrick', 'knight', 500],
      ['Sable', 'rogue', 120],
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
    const bank: SimEvent = { kind: 'banked', playerId: 'P1', items: [], kept: 0, coin: 5, lumber: 30, stone: 12, graveSilver: 4, floor: 1, hench: [{ style: 'bow', xp: 250 }] };
    floor.rules.onEvents([bank, { ...bank, playerId: 'P2' }]);
    expect(village(home)).toMatchObject({ lumber: 30, stone: 12, materials: { graveSilver: 4 }, hench: { bow: 250 } });
    expect(last(to(home, 'a', 'village')).village.materials).toEqual({ graveSilver: 4 });
    expect(village(other)).toMatchObject({ lumber: 0, stone: 0 });
    expect(last(to(home, 'a', 'village')).village.lumber).toBe(30);
  });

  it("pays the Briar Heart's heartwood to the village the run came from (towns 6)", () => {
    const home = make('village');
    join(home, 'a', save({ id: 'home' }));
    const floor = make('floor', { home: home.code, floor: 1, seed: 7 });
    const bank: SimEvent = { kind: 'banked', playerId: 'P1', items: [], kept: 0, coin: 5, lumber: 0, stone: 0, graveSilver: 2, heartwood: 6, floor: 3 };
    floor.rules.onEvents([bank]);
    expect(last(to(home, 'a', 'village')).village.materials).toEqual({ graveSilver: 2, heartwood: 6 });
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

describe('moving between hosts (Solo first 3)', () => {
  const portal = (r: FakeRoom, to?: string) => (r.rules as unknown as { onPortal(to?: string): void }).onPortal(to);

  it('sends a worker\'s party away at the next ring once its player has invited, carrying the run', async () => {
    let away = false;
    lobby.away = () => away;
    const floor = make('floor', { home: 'HOME', floor: 1, seed: 7, floors: 3, henchmen: [{ name: 'Pell', style: 'bow', xp: 120, leader: 'a' }] });
    join(floor, 'a');
    const me = floor.rules.host.playerOf('a')!;
    me.hp = 37;
    floor.rules.host.sim.floor!.purse = { coin: 11, lumber: 3, stone: 1 };
    away = true;
    portal(floor, 'deeper');
    await settle();
    // Nothing is made on this host: the page makes the next floor on the server.
    expect([...rooms.values()].filter((r) => r.rules instanceof FloorRules)).toHaveLength(1);
    expect(lobby.purses.size).toBe(0);
    const handoff = to(floor, 'a', 'handoff');
    expect(handoff).toHaveLength(1);
    const seat = handoff[0].reservation as { away: { kind: string; options: Record<string, unknown> } };
    expect(seat.away.kind).toBe('floor');
    const opts = seat.away.options;
    expect(opts.home).toBeUndefined();
    expect(opts).toMatchObject({ seed: 7, floors: 3, floor: 2 });
    expect(opts.carry).toMatchObject({ leader: 'a', hp: 37 });
    expect((opts.carry as { purse: Purse }).purse.coin).toBeGreaterThanOrEqual(11);
    expect(opts.henchmen).toMatchObject([{ style: 'bow', leader: 'a', xp: 120 }]);
    expect(henchmen(floor)).toHaveLength(0);
  });

  it('makes a carried floor whole on the other host: purse, home village, health and the henchmen\'s leader', async () => {
    const carried = {
      seed: 7, floors: 3, floor: 2,
      henchmen: [{ name: 'Pell', style: 'bow', xp: 120, leader: 'old-session', hp: 20 }],
      carry: { purse: { coin: 11, lumber: 3, stone: 1 }, hp: 37, leader: 'old-session', village: save({ id: 'mine', lumber: 50, hired: ['bow'], hench: { bow: 120 } }) },
    };
    const floor = make('floor', carried);
    await settle();
    expect(floor.rules.host.sim.floor!.purse).toEqual({ coin: 11, lumber: 3, stone: 1 });
    const rules = floor.rules as FloorRules<string>;
    const home = rooms.get(rules.home)!;
    expect(home.rules).toBeInstanceOf(VillageRules);
    expect(village(home)).toMatchObject({ id: 'mine', lumber: 50 });
    expect(home.keptOpen).toBe(true);
    join(floor, 'b');
    expect(floor.rules.host.playerOf('b')!.hp).toBe(37);
    const me = floor.rules.host.playerOf('b')!;
    expect(henchmen(floor)[0].brain?.leader).toBe(me.id);
    // A bank pays the carried home, and the ring home leads there.
    const bank: SimEvent = { kind: 'banked', playerId: me.id, items: [], kept: 0, coin: 5, lumber: 30, stone: 12, graveSilver: 0, floor: 2 };
    floor.rules.onEvents([bank]);
    expect(village(home).lumber).toBe(80);
    portal(floor, 'village');
    await settle();
    expect(String(to(floor, 'b', 'handoff')[0].reservation)).toMatch(new RegExp(`^seat:${home.code}:`));
  });

  it('closes a carried home nobody reached', () => {
    const v = make('village', { carry: { village: save({ id: 'mine' }) } });
    expect(village(v).id).toBe('mine');
    for (const t of v.timers.splice(0)) t.fn();
    expect(v.closed).toBe(true);
  });

  it('welcomes the owner\'s hires in a carried village on their first hello', () => {
    const mine = save({ id: 'mine', tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 3 }, hired: ['staff'], hench: { staff: 300 } });
    const v = make('village', { carry: { village: mine } });
    join(v, 'a', mine);
    expect(henchmen(v).map((h) => [h.style, h.xp.staff])).toEqual([['staff', 300]]);
  });

  it('on the server, sends a player home to their browser only when alone after a party and they said so', async () => {
    const v = make('village');
    join(v, 'a', save({ id: 'mine' }));
    join(v, 'b');
    say(v, 'a', { k: 'solo', on: true });
    // A friend is still here: the run is made on the server as ever.
    portal(v);
    await settle();
    expect(to(v, 'a', 'handoff')[0].reservation).toMatch(/^seat:/);

    const w = make('village');
    join(w, 'a', save({ id: 'mine' }));
    portal(w);
    await settle();
    // Alone, but never said so (no friend has been and gone): still the server's.
    expect(to(w, 'a', 'handoff')[0].reservation).toMatch(/^seat:/);

    const x = make('village');
    join(x, 'a', save({ id: 'mine' }));
    say(x, 'a', { k: 'solo', on: true });
    const before = rooms.size;
    portal(x);
    await settle();
    const seat = to(x, 'a', 'handoff')[0].reservation as { away: { kind: string; options: Record<string, unknown> } };
    expect(seat.away.kind).toBe('floor');
    expect(seat.away.options).toMatchObject({ floor: 1 });
    expect(seat.away.options.home).toBeUndefined();
    expect(rooms.size).toBe(before);
  });

  it('sends a lone player home from the end card to a village on the other host', () => {
    lobby.away = () => true;
    const floor = make('floor', { home: 'HOME', floor: 1, seed: 7 });
    join(floor, 'a');
    (floor.rules as unknown as { onHome(peer: string): void }).onHome('a');
    expect(to(floor, 'a', 'handoff')[0].reservation).toEqual({ away: { kind: 'village', options: { town: 'hearthwick' } } });
  });

  it('reads a carry for shape and bounds alone, an old focus ignored', () => {
    const f = make('floor', { seed: 7, carry: { purse: { coin: -5, lumber: 1, stone: 1 }, hp: 'lots', focus: { style: 'axe', floors: 2 } } });
    expect(f.rules.host.sim.floor!.purse).toBeUndefined();
    join(f, 'a');
    expect(f.rules.host.playerOf('a')!.hp).toBe(f.rules.host.playerOf('a')!.maxHp);
  });
});

describe('roads as runs and towns as rooms (towns 4)', () => {
  const portal = (r: FakeRoom, to?: string) => (r.rules as unknown as { onPortal(to?: string): void }).onPortal(to);
  const floors = () => [...rooms.values()].filter((r) => r.rules instanceof FloorRules);
  const villages = () => [...rooms.values()].filter((r) => r.rules instanceof VillageRules);
  const walked = ['hearthwick-mossford' as const];
  const tiers = (shrine: number) => ({ shrine, store: 1, storehouse: 1, tavern: 2 });

  it('walks the road out of Hearthwick\'s gate as a run of its stretches, for the owner with the shrine at II', async () => {
    const v = make('village');
    join(v, 'a', save({ tiers: tiers(1) }));
    join(v, 'b', save({ id: 'v-2', tiers: tiers(4) }));
    say(v, 'a', { k: 'road', road: 'hearthwick-mossford' });
    await settle();
    expect(floors()).toHaveLength(0);
    // A visitor's world is not the one walking it, whatever their shrine.
    village(v).tiers.shrine = 2;
    say(v, 'b', { k: 'road', road: 'hearthwick-mossford' });
    // Only this town's road.
    say(v, 'a', { k: 'road', road: 'mossford-cinderholt' });
    await settle();
    expect(floors()).toHaveLength(0);
    say(v, 'a', { k: 'hire', kit: 'staff', coin: tuning.village.hireCoin });
    say(v, 'a', { k: 'road', road: 'hearthwick-mossford' });
    await settle();
    expect(floors()).toHaveLength(1);
    const rules = floors()[0].rules as FloorRules<string>;
    expect(rules.plan).toMatchObject({ road: 'hearthwick-mossford', floors: 2 });
    expect(rules.homeTown).toBe('hearthwick');
    expect(rules.home).toBe(v.code);
    expect((rules.host as unknown as { world: { level: { dungeon: { def: { spec: { road?: true } } } } } }).world.level.dungeon.def.spec.road).toBe(true);
    expect(henchmen(floors()[0]).map((h) => h.style)).toEqual(['staff']);
    expect(to(v, 'a', 'handoff')[0].level).toBe('floor');
  });

  it('takes a road\'s next stretch and its camp\'s ring home as a dungeon\'s, back to the town it left', async () => {
    const v = make('village');
    join(v, 'a', save({ tiers: tiers(2) }));
    const first = make('floor', { road: 'hearthwick-mossford', home: v.code, floor: 1, seed: 1077 });
    join(first, 'a');
    portal(first, 'deeper');
    await settle();
    const second = floors().find((f) => (f.rules as FloorRules<string>).floor === 2)!;
    expect((second.rules as FloorRules<string>).plan.road).toBe('hearthwick-mossford');
    expect((second.rules.host as unknown as { world: { level: { dungeon: { def: { pieces: { kind: string }[] } } } } }).world.level.dungeon.def.pieces.some((p) => p.kind === 'gatehouse')).toBe(true);
    // The camp's gold ring: home to Hearthwick's open village, no road walked.
    const camp = make('floor', { road: 'hearthwick-mossford', home: v.code, floor: 1, seed: 1077 });
    join(camp, 'c');
    portal(camp, 'village');
    await settle();
    expect(to(camp, 'c', 'walked')).toHaveLength(0);
    expect(last(to(camp, 'c', 'handoff'))).toMatchObject({ level: 'village', town: 'hearthwick' });
    expect(String(last(to(camp, 'c', 'handoff')).reservation)).toMatch(new RegExp(`^seat:${v.code}:`));
  });

  it('seats the party in the town past a won road\'s gatehouse, henchmen and all, and tells the owner\'s browser the road is walked', async () => {
    const v = make('village');
    join(v, 'a', save({ id: 'mine', tiers: tiers(2) }));
    const gate = make('floor', { road: 'hearthwick-mossford', home: v.code, floor: 2, seed: 1077, henchmen: [{ name: 'Pell', style: 'bow', xp: 120, leader: 'a' }] });
    join(gate, 'a');
    join(gate, 'b');
    // Lost on the gatehouse, the ring leads home and nothing is walked.
    gate.rules.host.sim.run.phase = 'lost';
    portal(gate, 'village');
    await settle();
    expect(to(gate, 'a', 'walked')).toHaveLength(0);
    expect(last(to(gate, 'a', 'handoff')).town).toBe('hearthwick');
    gate.sent.length = 0;
    const won = make('floor', { road: 'hearthwick-mossford', home: v.code, floor: 2, seed: 1077, henchmen: [{ name: 'Pell', style: 'bow', xp: 120, leader: 'a' }] });
    join(won, 'a');
    join(won, 'b');
    won.rules.host.sim.run.phase = 'won';
    portal(won, 'village');
    await settle();
    // Everyone is told, with whose world it is: only the browser whose save is `mine` opens it.
    expect(to(won, 'a', 'walked').concat(won.sent.filter((s) => !s.peer && s.msg.k === 'walked').map((s) => s.msg as Extract<ToPeer, { k: 'walked' }>))).toContainEqual({ k: 'walked', road: 'hearthwick-mossford', world: 'mine' });
    const moss = villages().find((r) => r.rules.town === 'mossford')!;
    expect(moss).toBeDefined();
    for (const p of ['a', 'b']) {
      const h = last(to(won, p, 'handoff'));
      expect(h).toMatchObject({ level: 'village', town: 'mossford' });
      expect(String(h.reservation)).toMatch(new RegExp(`^seat:${moss.code}:`));
    }
    expect(henchmen(moss).map((h) => h.style)).toEqual(['bow']);
    // A friend's Hearthwick is not Mossford's save, nor is the friend's own Mossford (the room is the owner's world's); the owner's Mossford is.
    join(moss, 'b2', save({ id: 'friend', tiers: tiers(4) }));
    expect((moss.rules as VillageRules<string>).village).toBeNull();
    join(moss, 'b3', save({ id: 'friend', town: 'mossford', roads: walked, tiers: tiers(4) }));
    expect((moss.rules as VillageRules<string>).village).toBeNull();
    expect(last(to(moss, 'b3', 'village'))?.yours ?? false).toBe(false);
    join(moss, 'a2', save({ id: 'mine', town: 'mossford', roads: walked, tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 } }));
    expect(village(moss)).toMatchObject({ id: 'mine', town: 'mossford' });
    expect(last(to(moss, 'a2', 'village'))).toMatchObject({ yours: true, village: { town: 'mossford' } });
    // Its XP was banked as it arrived, once the save came.
    expect(village(moss).hench?.bow).toBe(120);
  });

  it('sends a player on past a won road from the end card, and home from a lost one', async () => {
    const v = make('village');
    join(v, 'a', save({ id: 'mine', tiers: tiers(2) }));
    const won = make('floor', { road: 'hearthwick-mossford', home: v.code, floor: 2, seed: 1077 });
    join(won, 'a');
    won.rules.host.sim.run.phase = 'won';
    say(won, 'a', { k: 'home' });
    (won.rules as unknown as { onHome(p: string): void }).onHome('a');
    await settle();
    expect(to(won, 'a', 'walked')).toContainEqual({ k: 'walked', road: 'hearthwick-mossford', world: 'mine' });
    expect(last(to(won, 'a', 'handoff'))).toMatchObject({ level: 'village', town: 'mossford' });
  });

  it('travels between opened towns at once from the road map, for the owner, henchmen and all', async () => {
    const moss = make('village', { town: 'mossford' });
    join(moss, 'a', save({ town: 'mossford', roads: walked, tiers: tiers(1) }));
    say(moss, 'a', { k: 'hire', kit: 'bow', coin: tuning.village.hireCoin });
    expect(henchmen(moss)).toHaveLength(1);
    // Not to where the party already is, and not for a visitor.
    say(moss, 'a', { k: 'travel', town: 'mossford' });
    join(moss, 'b', save({ id: 'v-2', town: 'mossford', roads: walked }));
    say(moss, 'b', { k: 'travel', town: 'hearthwick' });
    await settle();
    expect(villages()).toHaveLength(1);
    say(moss, 'a', { k: 'travel', town: 'hearthwick' });
    await settle();
    const home = villages().find((r) => r.rules.town === 'hearthwick' && r !== moss)!;
    expect(home).toBeDefined();
    expect(last(to(moss, 'a', 'handoff'))).toMatchObject({ level: 'village', town: 'hearthwick' });
    expect(last(to(moss, 'b', 'handoff'))).toMatchObject({ level: 'village', town: 'hearthwick' });
    expect(henchmen(home).map((h) => h.style)).toEqual(['bow']);
    expect(henchmen(moss)).toHaveLength(0);
    // The friend's hello landing first (their own Hearthwick) never owns the owner's town (the critic, 10 Dec).
    join(home, 'b3', save({ id: 'v-2', roads: walked, tiers: tiers(4) }));
    expect((home.rules as VillageRules<string>).village).toBeNull();
    // And back: Hearthwick's room knows Mossford is open from the owner's save.
    join(home, 'a3', save({ roads: walked, tiers: tiers(1) }));
    expect(village(home).id).toBe('v-1');
    // Told once the owner's save came, a visitor.
    expect(home.sent.filter((x) => x.msg.k === 'village' && (x.peer === 'b3' || !x.peer)).map((x) => x.msg).pop()).toMatchObject({ yours: false });
    say(home, 'a3', { k: 'travel', town: 'mossford' });
    await settle();
    expect(last(to(home, 'a3', 'handoff')).town).toBe('mossford');
    expect(henchmen(villages().find((r) => r.rules.town === 'mossford' && r !== moss)!).map((h) => h.style)).toEqual(['bow']);
  });

  it('keeps the party\'s hires in a town whose own Tavern is a plot, by Hearthwick\'s tier', () => {
    const moss = make('village', { town: 'mossford' });
    join(moss, 'a', save({ town: 'mossford', roads: walked, tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 }, tavern: 3, hired: ['bow', 'staff'], hench: { bow: 900 } }));
    expect(henchmen(moss).map((h) => h.style).sort()).toEqual(['bow', 'staff']);
    expect(henchmen(moss).find((h) => h.style === 'bow')!.xp.bow).toBe(900);
  });

  it('refuses travel to a town the owner\'s world has not opened', async () => {
    const v = make('village');
    join(v, 'a', save());
    say(v, 'a', { k: 'travel', town: 'mossford' });
    await settle();
    expect(villages()).toHaveLength(1);
    expect(to(v, 'a', 'handoff')).toHaveLength(0);
  });

  it('names a village Play makes by the first save its hello brings', () => {
    const v = make('village');
    expect(v.rules.town).toBe('hearthwick');
    join(v, 'a', save({ town: 'mossford', roads: walked }));
    expect(v.rules.town).toBe('mossford');
    // Once named, another town's save is not taken in its place.
    const w = make('village');
    join(w, 'a', save());
    expect(w.rules.town).toBe('hearthwick');
  });

  it('sends a worker\'s party away to the other host\'s town once its player has invited', async () => {
    lobby.away = () => true;
    const moss = make('village', { town: 'mossford' });
    join(moss, 'a', save({ town: 'mossford', roads: walked }));
    say(moss, 'a', { k: 'travel', town: 'hearthwick' });
    await settle();
    const h = last(to(moss, 'a', 'handoff'));
    expect(h).toMatchObject({ level: 'village', town: 'hearthwick', reservation: { away: { kind: 'village', options: { town: 'hearthwick' } } } });
    // A won road's gatehouse sends its party away into the town past it, and its road away keeps the road.
    const v = make('village');
    join(v, 'c', save({ id: 'mine', tiers: tiers(2) }));
    say(v, 'c', { k: 'road', road: 'hearthwick-mossford' });
    await settle();
    const seat = last(to(v, 'c', 'handoff')).reservation as { away: { kind: string; options: Record<string, unknown> } };
    expect(seat.away.kind).toBe('floor');
    expect(seat.away.options).toMatchObject({ road: 'hearthwick-mossford', floor: 1, town: 'hearthwick' });
    const won = make('floor', { ...seat.away.options, seed: 1077, floor: 2, carry: { village: save({ id: 'mine', tiers: tiers(2) }) } });
    join(won, 'c');
    await settle();
    won.rules.host.sim.run.phase = 'won';
    portal(won, 'village');
    await settle();
    expect(won.sent.some((s) => s.msg.k === 'walked' && s.msg.world === 'mine')).toBe(true);
    expect(last(to(won, 'c', 'handoff'))).toMatchObject({ town: 'mossford', reservation: { away: { kind: 'village', options: { town: 'mossford' } } } });
  });
});
