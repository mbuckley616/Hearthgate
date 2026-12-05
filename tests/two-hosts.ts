/**
 * `npm run test:net`: the two hosts agree (Solo first 2). One seeded floor made twice, once by the
 * server's room and once by a solo game's host (client/src/host/LocalHost.ts, in this process over
 * the worker's message channel); one hero joins each and stands still. Every snapshot both sent for
 * the same tick must hash the same: the world at once, the hero (its session name aside) once the
 * spawn grace that began on the tick its hello landed, which wall time decides, is over. With one copy of the rules
 * (shared/src/game/room/) this guards the adapters: the floor built from the plan, the pump, the
 * packing, the hello.
 */
import { hashString } from "@hearthgate/shared/parity/scenario";
import { fromWire, type ToPeerWire } from "@hearthgate/shared/net/pack";
import { PROTOCOL_VERSION, type ToPeer } from "@hearthgate/shared/net/protocol";
import type { SimState } from "@hearthgate/shared/sim/types";
import { ServerLink, type HostLink } from "../client/src/net/ServerLink";
import { WorkerLink } from "../client/src/net/WorkerLink";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";
import { localPort } from "./localHost";

const PORT = 2633;
const OPTIONS = { seed: 777, pieces: 14, floors: 3, floor: 1 };
const SECONDS = 7;
/** Ticks after the later hello before the hero's own timers (the spawn grace, 2 s) agree. */
const SETTLE_TICKS = 150;

/** Snapshots by sim tick, as the page reads them. */
function listen(link: HostLink): { byTick: Map<number, SimState>; id: () => string } {
  const byTick = new Map<number, SimState>();
  let id = "";
  link.onEvent((ev) => {
    if (ev.t === "joined") link.send({ k: "hello", version: PROTOCOL_VERSION, loadout: loadout("Same") });
    if (ev.t !== "msg") return;
    const msg: ToPeer = fromWire(ev.d as ToPeerWire);
    if (msg.k === "welcome") id = msg.id;
    if (msg.k === "snap") byTick.set(Math.round(msg.s.time * 60), msg.s);
  });
  return { byTick, id: () => id };
}

/** A snapshot's hash with the player's session name made the same on both. */
function hashOf(s: SimState, id: string): number {
  return hashString(JSON.stringify(s).split(JSON.stringify(id)).join('"me"'));
}

async function main() {
  let failures = 0;
  const check = (ok: boolean, what: string) => {
    console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
    if (!ok) failures++;
  };
  const server = bootServer(PORT, false);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    const onServer = new ServerLink(`ws://127.0.0.1:${PORT}`);
    const inWorker = new WorkerLink(localPort());
    const a = listen(onServer);
    const b = listen(inWorker);
    await Promise.all([onServer.join(null, "floor", OPTIONS), inWorker.join(null, "floor", OPTIONS)]);
    await sleep(SECONDS * 1000);
    onServer.close();
    inWorker.close();

    const common = [...a.byTick.keys()].filter((t) => b.byTick.has(t)).sort((x, y) => x - y);
    const withHero = common.filter((t) => a.byTick.get(t)!.players.length > 0 && b.byTick.get(t)!.players.length > 0);
    check(withHero.length >= 60, `${withHero.length} ticks both hosts sent with the hero in (of ${a.byTick.size} and ${b.byTick.size})`);
    // The hero comes in on the tick its hello lands, which wall time decides: compare from the later arrival.
    const joinA = [...a.byTick.entries()].find(([, s]) => s.players.length > 0)?.[0] ?? -1;
    const joinB = [...b.byTick.entries()].find(([, s]) => s.players.length > 0)?.[0] ?? -1;
    console.log(`      hero joined at tick ${joinA} on the server, ${joinB} in the worker`);
    // The world apart from the hero, every tick both sent.
    const world = (st: SimState) => hashString(JSON.stringify({ ...st, players: [] }));
    const worldSame = common.filter((t) => world(a.byTick.get(t)!) === world(b.byTick.get(t)!));
    check(worldSame.length === common.length, `the world: ${worldSame.length} of ${common.length} ticks hash the same`);
    // The hero whole once its arrival's spin and spawn grace (2 s) are over: they started a tick or two apart.
    const after = common.filter((t) => t >= Math.max(joinA, joinB) + SETTLE_TICKS);
    const same = after.filter((t) => hashOf(a.byTick.get(t)!, a.id()) === hashOf(b.byTick.get(t)!, b.id()));
    const firstOff = after.find((t) => !same.includes(t));
    if (process.env.DIFF) for (const t of after.filter((t) => !same.includes(t)).slice(0, 3)) {
      const x = JSON.parse(JSON.stringify(a.byTick.get(t)!).split(JSON.stringify(a.id())).join('"me"'));
      const y = JSON.parse(JSON.stringify(b.byTick.get(t)!).split(JSON.stringify(b.id())).join('"me"'));
      const walk = (u: any, v: any, path: string) => {
        if (JSON.stringify(u) === JSON.stringify(v)) return;
        if (u && v && typeof u === "object" && typeof v === "object") for (const k of new Set([...Object.keys(u), ...Object.keys(v)])) walk(u[k], v[k], `${path}.${k}`);
        else console.log(`      tick ${t} ${path}: ${JSON.stringify(u)} vs ${JSON.stringify(v)}`);
      };
      walk(x, y, "");
    }
    check(after.length > 0 && same.length === after.length, `everything, the hero included, from its arrival + 2.5 s: ${same.length} of ${after.length} ticks hash the same${firstOff !== undefined ? ` (first apart at ${firstOff})` : ""}`);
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
