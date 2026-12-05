/**
 * `npm run check`: a solo game's host in the browser (Solo first 2). The browser's own ClientSession,
 * in Node, over WorkerLink to a LocalHost in this process (tests/localHost.ts, the worker's message
 * channel with no Worker): Play makes a village and the fight runs; Esc's pause stops the host's world
 * and the page's clock and resuming is no correction; a portal's hand-off takes the seat in the next
 * room and home again; a room that closes under the page lands it in a fresh village at once; a code
 * is the server's alone.
 */
import { ClientSession } from "../client/src/game/ClientSession";
import { WorkerLink } from "../client/src/net/WorkerLink";
import { idleCommand } from "@hearthgate/shared/sim/types";
import { loadout, sleep } from "./bots";
import { localPort } from "./localHost";

let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) failures++;
};

async function until(what: string, ok: () => boolean, timeoutMs: number, step?: () => void) {
  const t0 = performance.now();
  while (!ok()) {
    if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    step?.();
    await sleep(16);
  }
}

/** The page's frames: one advance a 16 ms frame, idle. */
function frames(s: ClientSession, ms: number): Promise<void> {
  return new Promise((done) => {
    const t0 = performance.now();
    let last = t0;
    const tick = () => {
      const now = performance.now();
      s.advance({ ...idleCommand(), aimX: 0, aimZ: -1 }, (now - last) / 1000);
      last = now;
      if (now - t0 >= ms) done();
      else setTimeout(tick, 16);
    };
    tick();
  });
}

const simTime = (s: ClientSession) => s.view().curr.time;

async function main() {
  const port = localPort();
  const s = new ClientSession(null, loadout("Solo"), new WorkerLink(port), "village");
  try {
    await until("the village", () => s.playing, 3000, () => s.advance(idleCommand(), 0.016));
    check(s.kind === "village" && /^[A-Z2-9]{4}$/.test(s.code), `a village of our own in the worker (${s.code})`);
    check(s.local, "the session knows its host is local");
    await frames(s, 1000);
    const snaps1 = s.stats.snapshots;
    check(snaps1 >= 20 && snaps1 <= 40, `about 30 snapshots a second (${snaps1})`);
    check(s.view().curr.players.length === 1, "one hero in the village");

    // Esc: the world stops, here and in the host.
    s.setPaused(true);
    await sleep(100);
    const t0 = simTime(s);
    const n0 = s.stats.snapshots;
    await frames(s, 600);
    check(s.stats.snapshots - n0 <= 1, `paused: no snapshots for 600 ms (${s.stats.snapshots - n0})`);
    check(Math.abs(simTime(s) - t0) < 1e-9, "paused: the drawn time holds");
    s.setPaused(false);
    await frames(s, 600);
    check(s.stats.snapshots - n0 >= 10, `resumed: snapshots again (${s.stats.snapshots - n0})`);
    check(simTime(s) > t0, "resumed: the world runs");
    check(s.stats.snaps === 0, `no snaps across the pause (${s.stats.snaps})`);

    // A portal's hand-off: the rules reserve a seat in a fresh village; the page takes it.
    const first = s.code;
    const room = (port.host as unknown as { at: { room: { rules: { handOff: Function } } } }).at.room.rules;
    await room.handOff("village", "village", null, {});
    await until("the hand-off", () => s.playing && s.code !== first, 3000, () => s.advance(idleCommand(), 0.016));
    check(s.kind === "village", `handed on to a fresh village ${s.code}`);
    // The old room's snapshots still in the channel are dropped: the next room's clock starts near 0.
    await frames(s, 300);
    check(simTime(s) < 1, `the drawn world is the new room's (${simTime(s).toFixed(2)} s in)`);
    await sleep(50);
    check(!port.host.codes.includes(first), "the room left empty is closed");
    check(port.host.codes.length === 1, `one room open (${port.host.codes.join(",")})`);

    // The room closes under the page (as a server's deploy does): home at once, no retrying.
    const second = s.code;
    (port.host as unknown as { dispose(r: unknown): void }).dispose((port.host as unknown as { at: { room: unknown } }).at.room);
    const t = performance.now();
    await until("home", () => s.playing && s.code !== second, 3000, () => s.advance(idleCommand(), 0.016));
    check(performance.now() - t < 1000, `home in a fresh village in ${Math.round(performance.now() - t)} ms`);
    check(s.takeDroppedHome(), "and told the run was cut short");

    // A code is the server's: the worker has no friends' rooms.
    const other = new ClientSession("ABCD", loadout("Other"), new WorkerLink(localPort()), "village");
    await sleep(50);
    check(other.ended && /code/.test(other.status()), `a code through the worker is refused: "${other.status()}"`);
  } catch (err) {
    console.log(`FAIL  ${err instanceof Error ? err.message : String(err)}`);
    failures++;
  } finally {
    s.close();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
}

void main();
