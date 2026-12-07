/**
 * `npm run test:net`: a server stopped under a playing browser (a deploy, 3 Dec playtest) leaves it
 * saying so plainly and, once a server answers again, playing in a fresh village of its own. The
 * browser's own ClientSession, in Node, against a server stopped with SIGTERM as Render stops one
 * and booted again on the same port.
 */
import { ClientSession } from "../client/src/game/ClientSession";
import { WorkerLink } from "../client/src/net/WorkerLink";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";
import { localPort } from "./localHost";

const PORT = 2630;
const URL = `ws://127.0.0.1:${PORT}`;
const LINE = "The server restarted. Taking you home…";

async function until(what: string, ok: () => boolean, timeoutMs: number) {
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
  let server = bootServer(PORT);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    // The arena, so the room went away from under a fight, not the village it lands in.
    const player = new ClientSession(null, loadout("Alpha"), URL, "dungeon");
    await until("the first room", () => player.playing, 10000);
    const first = player.code;
    check(player.kind === "arena", `playing in the arena ${first}`);

    server.kill();
    await new Promise((r) => (server.exitCode !== null || server.signalCode !== null ? r(null) : server.on("exit", r)));
    await until("the restart line", () => player.status() === LINE, 5000);
    check(!player.ended, `the server stopped: "${player.status()}", not an ended game`);
    check(!player.playing, "nothing is played on the dead room");

    // Render's deploy brings the new server up in about a minute; here, a moment later.
    await sleep(1500);
    server = bootServer(PORT);
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    await until("a village of its own", () => player.playing, 15000);
    check(player.kind === "village", `home in a village (${player.code})`);
    check(player.code !== first, "a fresh room, not the one that went away");
    check(player.status() !== LINE, `the line is gone once home: "${player.status()}"`);
    // The line flashes by when the server is already back, so the village says why (4 Dec).
    check(player.takeDroppedHome(), "the game is told once that the run was cut short");
    check(!player.takeDroppedHome(), "and only once");

    // Solo first 4: a page with a worker that joined a friend's room on the server lands in a village in
    // its own browser the moment that server goes away, with no wait for a server to come back.
    const host = new ClientSession(null, loadout("Bravo"), URL, "village");
    await until("the friend's village", () => host.playing, 10000);
    let made = 0;
    const joiner = new ClientSession(host.code, loadout("Charlie"), URL);
    joiner.makeHome = () => {
      made++;
      return new WorkerLink(localPort());
    };
    await until("the join", () => joiner.playing, 10000);
    check(!joiner.local && joiner.code === host.code, `joined ${host.code} on the server`);
    check(made === 0, "no browser host is made while the server is up");
    server.kill();
    await new Promise((r) => (server.exitCode !== null || server.signalCode !== null ? r(null) : server.on("exit", r)));
    await until("a village in the browser", () => joiner.playing && joiner.local, 5000);
    check(joiner.kind === "village" && joiner.local, `home in the browser's own village (${joiner.code}) with the server still down`);
    check(made === 1, "one browser host made");
    check(joiner.takeDroppedHome(), "the village is told the party was cut short");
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
