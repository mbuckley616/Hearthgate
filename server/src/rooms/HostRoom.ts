import { Room, matchMaker, type Client } from "@colyseus/core";
import { tuningEdits } from "@hearthgate/shared/config/edits";
import { tuning } from "@hearthgate/shared/config/tuning";
import type { LevelKind, ToPeer } from "@hearthgate/shared/net/protocol";
import { toWire } from "@hearthgate/shared/net/pack";
import { readToHost } from "@hearthgate/shared/net/validate";
import type { Purse } from "@hearthgate/shared/sim/floorRun";
import type { Lobby, RoomLink, RoomRules } from "@hearthgate/shared/game/room/RoomRules";
import { createCommandBucket, takeCommands, type CommandBucket } from "./bucket.js";
import { RoomTiming, TIMING } from "./timing.js";

/** Every message in both directions travels under this one Colyseus type, as the relay's one `msg`. */
export const MSG = "m";
/** Close code sent to a client dropped for flooding inputs (4000-4999 is the app range). */
export const CLOSE_INPUT_FLOOD = 4001;
/**
 * Ticks the loop may run back to back to catch up with wall time, half a second of them. Past this
 * the process stalled (a long GC pause, a sleeping laptop) and the lost time is dropped, not
 * replayed.
 */
const MAX_CATCHUP_TICKS = 30;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Bumped on every tuning edit this process applies; each room resends the set when it moves. */
let tuningVersion = 0;
/** Room codes in use, so two rooms never share one. */
const codes = new Set<string>();
/** Open rooms by code, so a hand-off can reach the one the party is going to (P10). */
const rooms = new Map<string, HostRoom>();

export type Seat = Awaited<ReturnType<typeof matchMaker.joinById>>;

/** The server's lobby for the rooms' rules (shared/src/game/room/): Colyseus's matchmaker and the open rooms. */
const lobby: Lobby<Seat> = {
  async create(kind, options) {
    return (await matchMaker.createRoom(kind, options)).roomId;
  },
  find(code) {
    return rooms.get(code)?.rules;
  },
  async reserve(code) {
    const seat = await matchMaker.joinById(code, {});
    return { seat, peer: seat.sessionId };
  },
  purses: new Map<string, Purse>(),
};

/** Cheats (the debug panel's skip-wave, spawn and kill buttons) work only in a dev build: npm run dev, or HEARTHGATE_DEV=1. */
export const CHEATS = process.env.HEARTHGATE_DEV === "1" || process.argv.includes("--dev");

/**
 * A Colyseus room around a room's rules (shared/src/game/room/, Solo first 1): the village and every
 * dungeon run. The rules (the village, a floor, the arena; hand-offs) live in shared/ so a solo
 * game's host in the browser runs the same copy; this is their plumbing on the server: the
 * matchmaker, codes, the input flood guard, the tick pump, the tuning broadcast and timing.
 * Every player joins as the slice's joiners did; solo is a room of one. The room id is a four-letter
 * code (the slice's invite codes), so a link or a typed code joins it by id, whichever kind it is.
 *
 * The tick is Hearthgate's: locked to wall time rather than run from setInterval (whose 16.7 ms fires
 * every 17-and-a-bit, running the fight slow), catching up through stalls of up to half a second.
 * Debug slow motion slows the clock that drives it, and every snapshot carries the scale so each
 * player's prediction slows with it.
 */
export abstract class HostRoom extends Room {
  maxClients = tuning.coop.maxPlayers;

  rules!: RoomRules<Seat>;
  private buckets = new Map<string, CommandBucket>();
  /** Fight time owed by wall time and not yet stepped (s). */
  private owed = 0;
  private lastPump = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private sentTuning = 0;
  /** The room's own timing, kept only under HEARTHGATE_TIMING=1 (the crowd item). */
  private timing: RoomTiming | null = TIMING ? new RoomTiming() : null;

  /** This room's rules, made with its link and create options. */
  protected abstract makeRules(link: RoomLink<Seat>, options: Record<string, unknown>): RoomRules<Seat>;

  protected abstract get kind(): LevelKind;

  onCreate(options: Record<string, unknown> = {}) {
    this.roomId = newCode();
    rooms.set(this.roomId, this);
    this.rules = this.makeRules(this.link(), options);
    // The snapshot is sent by the session at the end of its tick; Colyseus has no state to patch.
    this.patchRate = 0;

    this.onMessage(MSG, (client, raw: unknown) => {
      const msg = readToHost(raw);
      if (!msg) return;
      if (msg.k === "input") {
        // Counted in commands, not messages: the slice sends one message a frame with every tick in it.
        const bucket = this.buckets.get(client.sessionId);
        if (!bucket) return;
        if (!takeCommands(bucket, msg.cmds.length, performance.now())) {
          this.buckets.delete(client.sessionId);
          this.log(`dropping ${client.sessionId}: input flood`);
          client.leave(CLOSE_INPUT_FLOOD);
          return;
        }
      }
      this.rules.onMessage(client.sessionId, msg);
      if (msg.k === "tune") tuningVersion++;
    });

    this.rules.open(options);

    this.lastPump = performance.now();
    this.pump();
    this.log(`created${CHEATS && this.kind !== "village" ? " (dev: cheats on)" : ""}`);
  }

  onJoin(client: Client) {
    // The player enters the fight on their hello, which carries their loadout (the slice's join).
    this.buckets.set(client.sessionId, createCommandBucket(performance.now()));
    this.log(`${client.sessionId} connected (${this.clients.length}/${this.maxClients})`);
  }

  onLeave(client: Client) {
    this.rules.onLeave(client.sessionId);
    this.buckets.delete(client.sessionId);
    this.log(`${client.sessionId} left`);
  }

  onDispose() {
    if (this.timer !== null) clearTimeout(this.timer);
    this.rules.closed();
    codes.delete(this.roomId);
    rooms.delete(this.roomId);
    this.log("disposed");
  }

  protected log(text: string) {
    console.log(`[${this.kind} ${this.roomId}] ${text}`);
  }

  /** The rules' view of this room. */
  private link(): RoomLink<Seat> {
    const room = this;
    return {
      get code() {
        return room.roomId;
      },
      lobby,
      cheats: CHEATS,
      send: (msg, peer) => {
        // A snapshot travels as rows (net/pack.ts), packed once for everyone it goes to.
        const t = this.timing;
        const t0 = t ? performance.now() : 0;
        const wire = toWire(msg);
        const t1 = t ? performance.now() : 0;
        if (peer === undefined) this.broadcast(MSG, wire);
        else this.clients.getById(peer)?.send(MSG, wire);
        if (t && msg.k === "snap" && peer === undefined) {
          const t2 = performance.now();
          t.pack.push(t1 - t0);
          t.send.push(t2 - t1);
          t.sent(t2);
        }
      },
      peers: () => this.clients.map((c) => c.sessionId),
      log: (text) => this.log(text),
      error: (text, err) => console.error(`[${this.kind} ${this.roomId}] ${text}`, err),
      now: () => Date.now(),
      random: () => Math.random(),
      after: (ms, fn) => void this.clock.setTimeout(fn, ms),
      keepOpen: (open) => {
        this.autoDispose = !open;
      },
      close: () => void this.disconnect(),
    };
  }

  /** Run every tick that wall time (scaled by slow motion) owes, then sleep until the next is due. */
  private pump() {
    this.timer = null;
    const host = this.rules.host;
    const now = performance.now();
    const step = 1 / tuning.sim.tickRate;
    const scale = host.timeScale();
    this.owed += ((now - this.lastPump) / 1000) * scale;
    this.lastPump = now;
    if (this.owed > MAX_CATCHUP_TICKS * step) this.owed = step;
    try {
      const t = this.timing;
      let burst = 0;
      while (this.owed >= step) {
        this.owed -= step;
        const t0 = t ? performance.now() : 0;
        const events = host.tick();
        if (t) t.tick.push(performance.now() - t0);
        burst++;
        if (events.length > 0) this.rules.onEvents(events);
      }
      if (t) {
        if (burst > 0) t.burst.push(burst);
        const sim = host.sim;
        t.report((text) => this.log(text), {
          enemies: sim.enemies.filter((e) => e.ai !== "dead").length,
          players: sim.players.length,
        });
      }
      if (this.sentTuning !== tuningVersion) {
        this.sentTuning = tuningVersion;
        const msg: ToPeer = { k: "tuning", edits: tuningEdits() };
        this.broadcast(MSG, msg);
      }
    } catch (err) {
      console.error(`[${this.kind} ${this.roomId}] step failed`, err);
    }
    const waitMs = ((step - this.owed) / Math.max(0.01, scale)) * 1000;
    this.timer = setTimeout(() => this.pump(), Math.max(1, waitMs));
  }
}

function newCode(): string {
  for (;;) {
    const code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
    if (!codes.has(code)) {
      codes.add(code);
      return code;
    }
  }
}
