/**
 * `npm run test:net`: a page that stalls for seconds stays in its room. The critic's friend who could not
 * join `?jump=mossford` (10 Dec): the welcome names Mossford, the page builds its square, and on a slow
 * machine that frame ran for seconds. A browser that is not running its page stops reading its socket,
 * so the server's pings went unanswered, and Colyseus's heartbeat (two missed pings 3 s apart) cut the
 * player off: `left` on the server, 1006 on the page, a worker village of their own. Here this process
 * (the server is another) blocks for 10 s, reading nothing and answering no ping, as that page did, and
 * the player is still in the room after.
 */
import { ClientSession } from "../client/src/game/ClientSession";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";

const PORT = 2637;
const URL = `ws://127.0.0.1:${PORT}`;
const STALL_MS = 10_000;

async function until(what: string, ok: () => boolean, timeoutMs = 10000) {
  const t0 = performance.now();
  while (!ok()) {
    if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

async function main() {
  let failures = 0;
  const check = (ok: boolean, what: string) => {
    console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
    if (!ok) failures++;
  };
  const server = bootServer(PORT);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    const s = new ClientSession(null, loadout("Alpha"), URL, "village");
    await until("the village", () => s.playing);
    const code = s.code;
    const snaps = s.stats.snapshots;
    // A frame that never ends: nothing read, no pong sent.
    const until0 = performance.now() + STALL_MS;
    while (performance.now() < until0) {
      /* the stalled page */
    }
    await sleep(1500);
    check(s.playing && s.code === code, `after a ${STALL_MS / 1000} s stall still playing in ${code} (${s.playing ? "playing" : "not playing"} in ${s.code})`);
    check(s.stats.snapshots > snaps, `and snapshots arrive again (${s.stats.snapshots - snaps} since the stall began)`);
    s.close();
  } catch (err) {
    console.log(`FAIL  ${err instanceof Error ? err.message : String(err)}`);
    failures++;
  } finally {
    server.kill();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
}

void main();
