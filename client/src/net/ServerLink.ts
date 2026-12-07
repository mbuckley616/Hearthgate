import { tuning } from '@hearthgate/shared/config/tuning';
import type { LevelKind } from '@hearthgate/shared/net/protocol';
import { Client, type Room } from 'colyseus.js';

/** The Colyseus message type every message travels under (server/src/rooms/HostRoom.ts). */
const MSG = 'm';
/** A seat the server reserved and nobody took is given up after this long; the village is the fallback. */
const SEAT_TIMEOUT_MS = 8000;
/** A server that went away is asked for a fresh village this often, for this long: Render's deploy brings the new one up in about a minute. */
const HOME_RETRY_MS = 2000;
const HOME_GIVE_UP_MS = 150_000;
/** The server's close for a flood of inputs (server/src/rooms/HostRoom.ts): a kick, not a restart. */
export const CLOSE_INPUT_FLOOD = 4001;

/**
 * What the link can tell us: the slice's relay events, the ones a joiner heard. A joined room
 * reports its four-letter code and what it runs; the server is the only other end, so messages
 * come from peer 0.
 */
export type LinkEvent =
  | { t: 'joined'; code: string; kind: LevelKind }
  | { t: 'error'; reason: string }
  | { t: 'msg'; d: unknown }
  | { t: 'closed'; code: number };

/**
 * What ClientSession plays through: the server's room (ServerLink) or a solo game's host in this
 * browser's worker (WorkerLink, Solo first 2). Either raises the same events and carries the same
 * packed messages, so prediction, the clock and the views cannot tell them apart.
 */
export interface HostLink {
  onEvent(fn: (ev: LinkEvent) => void): void;
  readonly open: boolean;
  /** True when the host is this browser's own (a solo game), whose clock may stop. */
  readonly local: boolean;
  join(code: string | null, create?: 'village' | 'dungeon' | 'floor', options?: Record<string, unknown>): Promise<void>;
  handoff(reservation: unknown): Promise<void>;
  home(): Promise<void>;
  send(d: unknown): void;
  /** Stop the host's clock, or start it again: only a local host does. */
  pause(on: boolean): void;
  close(): void;
}

/**
 * A hosted client bakes its server in at build time (VITE_SERVER_URL); a dev client talks to the
 * same host on 2567. `?server=` overrides either.
 */
export function serverUrl(): string {
  const param = new URLSearchParams(location.search).get('server');
  if (param) return param;
  const baked = import.meta.env.VITE_SERVER_URL as string | undefined;
  return baked || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:2567`;
}

/**
 * Wake the server (Solo first 3): Render's free plan sleeps after 15 idle minutes and wakes in about a
 * minute on any request, so Invite asks for /health while the player plays on in the worker, and
 * moves the game only once it answers. Resolves true when it answers, false when it never does.
 */
export async function wakeServer(url: string = serverUrl(), giveUpMs = 120_000): Promise<boolean> {
  const health = `${url.replace(/^ws/, 'http').replace(/\/+$/, '')}/health`;
  const start = Date.now();
  while (Date.now() - start < giveUpMs) {
    try {
      const res = await fetch(health, { cache: 'no-store' });
      if (res.ok) return true;
    } catch {
      // Asleep, or the network is out: ask again.
    }
    await new Promise((r) => setTimeout(r, HOME_RETRY_MS));
  }
  return false;
}

/** What a room runs, from the name the server registered it under. */
function kindOf(room: Room): LevelKind {
  return room.name === 'dungeon' ? 'arena' : room.name === 'floor' ? 'floor' : 'village';
}

/**
 * The slice's RelayClient, pointed at Hearthgate's server: one Colyseus room at a time, a village
 * of our own (create), a friend's room by its code (joinById), or the next room a portal leads to
 * (a seat the server reserved, handoff). `coop.fakeLatencyMs` delays every message this browser
 * sends and every one it receives, so one tab sees the round trip the slice's two tabs made with
 * the setting on in both.
 */
export class ServerLink implements HostLink {
  readonly local = false;
  private room: Room | null = null;
  private handlers: ((ev: LinkEvent) => void)[] = [];
  private client: Client;

  constructor(url?: string) {
    this.client = new Client(url ?? serverUrl());
  }

  onEvent(fn: (ev: LinkEvent) => void): void {
    this.handlers.push(fn);
  }

  get open(): boolean {
    return this.room !== null && this.room.connection.isOpen;
  }

  /** Join a friend's room by code, or start one of our own when there is none: a village (Play), or a dungeon run straight away (the tests and the lab). */
  async join(code: string | null, create: 'village' | 'dungeon' | 'floor' = 'village', options: Record<string, unknown> = {}): Promise<void> {
    try {
      this.attach(code ? await this.client.joinById(code) : await this.client.create(create, options));
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      this.emit({ t: 'error', reason: code && /not found|locked|full/i.test(text) ? 'No game with that code, or it is full' : `Could not reach the server (${text})` });
    }
  }

  /**
   * Follow the party through a portal: leave this room (without waiting for it to answer) and take
   * the seat the server reserved in the next. A seat that is refused or never answers lands us in
   * a village of our own instead, so a hand-off can never leave us with no room.
   */
  async handoff(reservation: unknown): Promise<void> {
    const old = this.room;
    this.room = null;
    void old?.leave();
    let gaveUp = false;
    try {
      const seat = this.client.consumeSeatReservation(reservation as Parameters<Client['consumeSeatReservation']>[0]);
      // A seat that answers after we gave up on it is left at once.
      seat.then((r) => gaveUp && void r.leave(), () => {});
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('the seat never answered')), SEAT_TIMEOUT_MS));
      this.attach(await Promise.race([seat, timeout]));
    } catch (err) {
      gaveUp = true;
      console.warn('[link] hand-off seat failed; starting a village', err);
      await this.join(null);
    }
  }

  /**
   * The room went away under us (a deploy restarted the server, or the link dropped): start a
   * village of our own, as a refused hand-off does, asking again until the server answers.
   */
  async home(): Promise<void> {
    this.room = null;
    const start = Date.now();
    for (;;) {
      try {
        this.attach(await this.client.create('village'));
        return;
      } catch (err) {
        if (Date.now() - start > HOME_GIVE_UP_MS) {
          this.emit({ t: 'error', reason: `Could not reach the server (${err instanceof Error ? err.message : String(err)})` });
          return;
        }
        await new Promise((r) => setTimeout(r, HOME_RETRY_MS));
      }
    }
  }

  send(d: unknown): void {
    this.later(() => {
      if (this.open) this.room!.send(MSG, d);
    });
  }

  /** A party's game runs on for the others: Esc is a menu over it, never a pause. */
  pause(_on: boolean): void {}

  /** Leave on purpose: not the room going away under us, so no `closed`. */
  close(): void {
    const room = this.room;
    this.room = null;
    void room?.leave();
  }

  private attach(room: Room): void {
    this.room = room;
    room.onMessage(MSG, (d: unknown) => this.later(() => this.room === room && this.emit({ t: 'msg', d })));
    // Leaving the old room on a hand-off is not the connection closing.
    room.onLeave((code) => this.later(() => this.room === room && this.emit({ t: 'closed', code })));
    this.emit({ t: 'joined', code: room.roomId, kind: kindOf(room) });
  }

  private later(fn: () => void): void {
    const delay = tuning.coop.fakeLatencyMs;
    if (delay > 0) setTimeout(fn, delay);
    else fn();
  }

  private emit(ev: LinkEvent): void {
    for (const h of this.handlers) h(ev);
  }
}
