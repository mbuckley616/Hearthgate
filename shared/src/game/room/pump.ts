/*
 * A room's tick pump (Solo first 2): how many ticks wall time owes and how long to sleep before the
 * next, shared by the server's rooms and a solo game's host in the browser's worker so both keep
 * time the same way. Locked to wall time rather than run from setInterval (whose 16.7 ms fires every
 * 17-and-a-bit, running the fight slow), catching up through stalls of up to half a second. The
 * caller owns the clock: `now` is its wall time in ms, `scale` the fight's speed (1, the debug slow
 * motion's scale, or 0 while a solo game is paused).
 */

/**
 * Ticks the loop may run back to back to catch up with wall time, half a second of them. Past this
 * the process stalled (a long GC pause, a sleeping laptop) and the lost time is dropped, not
 * replayed.
 */
export const MAX_CATCHUP_TICKS = 30;

export interface Pump {
  /** Fight time owed by wall time and not yet stepped (s). */
  owed: number;
  /** Wall time of the last pump (ms). */
  last: number;
}

export function createPump(now: number): Pump {
  return { owed: 0, last: now };
}

/** Take the wall time since the last pump at `scale`; returns the ticks now owed, taking them from `owed`. */
export function owedTicks(p: Pump, now: number, scale: number, step: number): number {
  p.owed += ((now - p.last) / 1000) * scale;
  p.last = now;
  if (p.owed > MAX_CATCHUP_TICKS * step) p.owed = step;
  let n = 0;
  while (p.owed >= step) {
    p.owed -= step;
    n++;
  }
  return n;
}

/** Wall ms until the next tick is due at `scale` (never under 1). */
export function pumpWaitMs(p: Pump, scale: number, step: number): number {
  return Math.max(1, ((step - p.owed) / Math.max(0.01, scale)) * 1000);
}
