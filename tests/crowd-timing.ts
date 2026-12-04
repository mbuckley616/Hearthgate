/**
 * Where a crowd's snapshots go late (the backlog's "late deaths and drops in a crowded fight"):
 * the 1 Dec desktop rerun saw the drawn delay pinned at its 150 ms cap with 20 enemies and three
 * henchmen, against the local server as much as the hosted one, with the page at 60 fps. This
 * times both ends with no browser, in the frame-cost room (a generated floor, seed 11, 24 pieces):
 *
 *   the server (HEARTHGATE_TIMING=1, server/src/rooms/timing.ts): a whole tick, the snapshot's
 *   packing (`toWire`) and its broadcast, the wall time between sends, and the ticks a pump ran
 *   back to back;
 *   a bot that only listens: the gap between snapshot arrivals and each snapshot's lateness, its
 *   arrival less its server time against the fastest one seen (what `shared/src/net/clock.ts`
 *   measures). The drawn delay a browser would settle on is about the worst lateness plus a
 *   snapshot interval, floored at `coop.interpDelayMs` and capped at `coop.interpDelayMaxMs`;
 *   the player: the browser's own ClientSession, its frames at 60 a second as the desktop's were,
 *   with its drawn delay (`drawDelayMs`) read every frame, as the desktop rerun read it.
 *
 * First the room empty, then god mode, three henchmen and the crowd raised as frame-cost raises it.
 * The listening bot is a second player in the room, standing at the entrance. It runs on the
 * player's thread, so in the hitch phases its lateness is the hitch's, not the network's.
 *
 *   npm run bench:crowd -- [--enemies 20] [--seconds 11] [--hitch 130]
 *   npm run bench:crowd -- --server wss://hearthgate-8lrq.onrender.com [--enemies 20] [--seconds 20]
 *
 * With --server the bench boots nothing: it plays against that server over the real network, the
 * room empty and then crowded (the hitch phases measure the page, so they are left out), prints each
 * phase's snapshot sizes as the socket delivered them, and puts the tuning the crowd changed (god
 * mode, base damage, the henchmen's swing rate) back on the server before it leaves, since tuning is
 * one per process. The server's own timing is not read there (HEARTHGATE_TIMING is a server env), so
 * a probe asks its /health every 100 ms instead: a request the room's snapshots do not ride on, which
 * a busy event loop answers late and a loaded wire does not. If snapshot gaps grow with the crowd and
 * the probe's wait grows with them, the server's CPU is the slow end; if the gaps grow and the probe
 * stays flat, the wire is.
 */
import { tuning } from "@hearthgate/shared/config/tuning";
import { ClientSession } from "../client/src/game/ClientSession";
import { Bot, TICK_MS, bootServer, command, loadout, sleep, waitForHealth } from "./bots";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const ENEMIES = Number(arg("enemies", "20"));
const SECONDS = Number(arg("seconds", "11"));
/** The hitch phases' one long frame, ms, once every HITCH_EVERY_MS. */
const HITCH_MS = Number(arg("hitch", "130"));
const HITCH_EVERY_MS = 3000;
const PORT = 2611;
/** A hosted server to play against (wss://...), or none: boot a local one. */
const REMOTE = arg("server", "");
const ENDPOINT = REMOTE || `ws://127.0.0.1:${PORT}`;
const HEALTH = REMOTE ? `${REMOTE.replace(/^ws/, "http")}/health` : `http://127.0.0.1:${PORT}/health`;

type Line = { enemies: number; players: number } & Record<"tick" | "pack" | "send" | "gap" | "burst", { n: number; p50: number; p99: number; max: number }>;

const pct = (a: number[], q: number) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length === 0 ? 0 : s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const f = (n: number) => n.toFixed(1);

async function main() {
  process.env.HEARTHGATE_TIMING = "1";
  const server = REMOTE ? null : bootServer(PORT);
  const lines: Line[] = [];
  let buffer = "";
  server?.stdout?.on("data", (d: Buffer) => {
    buffer += d.toString();
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      const at = line.indexOf("] timing ");
      if (at >= 0 && line.includes("[floor")) lines.push(JSON.parse(line.slice(at + 9)));
    }
  });
  const bot = new Bot("Bravo", ENDPOINT);
  let running = true;
  let player: ClientSession | null = null;
  /** What the server held before the crowd's edits: the welcome sent the session its tuning, which the shared object took. */
  let before: { godMode: boolean; baseDamage: number; attackEveryTicks: number } | null = null;
  try {
    await waitForHealth(HEALTH, REMOTE ? 120000 : 30000);
    const me = new ClientSession(null, loadout("Alpha"), ENDPOINT, "floor", { seed: 11, pieces: 24 });
    player = me;
    const t0 = performance.now();
    while (!me.playing) {
      if (performance.now() - t0 > (REMOTE ? 30000 : 10000)) throw new Error("the ClientSession never started");
      await sleep(5);
    }
    // The browser's frames: one advance a frame at about 60 a second, the drawn delay read each frame.
    const delays: number[] = [];
    const targets: number[] = [];
    // The delay slews at 10 ms a second, so a short phase shows where it is heading in its target.
    const sync = (me as unknown as { sync: { delayTarget: number } }).sync;
    // The hitch phases: one frame in a while blocks the thread (a figure built, a shader compiled, a
    // collection), and the next frame runs either after the snapshots that queued meanwhile are
    // taken ("messages first") or before them ("frame first", a browser that renders first when a
    // frame is overdue).
    let hitch: "none" | "messages first" | "frame first" = "none";
    let nextHitch = 0;
    const frames = (async () => {
      let last = performance.now();
      while (running) {
        let now = performance.now();
        me.advance(command(), Math.min(0.1, (now - last) / 1000));
        last = now;
        delays.push(me.drawDelayMs);
        targets.push(sync.delayTarget);
        if (hitch !== "none" && now >= nextHitch) {
          nextHitch = now + HITCH_EVERY_MS;
          while (performance.now() - now < HITCH_MS) {
            // blocked, as a long frame blocks a page
          }
          if (hitch === "frame first") {
            now = performance.now();
            me.advance(command(), Math.min(0.1, (now - last) / 1000));
            last = now;
            delays.push(me.drawDelayMs);
            targets.push(sync.delayTarget);
          }
        }
        await sleep(TICK_MS);
      }
    })();
    await bot.join(me.code, "floor");
    // What the socket delivered, header and all: colyseus.js hands the page only the decoded message.
    const sizes: { at: number; bytes: number }[] = [];
    const ws = (bot.room.connection as unknown as { transport: { ws: WebSocket } }).transport.ws;
    ws.addEventListener("message", (e: MessageEvent) => {
      const d = e.data as ArrayBuffer | Uint8Array | string;
      sizes.push({ at: performance.now(), bytes: typeof d === "string" ? d.length : d.byteLength });
    });

    // The probe: one request at a time, its wait from sending to the whole answer, only against a hosted server.
    const probes: { at: number; ms: number }[] = [];
    if (REMOTE) {
      void (async () => {
        while (running) {
          const at = performance.now();
          try {
            await (await fetch(HEALTH, { cache: "no-store" })).text();
            probes.push({ at, ms: performance.now() - at });
          } catch {
            // a dropped probe is not a sample
          }
          await sleep(100);
        }
      })();
    }

    const phase = async (name: string) => {
      const from = bot.snaps.length;
      const fromAt = performance.now();
      const firstLine = lines.length;
      const firstFrame = delays.length;
      await sleep(SECONDS * 1000);
      const snaps = bot.snaps.slice(from);
      const gaps = snaps.slice(1).map((s, i) => s.at - snaps[i].at);
      // Lateness as the clock sees it: arrival less server time, against the fastest snapshot of the phase.
      const raw = snaps.map((s) => s.at - s.s.time * 1000);
      const fastest = Math.min(...raw);
      const late = raw.map((r) => r - fastest);
      const waits = probes.filter((z) => z.at >= fromAt).map((z) => z.ms);
      const bytes = sizes.filter((z) => z.at >= fromAt).map((z) => z.bytes);
      const long = (ms: number) => gaps.filter((g) => g > ms).length;
      const alive = snaps.length ? snaps[snaps.length - 1].s.enemies.filter((e) => e.ai !== "dead").length : 0;
      const ours = lines.slice(firstLine);
      const worst = (k: "tick" | "pack" | "send" | "gap" | "burst", q: "p50" | "p99" | "max") => Math.max(0, ...ours.map((l) => l[k][q]));
      const interval = (1000 / tuning.sim.tickRate) * tuning.coop.snapshotEveryTicks;
      const implied = Math.min(tuning.coop.interpDelayMaxMs, Math.max(tuning.coop.interpDelayMs, pct(late, 1) + interval));
      console.log(`\n${name}: ${alive} enemies alive at the end, ${snaps.length} snapshots in ${SECONDS} s`);
      console.log(`  server  tick ms p50 ${f(worst("tick", "p50"))}  p99 ${f(worst("tick", "p99"))}  max ${f(worst("tick", "max"))}  (of a ${f(1000 / tuning.sim.tickRate)} ms tick, the snapshot's send included)`);
      console.log(`  server  pack ms p50 ${f(worst("pack", "p50"))}  p99 ${f(worst("pack", "p99"))}  max ${f(worst("pack", "max"))};  broadcast ms p50 ${f(worst("send", "p50"))}  p99 ${f(worst("send", "p99"))}  max ${f(worst("send", "max"))}`);
      console.log(`  server  send gap ms p50 ${f(worst("gap", "p50"))}  p99 ${f(worst("gap", "p99"))}  max ${f(worst("gap", "max"))};  ticks a pump ran back to back, max ${worst("burst", "max")}`);
      console.log(`  bot     arrival gap ms p50 ${f(pct(gaps, 0.5))}  p99 ${f(pct(gaps, 0.99))}  max ${f(pct(gaps, 1))}`);
      console.log(`  bot     gaps over 50 ms: ${long(50)}, over 100 ms: ${long(100)}, over 200 ms: ${long(200)} of ${gaps.length}`);
      console.log(`  wire    message bytes p50 ${pct(bytes, 0.5)}  p99 ${pct(bytes, 0.99)}  max ${pct(bytes, 1)};  ${f(bytes.reduce((a, b) => a + b, 0) / 1024 / SECONDS)} KB/s over ${bytes.length} messages`);
      if (REMOTE) console.log(`  probe   /health wait ms p50 ${f(pct(waits, 0.5))}  p99 ${f(pct(waits, 0.99))}  max ${f(pct(waits, 1))}, over ${waits.length} probes`);
      console.log(`  bot     lateness ms p50 ${f(pct(late, 0.5))}  p99 ${f(pct(late, 0.99))}  max ${f(pct(late, 1))};  drawn delay it implies ${f(implied)} ms`);
      const drawn = delays.slice(firstFrame);
      const aim = targets.slice(firstFrame);
      console.log(`  player  drawn delay ms p50 ${f(pct(drawn, 0.5))}  max ${f(pct(drawn, 1))}, its target max ${f(pct(aim, 1))}, over ${drawn.length} frames`);
      return { alive, gaps, late, implied, drawn, aim, lines: ours };
    };

    const empty = await phase("empty room");

    before = { godMode: tuning.debug.godMode, baseDamage: tuning.combat.baseDamage, attackEveryTicks: tuning.hirelings.attackEveryTicks };
    me.request({ k: "tune", edit: { path: "debug.godMode", value: true } });
    for (let i = 0; i < 3; i++) me.request({ k: "cheat", cheat: "henchman" });
    // As frame-cost.ts: the henchmen barely hurt the crowd, so the phase runs against all of it.
    me.request({ k: "tune", edit: { path: "combat.baseDamage", value: 1 } });
    me.request({ k: "tune", edit: { path: "hirelings.attackEveryTicks", value: 60 } });
    for (let i = 0; i < ENEMIES; i++) me.request({ k: "cheat", cheat: i % 2 ? "spawnArcher" : "spawnBrute" });
    await sleep(2000);
    const crowd = await phase(`crowd (${ENEMIES} raised, three henchmen)`);
    hitch = "messages first";
    const queued = REMOTE ? null : await phase(`crowd, a ${HITCH_MS} ms frame every ${HITCH_EVERY_MS / 1000} s, messages first`);
    hitch = "frame first";
    const overdue = REMOTE ? null : await phase(`crowd, a ${HITCH_MS} ms frame every ${HITCH_EVERY_MS / 1000} s, frame first`);
    hitch = "none";

    let failures = 0;
    const check = (ok: boolean, what: string) => {
      console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
      if (!ok) failures++;
    };
    console.log("");
    check(crowd.alive >= ENEMIES / 2, `the crowd stood (${crowd.alive} alive)`);
    // A hosted server's numbers are findings, not a pass or fail: they are filed on the backlog.
    if (REMOTE) {
      process.exitCode = failures ? 1 : 0;
      running = false;
      await frames;
      return;
    }
    check(empty.lines.length > 0 && crowd.lines.length > 0, "the server reported its timing in every phase");
    // What this file found (Session 290): the server, the wire and the client's netcode keep a crowd's
    // snapshots on time; a long frame pins the delay only when the next frame runs before the
    // snapshots that queued behind it.
    const base = tuning.coop.interpDelayMs;
    check(pct(crowd.aim, 1) <= base + 15, `a crowd alone leaves the drawn delay at its floor (target max ${f(pct(crowd.aim, 1))} ms)`);
    if (!queued || !overdue) throw new Error("the hitch phases did not run");
    check(pct(queued.aim, 1) <= base + 15, `a long frame whose snapshots are taken first leaves it there (${f(pct(queued.aim, 1))} ms)`);
    // Session 292: the clock takes a long frame's length out of the wait it measures, so this order holds too.
    check(pct(overdue.aim, 1) <= base + 15, `a long frame followed by a frame before its snapshots leaves it there too (${f(pct(overdue.aim, 1))} ms)`);
    process.exitCode = failures ? 1 : 0;
    running = false;
    await frames;
  } finally {
    running = false;
    // Tuning is one per process, and a hosted server outlives this run: put back what the crowd changed.
    if (REMOTE && player && before) {
      player.request({ k: "tune", edit: { path: "debug.godMode", value: before.godMode } });
      player.request({ k: "tune", edit: { path: "combat.baseDamage", value: before.baseDamage } });
      player.request({ k: "tune", edit: { path: "hirelings.attackEveryTicks", value: before.attackEveryTicks } });
      await sleep(1500);
      console.log(`tuning put back on the server: god mode ${before.godMode}, base damage ${before.baseDamage}, henchmen swing every ${before.attackEveryTicks} ticks`);
    }
    await bot.leave().catch(() => {});
    server?.kill();
  }
}

main().then(() => process.exit(process.exitCode ?? 0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
