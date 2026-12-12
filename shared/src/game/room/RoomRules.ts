import { buildWorld, type LevelDef } from '../../level/arena';
import type { LevelKind, ToHost, ToPeer } from '../../net/protocol';
import type { Purse } from '../../sim/floorRun';
import { readHenchmanCards, type HenchmanCard } from '../../sim/henchman';
import type { SimEvent } from '../../sim/types';
import { HostSession } from '../HostSession';
import { jumpById, jumpHenchmen, jumpLoadout, jumpVillage, type JumpPoint } from '../jumps';
import type { PortalTo } from '../portal';
import { readCarry, type AwaySeat, type Carry } from './carry';
import { isTown, type TownId } from '../towns';

/*
 * The rules of a room (Solo first 1, docs/solo-first.md): what the village, a floor and the arena
 * do with their HostSession and with each other, lifted out of the server's Colyseus rooms so a
 * solo game's host in the browser can run the same copy. Where they run is behind two small
 * interfaces, written once by the server (server/src/rooms/) and later by the worker:
 *
 *   RoomLink  one room's plumbing: send to a player or to all, who is here, a log, the wall clock
 *             (the store's day), a random seed for a run, a timer, and whether it may close.
 *   Lobby     what every room in the process shares: make a room, find an open one by code,
 *             reserve a seat in one for a player being handed on, and the purses travelling
 *             between floors.
 *
 * Nothing here reads a wall clock, a random source or a timer of its own; everything comes in
 * through the link, so shared/ stays typed against the ES library alone.
 *
 * The map of what moved (each kept as it was, message for message):
 *   RoomRules     the session and its callbacks; a message after the session (onPeerMessage);
 *                 henchmen arriving in the create options; the party's hand-off on a ring
 *                 (henchmen, the hirer's session renamed, health down a run) and one
 *                 player's walk home from the end card (D10).
 *   VillageRules  the village save (P2) and its owners, tiers and upgrades (P4), plots, the store's
 *                 shelves, buy and sell (P5), Wren's portal menu (P7), hire and dismiss and the
 *                 hires kept (P10, P12, 3 Dec), banks credited (P1), henchmen's XP banked, a run
 *                 planned on the ring, and staying open while a run is out.
 *   FloorRules    the run plan and which floor (T4), the purse to the next floor (31 Oct), a bank
 *                 paid to the village it came from, home on the gold ring or the end card.
 *   ArenaRules    the slice's antechamber: home on its ring.
 */

/** The kinds of room a lobby makes for a hand-off. */
export type RoomKind = 'village' | 'floor';

/** A seat reserved for one player in another room: what their browser takes, and their session there. */
export interface Reserved<Seat> {
  seat: Seat;
  peer: string;
}

/** What every room in one process (the server, or a worker) shares. */
export interface Lobby<Seat = unknown> {
  /** Make a room of this kind; resolves to its code. */
  create(kind: RoomKind, options: Record<string, unknown>): Promise<string>;
  /** The rules of the open room with this code. */
  find(code: string): RoomRules<Seat> | undefined;
  /** Reserve a seat in the room with this code. */
  reserve(code: string): Promise<Reserved<Seat>>;
  /**
   * The unbanked pay a run is taking to its next floor (Michael, 31 Oct), by its village and that
   * floor, kept between the deeper ring and the new room's creation; never in create options, which
   * a browser can send for itself.
   */
  readonly purses: Map<string, Purse>;
  /**
   * Solo first 3: true while every party this host moves on is to go to the other host instead (a
   * solo game's worker whose player has invited: the next ring opens on the server). Left out on the
   * server, whose rooms decide by player (`solo`).
   */
  away?(): boolean;
}

/** One room's plumbing, as the rules see it. */
export interface RoomLink<Seat = unknown> {
  /** The room's code (its id). */
  readonly code: string;
  readonly lobby: Lobby<Seat>;
  /** Whether the debug panel's cheats work (a dev build). */
  readonly cheats: boolean;
  /** Send to one player, or to everyone here when peer is left out (the session's own send). */
  send(msg: ToPeer, peer?: string): void;
  /** The players here, by session. */
  peers(): readonly string[];
  log(text: string): void;
  error(text: string, err: unknown): void;
  /** Wall-clock milliseconds (the store's day turns on it). */
  now(): number;
  /** A random number in [0, 1) (a run's seed). */
  random(): number;
  /** Run fn once after ms of wall time. */
  after(ms: number, fn: () => void): void;
  /** true: stay open while empty (a run is out); false: close once empty, as a room does by default. */
  keepOpen(open: boolean): void;
  /** Close the room now. */
  close(): void;
}

export abstract class RoomRules<Seat = unknown> {
  readonly host: HostSession;
  private handingOff = false;
  /** Players being sent home on their own from the end card (D10), so a second press does nothing. */
  private readonly leaving = new Set<string>();
  /** Players whose browser can host them alone and who are alone again after a party (Solo first 3, `solo`). */
  private readonly soloPeers = new Set<string>();
  /** What the party brought from the other host (Solo first 3), until the first hello takes it. */
  protected carry: Carry = {};

  abstract get kind(): LevelKind;

  /** Which town a village room is (towns 4); undefined for any other room. */
  get town(): TownId | undefined {
    return undefined;
  }

  constructor(
    protected readonly link: RoomLink<Seat>,
    /** The level this room plays (a floor reads it from its run plan before calling super). */
    level: LevelDef,
    /** The jump this room was made for (docs/jump-ins.md): it gives every hero its loadout and the first its company. */
    protected jump: JumpPoint | null = null,
  ) {
    const world = buildWorld(level);
    this.host = new HostSession(
      world,
      (msg, peer) => link.send(msg, peer),
      link.cheats,
      (to) => this.onPortal(to),
      (peer) => {
        if (link.peers().includes(peer) && !this.leaving.has(peer)) this.onHome(peer);
      },
    );
  }

  /** The party took an open ring (to where it leads): move them on (handOff). */
  protected abstract onPortal(to: PortalTo): void;
  /** A player asked to go home from a finished floor (D10); only a floor answers. */
  protected onHome(_peer: string): void {}
  /** A player's message, after the session has taken it (P2: the village reads a hello's save; P4: an upgrade). */
  protected onPeerMessage(_peer: string, _msg: ToHost): void {}
  /** What a tick did (P2: a floor pays its banks to the village it came from). */
  onEvents(_events: readonly SimEvent[]): void {}

  /** The room is made and listed in its lobby: henchmen arriving with a party through a ring (P10). */
  open(options: Record<string, unknown>): void {
    // A village jump names itself in the create options (a floor's reads them before it is built).
    if (!this.jump && this.kind === 'village') this.jump = jumpById(options.jump)?.village ? jumpById(options.jump)! : null;
    this.carry = readCarry(options.carry);
    const hench = readHenchmanCards(options.henchmen);
    if (hench.length > 0) this.welcomeHenchmen(hench);
  }

  /** The room is closing. */
  closed(): void {}

  /** A message from a player, already checked by validate.ts. */
  onMessage(peer: string, msg: ToHost): void {
    if (msg.k === 'solo') {
      if (msg.on) this.soloPeers.add(peer);
      else this.soloPeers.delete(peer);
      return;
    }
    if (msg.k === 'hello' && !this.host.hasPeer(peer)) this.takeCarry(peer);
    const j = this.jump;
    if (j && msg.k === 'hello' && this.isJumpPeer(j, peer, msg.village?.id)) this.jumpPeers.add(peer);
    if (j && (msg.k === 'hello' || msg.k === 'loadout') && this.jumpPeers.has(peer)) {
      // A jump's hero is the table's, whatever the browser sent (rule 1); its company comes with the first.
      msg = { ...msg, loadout: jumpLoadout(j, msg.loadout.name) };
      // A village jump's village is the table's too: the room keeps it and its hires come back with it.
      const village = jumpVillage(j);
      if (msg.k === 'hello' && village) msg = { ...msg, village };
      const first = msg.k === 'hello' && !this.jumpCompany;
      this.host.onMessage(peer, msg);
      if (first && this.host.hasPeer(peer)) {
        this.jumpCompany = true;
        this.host.receiveHenchmen(jumpHenchmen(j));
      }
      this.onPeerMessage(peer, msg);
      return;
    }
    this.host.onMessage(peer, msg);
    this.onPeerMessage(peer, msg);
  }
  private jumpCompany = false;
  /** The players this room's jump gives the table's hero (and village): see `isJumpPeer`. */
  private readonly jumpPeers = new Set<string>();

  /**
   * Who plays the table's hero. On a floor jump, everyone. In a village jump, the page that made it (the
   * first hello, whatever it sent) and any other jump page (its hello brings the table's village); a friend
   * who joins by code keeps their own hero and village, a visitor, since their page saves to their real
   * profile and a jump never touches the real save (docs/jump-ins.md; the critic, 9 Dec).
   */
  private isJumpPeer(j: JumpPoint, peer: string, villageId: string | undefined): boolean {
    if (this.jumpPeers.has(peer)) return true;
    if (this.kind !== 'village') return true;
    return !this.jumpCompany || villageId === jumpVillage(j)?.id;
  }

  onLeave(peer: string): void {
    this.host.onPeerLeft(peer);
    this.leaving.delete(peer);
    this.soloPeers.delete(peer);
    this.jumpPeers.delete(peer);
  }

  /**
   * The first player in brings what the party carried from the other host (Solo first 3): their health
   * from the floor before, and the henchmen who follow them, as a hand-off on one host
   * arranges before it sends the seat.
   */
  private takeCarry(peer: string): void {
    const c = this.carry;
    if (c.hp === undefined && c.leader === undefined) return;
    this.carry = { ...(c.purse ? { purse: c.purse } : {}), ...(c.village ? { village: c.village } : {}) };
    if (c.hp !== undefined) this.host.awaitHealth(peer, c.hp);
    if (c.leader !== undefined) this.host.renameAwaitedLeader(c.leader, peer);
  }

  /**
   * Whether the party's next room is on the other host (Solo first 3): in a worker whose player has
   * invited, always; on the server, when the one player here is alone again after a party and their
   * browser can host them.
   */
  protected goesAway(): boolean {
    const lobby = this.link.lobby;
    if (lobby.away) return lobby.away();
    const peers = this.link.peers();
    return peers.length === 1 && this.soloPeers.has(peers[0]);
  }

  /**
   * The party leaves this host (Solo first 3): each player is sent an away seat, the room to make on
   * the other host and what to make it with, carrying what a hand-off here would have arranged (the
   * henchmen, the player's health down a run, the purse the floor put in `createOptions.carry`).
   * A run's home village is not reachable from the other host, so `home` stays behind; the page adds
   * its village save, from which that host makes the run a home of its own.
   */
  private handAway(kind: RoomKind, level: LevelKind, createOptions: Record<string, unknown>, henchmen: readonly HenchmanCard[]): void {
    const peers = [...this.link.peers()];
    const options: Record<string, unknown> = { ...createOptions };
    delete options.home;
    for (const peer of peers) {
      const carry: Carry = { ...readCarry(createOptions.carry), leader: peer };
      if (level === 'floor') {
        const hp = this.host.healthOf(peer);
        if (hp !== undefined) carry.hp = hp;
      }
      // A village is made from the save the player's hello brings, its hires with it: only a floor takes henchmen.
      const town = isTown(createOptions.town) ? createOptions.town : 'hearthwick';
      const away: AwaySeat = { away: { kind, options: kind === 'floor' ? { ...options, henchmen, carry } : { town } } };
      this.link.send({ k: 'handoff', reservation: away, level, ...(kind === 'village' ? { town } : {}) }, peer);
    }
    this.link.log(`handed ${peers.length} away to a ${kind} on the other host`);
  }

  /** The party's henchmen arriving here (P10); the village sets them to what they have banked (P12). */
  welcomeHenchmen(cards: readonly HenchmanCard[]): void {
    this.host.receiveHenchmen(cards);
  }

  /**
   * Move everyone here into another room: the room `code` names, or else a fresh one of `kind` made
   * with `createOptions`. Each player gets a seat reserved there and a `handoff` message with it. If
   * the lobby refuses, the portal reopens so the party can try again.
   */
  protected async handOff(kind: RoomKind, level: LevelKind, code: string | null, createOptions: Record<string, unknown>): Promise<string | null> {
    if (this.handingOff) return null;
    this.handingOff = true;
    const peers = [...this.link.peers()];
    const lobby = this.link.lobby;
    // The party's henchmen go with it (P10): into the new room's options, or straight to the one that is open.
    // The ring to the next floor heals nobody (Michael, 4 Dec); home to the village, they arrive whole.
    const henchmen = this.host.takeHenchmen(level === 'floor');
    if (this.goesAway()) {
      this.handAway(kind, level, createOptions, henchmen);
      this.handingOff = false;
      return null;
    }
    try {
      const target = code ?? (await lobby.create(kind, { ...createOptions, henchmen }));
      if (code && henchmen.length > 0) lobby.find(code)?.welcomeHenchmen(henchmen);
      // Into a village, the page plays that town's save (towns 4): it is told which before it says hello.
      const town = kind === 'village' ? { town: lobby.find(target)?.town ?? (isTown(createOptions.town) ? createOptions.town : 'hearthwick') } : {};
      for (const peer of peers) {
        const { seat, peer: next } = await lobby.reserve(target);
        // Henchmen keep to whoever hired them (Michael, 15 Nov): the hirer arrives under a new session.
        lobby.find(target)?.host.renameAwaitedLeader(peer, next);
        const hp = level === 'floor' ? this.host.healthOf(peer) : undefined;
        if (hp !== undefined) lobby.find(target)?.host.awaitHealth(next, hp);
        this.link.send({ k: 'handoff', reservation: seat, level, ...town }, peer);
      }
      this.link.log(`handed ${peers.length} to ${kind} ${target}`);
      return target;
    } catch (err) {
      this.link.error(`hand-off to ${kind} failed`, err);
      this.host.reopenPortal();
      return null;
    } finally {
      this.handingOff = false;
    }
  }

  /**
   * Send one player, alone, to a village (D10): the room `code` names, or a fresh one. The rest of
   * the party stays. If the lobby refuses, they can press again.
   */
  protected async handOne(peer: string, code: string | null, town: TownId = 'hearthwick'): Promise<void> {
    this.leaving.add(peer);
    const lobby = this.link.lobby;
    // The last player to go home takes the party's henchmen with them (P10).
    const henchmen = this.link.peers().length <= 1 ? this.host.takeHenchmen() : [];
    if (this.goesAway()) {
      const away: AwaySeat = { away: { kind: 'village', options: { town } } };
      this.link.send({ k: 'handoff', reservation: away, level: 'village', town }, peer);
      this.link.log(`sent ${peer} home to a village on the other host`);
      return;
    }
    try {
      const target = code ?? (await lobby.create('village', { henchmen, town }));
      if (code && henchmen.length > 0) lobby.find(code)?.welcomeHenchmen(henchmen);
      const { seat, peer: next } = await lobby.reserve(target);
      lobby.find(target)?.host.renameAwaitedLeader(peer, next);
      this.link.send({ k: 'handoff', reservation: seat, level: 'village', town: lobby.find(target)?.town ?? town }, peer);
      this.link.log(`sent ${peer} home to village ${target}`);
    } catch (err) {
      this.link.error(`sending ${peer} home failed`, err);
      this.leaving.delete(peer);
    }
  }
}
