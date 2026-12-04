/**
 * The room's own timing, for the crowd item (late deaths and drops in a crowd): how long a tick
 * takes, how long a snapshot takes to pack (`toWire`) and to hand to Colyseus (`broadcast`,
 * which encodes it), and the wall time between two snapshot sends. Off unless the server runs
 * with HEARTHGATE_TIMING=1, when each room prints one `timing {json}` line every few seconds;
 * `tests/crowd-timing.ts` reads them.
 */
export const TIMING = process.env.HEARTHGATE_TIMING === "1";
/** How often a room prints its timing line, ms. */
const REPORT_MS = 5000;

type Series = number[];
const summary = (a: Series) => {
  if (a.length === 0) return { n: 0, p50: 0, p99: 0, max: 0 };
  const s = [...a].sort((x, y) => x - y);
  const at = (q: number) => Number(s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(2));
  return { n: s.length, p50: at(0.5), p99: at(0.99), max: Number(s[s.length - 1].toFixed(2)) };
};

export class RoomTiming {
  /** A whole `HostSession.tick`, the snapshot's send included, ms. */
  tick: Series = [];
  /** `toWire` alone, ms. */
  pack: Series = [];
  /** `broadcast` alone (Colyseus encodes and writes to each socket), ms. */
  send: Series = [];
  /** Wall time between one snapshot's send and the next, ms. */
  gap: Series = [];
  /** Ticks a pump ran back to back (more than one: the loop was catching up). */
  burst: Series = [];
  private lastSend = 0;
  private lastReport = performance.now();

  sent(at: number): void {
    if (this.lastSend > 0) this.gap.push(at - this.lastSend);
    this.lastSend = at;
  }

  /** Print and clear, if a report is due. `extra` goes in the line as it is. */
  report(log: (text: string) => void, extra: Record<string, unknown>): void {
    const now = performance.now();
    if (now - this.lastReport < REPORT_MS) return;
    this.lastReport = now;
    const line = { ...extra, tick: summary(this.tick), pack: summary(this.pack), send: summary(this.send), gap: summary(this.gap), burst: summary(this.burst) };
    log(`timing ${JSON.stringify(line)}`);
    this.tick = [];
    this.pack = [];
    this.send = [];
    this.gap = [];
    this.burst = [];
  }
}
