import { tuningEdits } from '@hearthgate/shared/config/edits';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { LevelKind, ToPeer } from '@hearthgate/shared/net/protocol';
import { toWire } from '@hearthgate/shared/net/pack';
import { readToHost } from '@hearthgate/shared/net/validate';
import type { Purse } from '@hearthgate/shared/sim/floorRun';
import { ArenaRules } from '@hearthgate/shared/game/room/ArenaRules';
import { FloorRules } from '@hearthgate/shared/game/room/FloorRules';
import type { Lobby, RoomKind, RoomLink, RoomRules } from '@hearthgate/shared/game/room/RoomRules';
import { VillageRules } from '@hearthgate/shared/game/room/VillageRules';
import { createPump, owedTicks, pumpWaitMs, type Pump } from '@hearthgate/shared/game/room/pump';

/*
 * A solo game's host in the player's own browser (Solo first 2, docs/solo-first.md): the room rules
 * the server runs (shared/src/game/room/), with a lobby and a pump of their own, for the one page
 * that talks to it. It runs in a Web Worker (worker.ts), where a timer keeps time with the tab hidden
 * and the fight's milliseconds stay off the thread that draws; it touches no DOM and no storage, so
 * the tests run it in Node too. The page is the slice's joiner, as on the server: it sends numbered
 * commands and draws the snapshots this sends, packed as the server packs them.
 *
 * What differs from the server's rooms (server/src/rooms/HostRoom.ts), on purpose:
 *   - one page, so no flood guard and no matchmaker: a room is a map entry, a seat a code and a
 *     session name the page takes when its `handoff` comes;
 *   - a real pause: `pause` stops every room's pump (scale 0), which the server never does because
 *     a party's game runs on for the others;
 *   - tuning is this worker's own copy, edited through the same `tune` message and sent back the
 *     same way.
 */

/** A seat in another of this host's rooms, reserved for the page by a hand-off. */
export interface LocalSeat {
  code: string;
  peer: string;
}

/** The page's side of the link (WorkerLink). */
export type PageToHost =
  | { t: 'create'; kind: 'village' | 'floor' | 'dungeon'; options: Record<string, unknown> }
  | { t: 'seat'; seat: LocalSeat }
  | { t: 'msg'; d: unknown }
  | { t: 'leave' }
  | { t: 'pause'; on: boolean }
  /** Solo first 3: the player has invited and the server is awake, so the next ring opens there (on), or not (off). */
  | { t: 'away'; on: boolean };

/** The host's side: the same events ServerLink raises. */
export type HostToPage =
  | { t: 'joined'; code: string; kind: LevelKind }
  | { t: 'error'; reason: string }
  | { t: 'msg'; d: unknown }
  | { t: 'closed'; code: number };

/** The wall clock and timers the host runs on (the worker's own, or a test's). */
export interface HostClock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realClock: HostClock = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** A Colyseus room closed by the room itself (`disconnect`): the page goes home, as from a server's. */
const CLOSE_BY_ROOM = 4000;
/** A seat nobody takes is given up after this long (Colyseus's own reservation time). */
const SEAT_EXPIRE_MS = 15_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface LocalRoom {
  code: string;
  kind: LevelKind;
  rules: RoomRules<LocalSeat>;
  /** Sessions in the room: the page's, while it is here. */
  peers: Set<string>;
  /** Seats reserved and not yet taken. */
  seats: Set<string>;
  keepOpen: boolean;
  pump: Pump;
  timer: unknown;
  sentTuning: number;
  disposed: boolean;
}

export class LocalHost {
  private readonly rooms = new Map<string, LocalRoom>();
  /** Where the page is: its room and its session there. */
  private at: { room: LocalRoom; peer: string } | null = null;
  private nextPeer = 1;
  private paused = false;
  /** Every party this host moves on goes to the server instead (Solo first 3: the player invited during a run). */
  private awayNext = false;
  /** Bumped on every tuning edit, as the server's process does; each room resends the set when it moves. */
  private tuningVersion = 0;
  private readonly lobby: Lobby<LocalSeat>;

  constructor(
    private readonly post: (m: HostToPage) => void,
    private readonly cheats: boolean,
    private readonly clock: HostClock = realClock,
    private readonly log: (text: string) => void = () => {},
  ) {
    const host = this;
    this.lobby = {
      async create(kind, options) {
        return host.make(kind, options).code;
      },
      find(code) {
        return host.rooms.get(code)?.rules;
      },
      async reserve(code) {
        const room = host.rooms.get(code);
        if (!room || room.disposed) throw new Error(`no room ${code}`);
        const peer = host.newPeer();
        room.seats.add(peer);
        host.clock.setTimeout(() => {
          if (room.seats.delete(peer)) host.maybeDispose(room);
        }, SEAT_EXPIRE_MS);
        return { seat: { code, peer }, peer };
      },
      purses: new Map<string, Purse>(),
      away: () => host.awayNext,
    };
  }

  /** A message from the page. */
  onPage(m: PageToHost): void {
    switch (m.t) {
      case 'create': {
        this.awayNext = false;
        this.leave();
        const room = this.make(m.kind === 'dungeon' ? 'arena' : m.kind, m.options);
        this.enter(room, this.newPeer());
        break;
      }
      case 'seat': {
        this.leave();
        const room = this.rooms.get(m.seat.code);
        if (room && !room.disposed && room.seats.delete(m.seat.peer)) this.enter(room, m.seat.peer);
        else {
          // As ServerLink does with a seat refused: a village of our own, so a hand-off never leaves us roomless.
          this.log(`seat ${m.seat.code} gone; starting a village`);
          this.enter(this.make('village', {}), this.newPeer());
        }
        break;
      }
      case 'msg': {
        const at = this.at;
        if (!at) return;
        const msg = readToHost(m.d);
        if (!msg) return;
        at.room.rules.onMessage(at.peer, msg);
        if (msg.k === 'tune') this.tuningVersion++;
        break;
      }
      case 'leave':
        this.leave();
        break;
      case 'pause':
        this.setPaused(m.on);
        break;
      case 'away':
        this.awayNext = m.on;
        break;
    }
  }

  /** The open rooms' codes (tests). */
  get codes(): string[] {
    return [...this.rooms.keys()];
  }

  /** Stop every room's clock, or start them again. Time owed up to now is stepped at the old speed first. */
  private setPaused(on: boolean): void {
    if (on === this.paused) return;
    for (const room of this.rooms.values()) this.pump(room);
    this.paused = on;
    for (const room of this.rooms.values()) this.pump(room);
  }

  private newPeer(): string {
    return `s${this.nextPeer++}`;
  }

  private newCode(): string {
    for (;;) {
      const code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }

  private make(kind: RoomKind | 'arena', options: Record<string, unknown>): LocalRoom {
    const room = {
      code: this.newCode(),
      kind: kind as LevelKind,
      peers: new Set<string>(),
      seats: new Set<string>(),
      keepOpen: false,
      pump: createPump(this.clock.now()),
      timer: null,
      sentTuning: this.tuningVersion,
      disposed: false,
    } as Omit<LocalRoom, 'rules'> as LocalRoom;
    this.rooms.set(room.code, room);
    const link = this.linkFor(room);
    room.rules = kind === 'village' ? new VillageRules(link) : kind === 'floor' ? new FloorRules(link, options) : new ArenaRules(link, options);
    room.rules.open(options);
    this.log(`[${room.kind} ${room.code}] created`);
    this.pump(room);
    return room;
  }

  private enter(room: LocalRoom, peer: string): void {
    room.peers.add(peer);
    this.at = { room, peer };
    this.post({ t: 'joined', code: room.code, kind: room.kind });
  }

  /** The page leaves the room it is in (a hand-off, or on purpose). */
  private leave(): void {
    const at = this.at;
    if (!at) return;
    this.at = null;
    at.room.peers.delete(at.peer);
    at.room.rules.onLeave(at.peer);
    this.maybeDispose(at.room);
  }

  /** A room closes once nobody is in it or on their way, unless its rules keep it open (a village waiting for its run). */
  private maybeDispose(room: LocalRoom): void {
    if (room.disposed || room.keepOpen || room.peers.size > 0 || room.seats.size > 0) return;
    this.dispose(room);
  }

  private dispose(room: LocalRoom): void {
    if (room.disposed) return;
    room.disposed = true;
    if (room.timer !== null) this.clock.clearTimeout(room.timer);
    room.timer = null;
    if (this.at?.room === room) {
      // The room closed with the page in it: tell it so, and it goes home as from a server's room.
      const peer = this.at.peer;
      this.at = null;
      room.peers.delete(peer);
      room.rules.onLeave(peer);
      this.post({ t: 'closed', code: CLOSE_BY_ROOM });
    }
    room.rules.closed();
    this.rooms.delete(room.code);
    this.log(`[${room.kind} ${room.code}] disposed`);
  }

  private linkFor(room: LocalRoom): RoomLink<LocalSeat> {
    const host = this;
    const tell = (msg: ToPeer | ReturnType<typeof toWire>) => this.post({ t: 'msg', d: msg });
    return {
      code: room.code,
      lobby: this.lobby,
      cheats: this.cheats,
      send: (msg, peer) => {
        const at = host.at;
        if (!at || at.room !== room || (peer !== undefined && peer !== at.peer)) return;
        tell(toWire(msg));
      },
      peers: () => [...room.peers],
      log: (text) => host.log(`[${room.kind} ${room.code}] ${text}`),
      error: (text, err) => host.log(`[${room.kind} ${room.code}] ${text}: ${err instanceof Error ? err.message : String(err)}`),
      now: () => Date.now(),
      random: () => Math.random(),
      after: (ms, fn) => void host.clock.setTimeout(() => !room.disposed && fn(), ms),
      keepOpen: (open) => {
        room.keepOpen = open;
        if (!open) host.maybeDispose(room);
      },
      close: () => host.dispose(room),
    };
  }

  /** Run every tick that wall time (at the fight's speed, 0 while paused) owes, then sleep until the next is due. */
  private pump(room: LocalRoom): void {
    if (room.disposed) return;
    if (room.timer !== null) this.clock.clearTimeout(room.timer);
    room.timer = null;
    const host = room.rules.host;
    const step = 1 / tuning.sim.tickRate;
    const scale = this.paused ? 0 : host.timeScale();
    const due = owedTicks(room.pump, this.clock.now(), scale, step);
    try {
      for (let i = 0; i < due && !room.disposed; i++) {
        const events = host.tick();
        if (events.length > 0) room.rules.onEvents(events);
      }
      if (room.sentTuning !== this.tuningVersion) {
        room.sentTuning = this.tuningVersion;
        if (this.at?.room === room) this.post({ t: 'msg', d: { k: 'tuning', edits: tuningEdits() } satisfies ToPeer });
      }
    } catch (err) {
      this.log(`[${room.kind} ${room.code}] step failed: ${err instanceof Error ? err.stack : String(err)}`);
    }
    if (room.disposed) return;
    // Paused, the pump sleeps until setPaused wakes it.
    if (scale > 0) room.timer = this.clock.setTimeout(() => this.pump(room), pumpWaitMs(room.pump, scale, step));
  }
}
