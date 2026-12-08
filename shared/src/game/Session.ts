import { longestLungeM, tuning } from '../config/tuning';
import type { Loadout } from '../sim/coop';
import type { PlayerCommand, PlayerState, SimEvent, SimState } from '../sim/types';

/** Two states and how far between them to draw. */
export interface Blend<T> {
  prev: T;
  curr: T;
  alpha: number;
}

/**
 * Where the fight runs. The host (and solo, a party of one) runs the real
 * sim; a joiner predicts its own hero and draws the host's snapshots. The
 * game loop, views and UI only ever talk to this.
 */
export interface Session {
  readonly role: 'host' | 'client';
  /** The local player's id ('' until a joiner is welcomed). */
  readonly localId: string;
  /** Run fixed ticks for dt seconds. cmd carries this frame's presses; they're used on the first tick only. */
  advance(cmd: PlayerCommand, dt: number): { ticks: number; events: SimEvent[] };
  /** The world to draw (a joiner's is a little in the past). */
  view(): Blend<SimState>;
  /** The local hero to draw (a joiner's is predicted, so it's never behind). */
  hero(): Blend<PlayerState> | null;
  /** Bring this player's saved levels, talents and gear into the fight. */
  setLoadout(loadout: Loadout, refill: boolean): void;
  /** Short status for the party panel. */
  status(): string;
}

const PRESSES = { dodge: false, attack: false, jump: false, swapTo: null, ability1: false, ability2: false } as const;

/** The command with its one-shot presses cleared (held buttons stay). */
export function withoutPresses(cmd: PlayerCommand): PlayerCommand {
  const out = { ...cmd, ...PRESSES };
  delete out.ability3;
  delete out.drink;
  delete out.drinkBlue;
  return out;
}

/** Fold two ticks' commands into one: the later held state, and any press from either. */
export function mergePresses(a: PlayerCommand, b: PlayerCommand): PlayerCommand {
  return {
    ...b,
    dodge: a.dodge || b.dodge,
    attack: a.attack || b.attack,
    jump: a.jump || b.jump,
    ability1: a.ability1 || b.ability1,
    ability2: a.ability2 || b.ability2,
    ...(a.ability3 || b.ability3 ? { ability3: true } : {}),
    ...(a.drink || b.drink ? { drink: true } : {}),
    ...(a.drinkBlue || b.drinkBlue ? { drinkBlue: true } : {}),
    swapTo: b.swapTo ?? a.swapTo,
  };
}

/** Events a joiner shows from its own prediction instead of waiting for the host (brief: "effects also play locally"). */
const PREDICTED_KINDS = new Set<SimEvent['kind']>(['swing', 'fire', 'ability', 'frostRing', 'blink', 'whirlTick', 'land', 'airJump']);

export function isPredictedFor(ev: SimEvent, id: string): boolean {
  if (ev.kind === 'hit') return ev.attackerId === id && ev.local;
  return PREDICTED_KINDS.has(ev.kind) && 'playerId' in ev && ev.playerId === id;
}

/** A correction further than this (m) is a jump, not a prediction to ease out. */
export const SNAP_M = 2.5;
/** How long a run prediction could not have known to stop is eased over at most (s), as the downing blow was (Session 50). */
const PLACED_EASE_S = 0.5;

/**
 * Did the server put this player's hero somewhere prediction could not foresee? A collapsing tile's
 * fall (G5) puts whoever is on it back at its edge, server-side only, while the browser has kept
 * predicting its walk onto the tile for a round trip; that whole walk comes back as one correction.
 */
export function placedBy(events: readonly SimEvent[], id: string): boolean {
  return events.some((ev) => ev.kind === 'tileFell' && ev.put.includes(id));
}

/**
 * Did prediction play a different swing from the server's? A held attack decided a tick apart
 * (C1: the string HH on one side, HL on the other) runs a different step, and the bow's fifth
 * backflips 2.5 m, the snap limit (critic, 9 Nov). The attack's own fields witness it, as the
 * dodge cooldown witnessed a refused dodge (Session 37): the same seq of commands made a different
 * swing, so the error is a lunge run or not run, not a teleport.
 */
export function swingMispredicted(predicted: PlayerState, server: PlayerState): boolean {
  // The fields outlive the swing (the string stands until the chain ends), so a snapshot that lands
  // after both sides have finished still tells.
  return (
    (predicted.mode !== server.mode && (predicted.mode === 'attack' || server.mode === 'attack')) ||
    predicted.attackSeq !== server.attackSeq ||
    predicted.attackHit !== server.attackHit ||
    predicted.attackStep !== server.attackStep ||
    predicted.attackString !== server.attackString ||
    predicted.attackMove !== server.attackMove
  );
}

/** The furthest a mispredicted swing's correction eases rather than snaps: the snap limit, the longest lunge and its pull to a target. */
export function swingEaseM(): number {
  return SNAP_M + longestLungeM() + tuning.targeting.lungeMagnetM;
}

/**
 * Was this player's hero thrown by a heavy hit this snapshot? A slam's knockback (the Warden's 2.8 m,
 * 21 to 25 m/s) is the server's alone: prediction kept walking the other way for a round trip, so the
 * whole throw comes back as one correction, 3 to 4.6 m at 0 ms (critic, 17 Nov), past the snap limit.
 */
export function thrownBy(events: readonly SimEvent[], id: string): boolean {
  return events.some((ev) => ev.kind === 'heroHurt' && ev.playerId === id && ev.heavy);
}

/** The longest throw any enemy deals (m): every tuning group's `knockbackDealt`, so a panel edit moves it too. */
export function longestKnockbackM(): number {
  let most = 0;
  for (const group of Object.values(tuning) as unknown[]) {
    const kb = group && typeof group === 'object' ? (group as { knockbackDealt?: unknown }).knockbackDealt : undefined;
    if (typeof kb === 'number' && kb > most) most = kb;
  }
  return most;
}

/** The furthest a throw's correction eases rather than snaps: the snap limit, the longest throw and half a second of sprinting. */
export function thrownEaseM(): number {
  return SNAP_M + longestKnockbackM() + tuning.movement.sprintSpeed * PLACED_EASE_S;
}

/** The furthest a placement's correction eases rather than snaps: the snap limit and half a second of sprinting. */
export function placedEaseM(): number {
  return SNAP_M + tuning.movement.sprintSpeed * PLACED_EASE_S;
}
