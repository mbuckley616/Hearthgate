/**
 * `npm run test:net`: every jump point (docs/jump-ins.md, rule 6) opens on a real server from its id
 * alone. The browser's own ClientSession, in Node, asks for each jump with a starter's loadout and a
 * made-up seed; the room it lands in is the table's floor, the hero stands at the jump's start with
 * the table's level and gear, and its company is at its side.
 */
import { ClientSession } from "../client/src/game/ClientSession";
import { JUMPS, jumpLoadout } from "@hearthgate/shared/game/jumps";
import { kitOf } from "@hearthgate/shared/sim/classes";
import { xpForLevel } from "@hearthgate/shared/sim/gear";
import { idleCommand } from "@hearthgate/shared/sim/types";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";

const PORT = 2640;
const URL = `ws://127.0.0.1:${PORT}`;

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
  const server = bootServer(PORT);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    for (const j of JUMPS) {
      const t0 = performance.now();
      // What a browser sends is the id; anything else in the options is ignored.
      const player = new ClientSession(null, loadout("Jumper"), URL, j.village ? "village" : "floor", { jump: j.id, seed: 12345, floor: 1 });
      try {
        await until(`${j.id} to play`, () => player.playing && !!player.hero(), 10000);
        // A few frames of standing still, so the snapshot has the company in it.
        for (let i = 0; i < 20; i++) {
          player.advance(idleCommand(), 1 / 60);
          await sleep(16);
        }
        const ms = Math.round(performance.now() - t0);
        const spec = player.world.level.dungeon?.def.spec;
        if (j.village) check(player.kind === "village", `${j.id}: a village in ${ms} ms`);
        else check(player.kind === "floor" && spec?.floor === j.floor && spec?.story === j.run.story, `${j.id}: floor ${spec?.floor} of ${spec?.floors}${spec?.story ? ` (${spec.story})` : ""} in ${ms} ms`);
        const me = player.hero()!.curr;
        const spawn = player.world.level.spawn;
        check(Math.hypot(me.x - spawn.x, me.z - spawn.z) < 2.5, `${j.id}: the hero at the jump's start (${me.x.toFixed(1)}, ${me.z.toFixed(1)})`);
        const want = jumpLoadout(j, "Jumper");
        check(me.xp[j.hero.style] === xpForLevel(j.hero.level) && JSON.stringify(me.look ?? []) === JSON.stringify(want.look), `${j.id}: the table's hero (${j.hero.style} ${j.hero.level}, ${(me.look ?? []).join(" ")})`);
        const hench = player.view().curr.players.filter((p) => p.henchman && !p.summon).map((p) => kitOf(p));
        const company = [...j.henchmen.map((h) => h.style), ...(j.village?.hired ?? [])].sort();
        check(JSON.stringify([...hench].sort()) === JSON.stringify(company), `${j.id}: the company (${hench.join(", ") || "none"})`);
      } finally {
        player.close();
      }
    }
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
