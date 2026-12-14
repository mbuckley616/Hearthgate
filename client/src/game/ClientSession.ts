import { applyServerEdits } from '@hearthgate/shared/config/edits';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { PortalState } from '@hearthgate/shared/game/portal';
import type { VillageSave, VillageView } from '@hearthgate/shared/game/villageSave';
import { arena, buildWorld, type World } from '@hearthgate/shared/level/arena';
import { floorLevel } from '@hearthgate/shared/level/floor';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import { village } from '@hearthgate/shared/level/village';
import { townLevel } from '@hearthgate/shared/level/townLevel';
import { fromWire, type ToPeerWire } from '@hearthgate/shared/net/pack';
import { PROTOCOL_VERSION, type LevelKind, type SeqCommand, type ToHost, type ToPeer } from '@hearthgate/shared/net/protocol';
import type { Loadout } from '@hearthgate/shared/sim/coop';
import { applyLoadout } from '@hearthgate/shared/sim/coop';
import { separateBodies } from '@hearthgate/shared/sim/enemies';
import { stepPlayer } from '@hearthgate/shared/sim/player';
import type { PlayerCommand, PlayerState, SimEvent, SimState } from '@hearthgate/shared/sim/types';
import { createSimState, worldNow } from '@hearthgate/shared/sim/world';
import { addArrivalSample, createClockSync, remoteTimeAt, type ClockConfig, type ClockSync } from '@hearthgate/shared/net/clock';
import { awaySeat, type AwaySeat } from '@hearthgate/shared/game/room/carry';
import type { RoadId, TownId } from '@hearthgate/shared/game/towns';
import { CLOSE_INPUT_FLOOD, ServerLink, type HostLink, type LinkEvent } from '../net/ServerLink';
import { SNAP_M, isPredictedFor, placedBy, placedEaseM, swingEaseM, thrownBy, thrownEaseM, swingMispredicted, withoutPresses, type Blend, type Session } from '@hearthgate/shared/game/Session';

/**
 * A replay that moves the hero further than this counts as a correction: Hearthgate's lab has counted
 * from 2 cm since Phase 0, so the numbers compare across the transplant. Smaller ones still ease out.
 */
const CORRECTION_M = 0.02;
/** A correction this far is a door into an interior (village.ts), not a prediction error. */
const DOOR_JUMP_M = 20;

/** A hero's plain fields (numbers, strings, booleans), for the lab's diagnosis. */
function scalars(p: PlayerState): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) if (v === null || typeof v !== 'object') out[k] = v;
  return out;
}

/** The clock's numbers, read from tuning each time so the panel tunes them live. */
/**
 * The village as the room holds it: Marta's stash (P9) stays in this browser until Phase 3. What the
 * henchmen wear goes (Michael, 4 Dec), for a fresh room to dress the hires it welcomes back.
 */
function villageOnly(v: VillageSave): VillageSave {
  const gear = Object.entries(v.gear ?? {}).filter(([, worn]) => worn && Object.keys(worn).length > 0);
  return {
    id: v.id,
    lumber: v.lumber,
    stone: v.stone,
    tiers: { ...v.tiers },
    ...(v.hench ? { hench: { ...v.hench } } : {}),
    ...(v.hired ? { hired: [...v.hired] } : {}),
    ...(v.materials ? { materials: { ...v.materials } } : {}),
    ...(gear.length > 0 ? { gear: structuredClone(Object.fromEntries(gear)) } : {}),
    // Which town, the roads walked and Hearthwick's Tavern tier (towns 4): the room is named by them.
    ...(v.town ? { town: v.town } : {}),
    ...(v.roads ? { roads: [...v.roads] } : {}),
    ...(v.tavern !== undefined ? { tavern: v.tavern } : {}),
  };
}

/** The events the save reads (`Game.progress`): a hand-off must not drop them with the old room's effects. */
const SAVE_EVENTS: ReadonlySet<SimEvent['kind']> = new Set(['banked', 'findsLost', 'coinKept', 'bagLost', 'pickup', 'lootTaken', 'levelUp', 'potionTaken', 'drank', 'runWon', 'runLost']);

export function keptAcrossHandoff(ev: SimEvent): boolean {
  return SAVE_EVENTS.has(ev.kind);
}

function clockConfig(): ClockConfig {
  const c = tuning.coop;
  return {
    windowMs: c.clockWindowMs,
    slewMsPerS: c.clockSlewMsPerS,
    snapMs: c.clockSnapMs,
    intervalMs: (Math.max(1, Math.round(c.snapshotEveryTicks)) * 1000) / tuning.sim.tickRate,
    baseMs: c.interpDelayMs,
    // Never later than the lag grace: hits on you wait coop.lagGraceMs so a dodge that was on time on
    // your screen counts, and an enemy drawn later than that would eat the grace (the lab, T2).
    maxMs: Math.max(c.interpDelayMs, Math.min(c.interpDelayMaxMs, c.lagGraceMs)),
  };
}

/** Each level's world, built once: the village and the arena (T3). */
const worlds: Partial<Record<LevelKind, World>> = {};
export function worldFor(kind: Exclude<LevelKind, 'floor'>): World {
  return (worlds[kind] ??= buildWorld(kind === 'village' ? village : arena));
}

/** A town's square (towns 5): Hearthwick's is the village's own world, each other town's built once. */
const townWorlds: Partial<Record<TownId, World>> = {};
export function townWorldFor(town: TownId): World {
  const level = townLevel(town);
  if (level === village) return worldFor('village');
  return (townWorlds[town] ??= buildWorld(level));
}

/** A generated floor's world, from the spec its room sent (T4); the same spec is the same floor, so the last one is kept. */
let lastFloor: { key: string; world: World } | null = null;
export function floorWorldFor(spec: FloorSpec): World {
  const key = JSON.stringify(spec);
  if (lastFloor?.key !== key) lastFloor = { key, world: buildWorld(floorLevel(spec)) };
  return lastFloor.world;
}

interface Snapshot {
  s: SimState;
  /** The local clock (s) when it arrived. */
  recv: number;
}

/** Corrections and snaps so far, for the debug readout, the lab and the tests. */
export interface PredictionStats {
  snapshots: number;
  /** Snapshots whose replay moved the hero over CORRECTION_M (eased out). */
  corrections: number;
  /** Corrections too big to ease (over 2.5 m), drawn as a jump. */
  snaps: number;
  /** Largest correction so far (m). */
  maxCorrection: number;
  /** Corrections over 10 cm, the ones a player might see through the ease (decisions.md, 27 Oct, T2). */
  bigCorrections: number;
  /**
   * The same, by what the hero was doing (here or on the server): their own swing or ability (its lunge
   * and turn toward a target that moved, decision A), taking a hit (a knock the browser could not
   * foresee), or neither: what is left is the network's.
   */
  bigBySwing: number;
  bigByHit: number;
  bigOther: number;
  /** Over 2.5 m, or going from down to standing: the server placed the hero (a restart, a revive, the gate), not the network. */
  bigPlaced: number;
  /** Sum of every correction (m), for the mean. */
  sumCorrection: number;
}

/**
 * Joining a fight: the slice's joiner, now how every player plays, since the fight runs on
 * Hearthgate's server (solo is a room of one). The server's snapshots are drawn a little in
 * the past (smooth, between two of them); the local hero runs ahead on its own prediction
 * (brief: "each player predicts their own movement and attack animations locally"). When a
 * snapshot arrives, the hero restarts from the server's version of it and replays the inputs
 * the server hasn't applied yet; any difference is eased out visually instead of snapping.
 *
 * Changed from the slice only where the host moved: the relay is a Colyseus room (ServerLink),
 * the server's tuning edits are applied as they arrive, and the clock that draws and predicts
 * runs at the server's speed, so the debug slow motion (now the server's) slows both.
 *
 * Since T3 a session lives through more than one room: the village first, then a dungeon run and
 * back, each a room of its own on the server. A portal's `handoff` drops everything that was the
 * old room's (its snapshots, the prediction, the clock: each room counts its own time) and joins the
 * next; `kind` and `world` follow the room, and `levelVersion` tells the game to rebuild its view.
 */
export class ClientSession implements Session {
  readonly role = 'client' as const;
  localId = '';
  /** The room's four-letter code once joined. */
  code: string;
  private relay: HostLink;
  /** The links this session has listened to: each gets one listener, which hears only while it is the relay. */
  private readonly heard = new WeakSet<HostLink>();
  /**
   * This browser's own host (Solo first 3), when it has one: a party on the server comes home to it
   * when the server goes away, and a move to the server that fails falls back to it.
   */
  homeLink: HostLink | null = null;
  /**
   * Makes this browser's own host when the game began on the server and has none (Solo first 4): a join's
   * or a jump's server going away lands the player in a village in the browser at once, not a retry loop.
   */
  makeHome: (() => HostLink) | null = null;
  /** A move to the server under way, and what to make in the worker instead if the server refuses it. */
  private fallback: { create: 'village' | 'floor'; options: Record<string, unknown> } | null = null;
  /** A hand-off to the other host waiting for the game to follow it (`takeAway`, `followAway`). */
  private away: AwaySeat['away'] | null = null;
  /** Seen another player since this session last played alone in its own browser. */
  private sawFriend = false;
  /** What this room was last told by `solo` (Solo first 3): that we are alone again and may go home. */
  private soloSaid = false;
  /** A solo game's clock stopped by Esc (Solo first 2): nothing is predicted and the drawn clock holds. */
  private paused = false;
  private state: 'joining' | 'playing' | 'refused' | 'hostLeft' = 'joining';
  /** The room went away under us and a village of our own is on its way (`ServerLink.home`). */
  private homeward = false;
  /**
   * Set as a homeward trip lands, until the game takes it (`takeDroppedHome`): the loading line
   * flashes by in under a second when the server is already back, so the village says why the run
   * ended (Michael, 4 Dec: "randomly teleported back to the town, without dying").
   */
  private droppedHome = false;
  private message = '';
  private snaps: Snapshot[] = [];
  /** Latest snapshot with the predicted hero in it: what prediction runs against. */
  private pred: SimState | null = null;
  private me: PlayerState | null = null;
  private prevMe: PlayerState | null = null;
  private seq = 0;
  /** Inputs sent but not yet applied by the server (replayed after each snapshot). */
  private history: SeqCommand[] = [];
  private outgoing: SeqCommand[] = [];
  private accumulator = 0;
  /** The server's clock on the least-delayed path, and the delay to draw behind it (T2: it adapts to late snapshots). */
  private sync: ClockSync = createClockSync(clockConfig());
  /** Host events, released when the drawn time reaches them. */
  private inbox: { t: number; ev: SimEvent }[] = [];
  /** The old room's own events still waiting to be drawn when a hand-off came, for the save alone. */
  private departed: { id: string; events: SimEvent[] } | null = null;
  /** Until this server time a correction eases up to `placedEaseM()`: the server just placed our hero (a tile's fall). */
  private placedUntil = -1;
  /** Server time until which a mispredicted swing's correction eases (the bow's backflip, 9 Nov). */
  private swungUntil = -1;
  /** Server time until which a heavy hit's throw eases up to `thrownEaseM()` (a Warden's slam, 17 Nov). */
  private thrownUntil = -1;
  /** Visual-only offset that eases out prediction corrections. */
  private err = { x: 0, y: 0, z: 0 };
  private loadout: Loadout;
  /** How fast the server runs the fight (1, or the debug slow motion's scale). */
  private speed = 1;
  /** Seconds of fight time on this machine: wall time at the server's speed. */
  private clock = 0;
  private clockWall = performance.now();
  /** What this room runs, and its world (collision, ground); the village until a room says otherwise. */
  kind: LevelKind = 'village';
  world: World = worldFor('village');
  /** Bumped each time a room is joined (the first, and each portal's), so the game rebuilds its view. */
  levelVersion = 0;
  /** The open rings and how full each is, from the latest snapshot. */
  portals: PortalState[] = [];
  /** The village this room is (P2), as its room last sent it; null outside one. */
  village: { view: VillageView; host: string; yours: boolean } | null = null;
  /** Bumped when `village` changes. */
  villageVersion = 0;
  /** Upgrades the owner made that the game has not paid for yet (P4): it takes them as it pays. */
  upgraded: Extract<ToPeer, { k: 'upgraded' }>[] = [];
  /** Purchases and sales the room made that the game has not settled in the save yet (P5). */
  trades: Extract<ToPeer, { k: 'bought' | 'sold' }>[] = [];
  /** Hires the room made that the game has not paid for yet (P10). */
  hires: Extract<ToPeer, { k: 'hired' }>[] = [];
  /** This browser's own village, sent in the hello when joining a village (P2). */
  private villageSave: VillageSave | null = null;
  /** What to draw before the first snapshot: this level, empty. */
  private empty: SimState;
  readonly stats: PredictionStats = { snapshots: 0, corrections: 0, snaps: 0, maxCorrection: 0, sumCorrection: 0, bigCorrections: 0, bigBySwing: 0, bigByHit: 0, bigOther: 0, bigPlaced: 0 };
  /** Bumped when the server's tuning edits arrive, so the debug panel can show them. */
  tuningVersion = 0;
  /**
   * The lab's diagnosis of big corrections (off unless set to an array): for each one over 10 cm, the
   * hero's fields where the server, at the acked input, differs from this browser's prediction of
   * that same input, and the command the input carried.
   */
  diag: { at: number; seq: number; size: number; modes: (string | undefined)[]; diffs: Record<string, [unknown, unknown]>; cmd: PlayerCommand | null }[] | null = null;
  private diagPred = new Map<number, Record<string, unknown>>();
  /** Predict enemies pushing the hero (T2); the lab turns it off with --no-shove to measure what it buys. */
  predictBodies = true;

  constructor(
    /** A friend's room code, or null to start a village of our own. */
    code: string | null,
    loadout: Loadout,
    /**
     * The host to play on: a server's URL (default: serverUrl(), from the page; the netcode test passes
     * its own), or a link of its own (a solo game's worker, WorkerLink).
     */
    url?: string | HostLink,
    /** With no code, the room to make: a village (Play), the slice's arena (?dungeon, the tests and the lab), or a generated floor (?floor). */
    create: 'village' | 'dungeon' | 'floor' = 'village',
    /** What to make it with: a floor's seed and size (?floor&seed=N&pieces=N). */
    createOptions: Record<string, unknown> = {},
  ) {
    this.relay = typeof url === 'object' ? url : new ServerLink(url);
    this.code = code ?? '';
    this.loadout = loadout;
    this.empty = createSimState(this.world.level, [], this.world);
    this.listen(this.relay);
    void this.relay.join(code, create, createOptions);
  }

  private listen(link: HostLink): void {
    if (this.heard.has(link)) return;
    this.heard.add(link);
    link.onEvent((ev) => link === this.relay && this.onRelay(ev));
  }

  /**
   * Move the game to another host (Solo first 3): leave this room as a hand-off leaves it, drop the
   * old link, and make a room on the new one, which the views then build as a portal's next room.
   * The worker's pause is let go first: a party's game is never paused, and the worker's clock must
   * run when the game comes back to it.
   */
  moveTo(link: HostLink, create: 'village' | 'floor', options: Record<string, unknown> = {}): void {
    if (this.paused) {
      this.tickClock();
      this.relay.pause(false);
      this.paused = false;
    }
    this.leaveRoom();
    const old = this.relay;
    this.relay = link;
    if (old !== link) old.close();
    this.code = '';
    this.fallback = !link.local && this.homeLink ? { create, options } : null;
    if (link.local) this.sawFriend = false;
    this.listen(link);
    void link.join(null, create, options);
  }

  /** A hand-off to the other host, once (Solo first 3): the game follows it after it has saved what the old room owed. */
  takeAway(): AwaySeat['away'] | null {
    const a = this.away;
    this.away = null;
    return a;
  }

  /**
   * Follow a hand-off to the other host: make its room on `link`. A run's floor takes this browser's
   * village save in its carry, from which that host makes the run's home.
   */
  followAway(away: AwaySeat['away'], link: HostLink): void {
    const options = { ...away.options };
    if (away.kind === 'floor' && this.villageSave) {
      const carry = typeof options.carry === 'object' && options.carry !== null ? options.carry : {};
      options.carry = { ...carry, village: villageOnly(this.villageSave) };
    }
    this.moveTo(link, away.kind, options);
  }

  get playing(): boolean {
    return this.state === 'playing' && !!this.me;
  }

  /** The server is gone or refused us: the game should offer to start again. */
  get ended(): boolean {
    return this.state === 'refused' || this.state === 'hostLeft';
  }

  /** True when the host is this browser's own worker (a solo game), which Esc may pause. */
  get local(): boolean {
    return this.relay.local;
  }

  /**
   * Stop a solo game's world, or start it again (Solo first 2): the worker's pump stops, and so does
   * this page's fight clock, so neither prediction nor the drawn world runs on past the last snapshot
   * and resuming is no correction. A party's game is never paused.
   */
  setPaused(on: boolean): void {
    if (!this.relay.local || on === this.paused) return;
    this.tickClock();
    this.paused = on;
    this.relay.pause(on);
  }

  get isPaused(): boolean {
    return this.paused;
  }

  /** The server's speed: Game scales its frame time by it, as the slice's host did with slow motion. */
  get timeScale(): number {
    return this.speed;
  }

  status(): string {
    switch (this.state) {
      case 'joining':
        if (this.homeward) return this.relay.local ? 'Taking you home…' : 'The server restarted. Taking you home…';
        return this.code ? `Joining game ${this.code}…` : 'Starting a game…';
      case 'playing': {
        if (!this.me) return `Joined ${this.code}, waiting for the fight…`;
        const n = this.pred?.players.length ?? 1;
        return `In ${this.code} · ${n} ${n === 1 ? 'player' : 'players'}`;
      }
      case 'refused':
        return `Couldn't join: ${this.message}`;
      case 'hostLeft':
        return 'Lost the connection to the server';
    }
  }

  /** True once after a dropped room's trip home has landed; reading it clears it. */
  takeDroppedHome(): boolean {
    const was = this.droppedHome;
    this.droppedHome = false;
    return was;
  }

  /** The loadout the next room's hello carries, without telling this room (D4: the potion belt). */
  keepLoadout(loadout: Loadout): void {
    this.loadout = loadout;
  }

  /** The village save the next village's hello carries. */
  setVillageSave(save: VillageSave): void {
    this.villageSave = save;
  }

  /**
   * The page's world (towns 4), told at once as the room says, before anything else of the next room
   * happens: a road walked to its gatehouse (`walked`, with whose world), and the town a hand-off leads
   * into, whose save the page plays from then on. `enter` answers with that town's village save, which
   * the next village's hello carries; the session cannot know a town's save itself. It is called after
   * the old room is left, so the page can take what that room owed first (`takeDeparted`).
   */
  towns: { walked(road: RoadId, world: string): void; enter(town: TownId): VillageSave | null } | null = null;

  setLoadout(loadout: Loadout, refill: boolean): void {
    this.loadout = loadout;
    if (this.me) applyLoadout(this.me, loadout, refill);
    if (this.state === 'playing') this.send({ k: 'loadout', loadout });
  }

  /** Ask the server for something the slice's host did itself (a restart, a tuning edit, a cheat). */
  request(msg: Extract<ToHost, { k: 'restart' | 'home' | 'drop' | 'dropMats' | 'tune' | 'cheat' | 'destination' | 'upgrade' | 'buy' | 'sell' | 'portal' | 'hire' | 'dismiss' | 'henchGear' | 'road' | 'travel' }>): void {
    if (this.state === 'playing') this.send(msg);
  }

  advance(cmd: PlayerCommand, dt: number): { ticks: number; events: SimEvent[] } {
    this.tickClock();
    const events: SimEvent[] = [];
    // Corrections fade out (exponentially, about correctionBlendMs to settle).
    const fade = Math.exp((-3 * dt * 1000) / Math.max(1, tuning.coop.correctionBlendMs));
    this.err.x *= fade;
    this.err.y *= fade;
    this.err.z *= fade;

    if (this.paused) return { ticks: 0, events: [] };
    if (!this.pred || !this.me) {
      // Nothing to steer yet; drop presses so they don't fire on arrival.
      return { ticks: 1, events: this.releaseInbox() };
    }
    const step = 1 / tuning.sim.tickRate;
    this.accumulator += dt;
    let ticks = 0;
    while (this.accumulator >= step && ticks < tuning.sim.maxStepsPerFrame) {
      const tickCmd = ticks === 0 ? cmd : withoutPresses(cmd);
      const sc = { seq: ++this.seq, cmd: tickCmd };
      this.history.push(sc);
      this.outgoing.push(sc);
      this.prevMe = structuredClone(this.me);
      this.predictTick(tickCmd, step);
      if (this.diag) this.diagPred.set(sc.seq, scalars(this.me));
      // Our own swings, shots, spells and melee contact play now, not a round trip later.
      for (const ev of this.pred.events) if (isPredictedFor(ev, this.localId)) events.push(ev);
      this.accumulator -= step;
      ticks++;
    }
    if (ticks === tuning.sim.maxStepsPerFrame) this.accumulator = Math.min(this.accumulator, step);
    if (this.outgoing.length > 0) {
      this.send({ k: 'input', cmds: this.outgoing });
      this.outgoing = [];
    }
    events.push(...this.releaseInbox());
    return { ticks, events };
  }

  /** Leave the room on purpose (the tests' reload). */
  close(): void {
    this.state = 'hostLeft';
    this.relay.close();
  }

  view(): Blend<SimState> {
    const snaps = this.snaps;
    const last = snaps[snaps.length - 1]?.s ?? this.pred ?? this.empty;
    const t = this.renderTime();
    for (let i = snaps.length - 2; i >= 0; i--) {
      const a = snaps[i].s;
      const b = snaps[i + 1].s;
      if (t >= a.time) {
        const alpha = b.time > a.time ? Math.min(1, (t - a.time) / (b.time - a.time)) : 1;
        return { prev: a, curr: b, alpha };
      }
    }
    const first = snaps[0]?.s ?? last;
    return { prev: first, curr: first, alpha: 1 };
  }

  hero(): Blend<PlayerState> | null {
    if (!this.me) return null;
    const shift = (p: PlayerState) => ({ ...p, x: p.x + this.err.x, y: p.y + this.err.y, z: p.z + this.err.z });
    return { prev: shift(this.prevMe ?? this.me), curr: shift(this.me), alpha: this.accumulator * tuning.sim.tickRate };
  }

  /** A world to run prediction in: the latest snapshot, with our predicted hero swapped in. */
  predictionState(): SimState | null {
    return this.pred;
  }

  /** Commands made so far, one a tick of the page's time. */
  get sent(): number {
    return this.seq;
  }

  /** Inputs the server has not applied yet. */
  get unacked(): number {
    return this.history.length;
  }

  private predictTick(cmd: PlayerCommand, step: number): void {
    const pred = this.pred!;
    pred.events = [];
    const w = worldNow(this.world, pred);
    stepPlayer(this.me!, cmd, step, w, pred);
    // The server pushes heroes out of enemy bodies in the enemy step, which prediction never runs:
    // push against the enemies as the last snapshot had them, or every brush with one is a correction (T2).
    if (this.predictBodies) for (const e of pred.enemies) if (e.ai !== 'dead') separateBodies(e, this.me!, w);
    pred.time += step;
  }

  /** The slice used performance.now(); this clock runs at the server's speed so slow motion slows the drawn world too. */
  private tickClock(): void {
    const wall = performance.now();
    if (!this.paused) this.clock += ((wall - this.clockWall) / 1000) * this.speed;
    this.clockWall = wall;
  }

  private renderTime(): number {
    return remoteTimeAt(this.sync, clockConfig(), this.clock * 1000) / 1000;
  }

  /** How far behind the server everyone else is drawn now, ms. */
  get drawDelayMs(): number {
    return this.sync.delay;
  }

  /** What the old room still owed this player's save when it handed off, with who they were there; once. */
  takeDeparted(): { id: string; events: SimEvent[] } | null {
    const d = this.departed;
    this.departed = null;
    return d;
  }

  private releaseInbox(): SimEvent[] {
    if (this.inbox.length === 0) return [];
    const t = this.renderTime();
    const out: SimEvent[] = [];
    while (this.inbox.length && this.inbox[0].t <= t) out.push(this.inbox.shift()!.ev);
    return out;
  }

  private send(msg: ToHost): void {
    this.relay.send(msg);
  }

  private onRelay(ev: LinkEvent): void {
    switch (ev.t) {
      case 'joined':
        this.code = ev.code;
        // A floor is built when its welcome brings the spec; until then the old room's stays drawn.
        if (ev.kind !== 'floor') this.enterWorld(ev.kind, worldFor(ev.kind));
        this.send({ k: 'hello', version: PROTOCOL_VERSION, loadout: this.loadout, ...(ev.kind === 'village' && this.villageSave ? { village: villageOnly(this.villageSave) } : {}) });
        break;
      case 'error': {
        // A move to the server that failed lands back in this browser's own host, the run's floor made there.
        const back = this.fallback;
        if (back && this.homeLink && this.relay !== this.homeLink) {
          console.warn('[session] the server refused the move; playing on in the browser', ev.reason);
          this.moveTo(this.homeLink, back.create, back.options);
          break;
        }
        this.state = 'refused';
        this.message = ev.reason;
        break;
      }
      case 'closed':
        if (this.state !== 'playing' && this.state !== 'joining') break;
        if (ev.code === CLOSE_INPUT_FLOOD) {
          this.state = 'hostLeft';
          break;
        }
        // Every deploy restarts the server and drops whoever is playing: say so, and go home to a
        // village of our own rather than leave the player on a dead room (3 Dec playtest).
        this.leaveRoom();
        this.homeward = true;
        // Home to the browser's own host, at once: the one this game began in (Solo first 3), or one made
        // now for a game that began on the server (Solo first 4). Only a page with no worker waits for a server.
        if (!this.relay.local && !this.homeLink && this.makeHome) this.homeLink = this.makeHome();
        if (!this.relay.local && this.homeLink) this.moveTo(this.homeLink, 'village');
        else void this.relay.home();
        break;
      case 'msg':
        this.onMessage(fromWire(ev.d as ToPeerWire));
        break;
    }
  }

  private onMessage(msg: ToPeer): void {
    if (msg.k === 'welcome') {
      if (this.homeward) this.droppedHome = true;
      this.homeward = false;
      this.localId = msg.id;
      this.state = 'playing';
      this.fallback = null;
      if (msg.floor) this.enterWorld('floor', floorWorldFor(msg.floor));
      // A town with its own square (towns 5): the host steps that one, so prediction must walk it too.
      else if (this.kind === 'village') {
        const world = townWorldFor(msg.town ?? 'hearthwick');
        if (world !== this.world) this.enterWorld('village', world);
      }
    } else if (msg.k === 'refused') {
      this.state = 'refused';
      this.message = msg.reason;
      this.relay.close();
    } else if (msg.k === 'tuning') {
      applyServerEdits(msg.edits);
      this.tuningVersion++;
    } else if (msg.k === 'snap') {
      this.portals = msg.portals;
      this.onSnapshot(msg.s, msg.acks, msg.ev, msg.scale);
    } else if (msg.k === 'upgraded') {
      this.upgraded.push(msg);
    } else if (msg.k === 'hired') {
      this.hires.push(msg);
    } else if (msg.k === 'bought' || msg.k === 'sold') {
      this.trades.push(msg);
    } else if (msg.k === 'village') {
      this.village = { view: msg.village, host: msg.host, yours: msg.yours };
      this.villageVersion++;
    } else if (msg.k === 'walked') {
      this.towns?.walked(msg.road, msg.world);
    } else if (msg.k === 'handoff') {
      this.leaveRoom();
      // Into a town (towns 4): its save is the one the hello there carries, so it is chosen now, after the
      // old room's owed events are kept (`takeDeparted`), which the page settles first so the bank a road's
      // gatehouse just paid is in the purse the hello brings.
      if (msg.level === 'village' && msg.town) {
        const save = this.towns?.enter(msg.town);
        if (save) this.villageSave = save;
      }
      // To the other host (Solo first 3): the game follows once it has saved what this room owed.
      const away = awaySeat(msg.reservation);
      if (away) this.away = away;
      else void this.relay.handoff(msg.reservation);
    }
  }

  /**
   * Forget everything that was the old room's: its snapshots, the prediction and the inputs it has
   * not applied, the server clock (each room counts its own time), events still waiting to be drawn.
   * The hero reappears where the next room's first snapshot puts it, so a portal is never a
   * correction.
   */
  private leaveRoom(): void {
    // The gold ring banks as it fires, so its `banked` rides the snapshot just ahead of the hand-off
    // and is still waiting for the drawn time: the effects may go, but what the save needs may not.
    const kept = this.inbox.map((e) => e.ev).filter(keptAcrossHandoff);
    if (kept.length && this.localId) this.departed = { id: this.localId, events: [...(this.departed?.events ?? []), ...kept] };
    this.state = 'joining';
    this.localId = '';
    this.snaps = [];
    this.pred = null;
    this.me = null;
    this.prevMe = null;
    this.history = [];
    this.outgoing = [];
    this.accumulator = 0;
    this.sync = createClockSync(clockConfig());
    this.inbox = [];
    this.err = { x: 0, y: 0, z: 0 };
    this.placedUntil = -1;
    this.swungUntil = -1;
    this.thrownUntil = -1;
    this.portals = [];
    this.village = null;
    this.villageVersion++;
    this.diagPred.clear();
    this.soloSaid = false;
  }

  /**
   * On the server with a browser host of our own (Solo first 3): once a friend has been here and gone,
   * tell the room we are alone again, so its next ring sends us home to the browser; a friend back
   * takes it back.
   */
  private sayAlone(s: SimState): void {
    if (this.relay.local || !this.homeLink || this.state !== 'playing') return;
    const people = s.players.filter((p) => !p.henchman).length;
    if (people > 1) this.sawFriend = true;
    const alone = this.sawFriend && people === 1;
    if (alone === this.soloSaid) return;
    this.soloSaid = alone;
    this.send({ k: 'solo', on: alone });
  }

  /** This room runs that level: build its empty state and tell the game to rebuild its views. */
  private enterWorld(kind: LevelKind, world: World): void {
    this.kind = kind;
    this.world = world;
    this.empty = createSimState(world.level, [], world);
    this.levelVersion++;
  }

  private onSnapshot(s: SimState, acks: Record<string, number>, events: SimEvent[], scale: number): void {
    this.tickClock();
    this.speed = scale;
    const now = this.clock;
    if (this.snaps.length && s.time <= this.snaps[this.snaps.length - 1].s.time) return;
    this.snaps.push({ s, recv: now });
    if (this.snaps.length > 12) this.snaps.shift();
    this.stats.snapshots++;
    this.sayAlone(s);

    // Track the server's clock on its least-delayed snapshots (clock.ts): a late one cannot drag it later.
    addArrivalSample(this.sync, clockConfig(), now * 1000, s.time * 1000);

    // Server events wait until the drawn world catches up with them, so effects line up with what's on screen.
    for (const ev of events) if (!isPredictedFor(ev, this.localId)) this.inbox.push({ t: s.time, ev });
    if (!this.localId) return;

    // Reconcile: restart from the server's version of our hero and replay what it hasn't seen.
    const ack = acks[this.localId] ?? 0;
    const ackedCmd = this.diag ? (this.history.find((h) => h.seq === ack)?.cmd ?? null) : null;
    this.history = this.history.filter((h) => h.seq > ack);
    const base = structuredClone(s);
    const mine = base.players.find((p) => p.id === this.localId);
    if (!mine) return;
    const before = this.me ? { x: this.me.x, y: this.me.y, z: this.me.z } : null;
    const modes = [this.me?.mode, mine.mode];
    // A collapsing tile put us back at its edge: the walk predicted onto it comes back as one correction,
    // which eases like any other (a quick pull back to the edge) rather than snapping (critic, 5 Nov).
    // It takes a few snapshots to fade, so the wider limit holds for half a second of server time.
    const placed = placedBy(events, this.localId);
    if (placed) this.placedUntil = s.time + 0.5;
    // A heavy hit threw us (a Warden's slam): the server's throw against the walk prediction kept up
    // is one big correction, a knockback, not a teleport; it eases like a placement (critic, 17 Nov).
    if (thrownBy(events, this.localId)) this.thrownUntil = s.time + 0.5;
    const predicted = this.me;
    this.pred = base;
    this.me = mine;
    const xp = { ...mine.xp };
    const serverMine = this.diag ? scalars(mine) : null;
    const predAtAck = this.diag ? this.diagPred.get(ack) : undefined;
    if (this.diag) for (const k of this.diagPred.keys()) if (k <= ack) this.diagPred.delete(k);
    for (const h of this.history) {
      this.predictTick(h.cmd, 1 / tuning.sim.tickRate);
      if (this.diag) this.diagPred.set(h.seq, scalars(mine));
    }
    // Replayed hits mustn't count XP twice; the server's number is the truth.
    mine.xp = xp;
    base.events = [];
    // A swing decided on the other side of the heavy line from the server's runs a different step,
    // and a step's lunge (the bow's 2.5 m backflip) is a correction past the snap limit that is
    // really a prediction gone wrong: ease it, and the one that undoes it a few ticks later.
    if (predicted && swingMispredicted(predicted, mine)) this.swungUntil = s.time + 0.25;
    if (before && this.prevMe) {
      const d = { x: before.x - mine.x, y: before.y - mine.y, z: before.z - mine.z };
      const size = Math.hypot(d.x, d.y, d.z);
      if (size > CORRECTION_M) {
        this.stats.corrections++;
        this.stats.maxCorrection = Math.max(this.stats.maxCorrection, size);
        if (size > 0.1) {
          this.stats.bigCorrections++;
          if (placed || size > SNAP_M || (modes[0] === 'down' && modes[1] !== 'down')) this.stats.bigPlaced++;
          else if (modes.some((m) => m === 'attack' || m === 'ability')) this.stats.bigBySwing++;
          else if (modes.some((m) => m === 'hurt' || m === 'down')) this.stats.bigByHit++;
          else this.stats.bigOther++;
          if (this.diag && serverMine && predAtAck) {
            const diffs: Record<string, [unknown, unknown]> = {};
            for (const k of Object.keys(serverMine)) if (serverMine[k] !== predAtAck[k]) diffs[k] = [predAtAck[k], serverMine[k]];
            this.diag.push({ at: s.time, seq: ack, size, modes, diffs, cmd: ackedCmd });
            if (this.diag.length > 200) this.diag.shift();
          }
        }
        this.stats.sumCorrection += size;
      }
      this.err.x += d.x;
      this.err.y += d.y;
      this.err.z += d.z;
      // Keep the previous tick in the same frame of reference so the blend between them doesn't jump.
      this.prevMe.x -= d.x;
      this.prevMe.y -= d.y;
      this.prevMe.z -= d.z;
      // Far off (a teleport, a restart): just snap. A door into an interior is the server's to take and
      // lands tens of metres away: that is a door, not a prediction gone wrong, so it is not counted.
      const limit = Math.max(SNAP_M, s.time < this.placedUntil ? placedEaseM() : 0, s.time < this.swungUntil ? swingEaseM() : 0, s.time < this.thrownUntil ? thrownEaseM() : 0);
      if (Math.hypot(this.err.x, this.err.z) > limit) {
        if (Math.hypot(this.err.x, this.err.z) < DOOR_JUMP_M) this.stats.snaps++;
        this.err = { x: 0, y: 0, z: 0 };
        this.prevMe = structuredClone(mine);
      }
    } else {
      this.prevMe = structuredClone(mine);
    }
  }
}
