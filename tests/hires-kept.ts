/**
 * `npm run test:net`: hires stay hired (3 Dec playtest, "I am constantly having to re-hire
 * companions"). The browser's own ClientSession hires a bow at the Tavern, the village's answer
 * keeps it in the save, and a reload (a fresh session and a fresh village room) finds the bow at
 * the hero's side with no `hired` answer, so no coin. Dismissing it takes it out of the save.
 */
import { emptyVillage, type VillageSave } from "../shared/src/game/villageSave";
import { ClientSession } from "../client/src/game/ClientSession";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";

const PORT = 2631;
const URL = `ws://127.0.0.1:${PORT}`;

async function until(what: string, ok: () => boolean, timeoutMs = 10000) {
  const t0 = performance.now();
  while (!ok()) {
    if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

const hench = (s: ClientSession) => s.view().curr?.players.filter((p) => p.henchman && !p.summon).map((p) => p.style) ?? [];

async function play(save: VillageSave) {
  const s = new ClientSession(null, loadout("Alpha"), URL, "village");
  s.setVillageSave(save);
  await until("the village", () => s.playing && !!s.village);
  return s;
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
    const save: VillageSave = { ...emptyVillage("hires-kept"), tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } };
    const first = await play(save);
    first.request({ k: "hire", kit: "bow", coin: 1000 });
    await until("the hire", () => first.hires.length === 1 && hench(first).includes("bow"));
    await until("the save to keep it", () => !!first.village?.view.hired?.includes("bow"));
    check(true, `hired a bow, paid ${first.hires[0].coin}, and the village keeps ${JSON.stringify(first.village!.view.hired)}`);
    const kept: VillageSave = { ...save, hired: [...first.village!.view.hired!] };
    first.close();
    await sleep(300);

    const reload = await play(kept);
    await until("the bow back", () => hench(reload).includes("bow"), 5000).catch(() => {});
    check(hench(reload).includes("bow"), `after a reload the bow is at your side (${JSON.stringify(hench(reload))})`);
    await sleep(300);
    check(reload.hires.length === 0, "and no coin was asked for it");

    reload.request({ k: "dismiss", kit: "bow" });
    await until("the dismissal", () => !hench(reload).includes("bow") && !reload.village?.view.hired?.includes("bow"), 5000).catch(() => {});
    check(!hench(reload).includes("bow") && !reload.village?.view.hired?.includes("bow"), "dismissed at the Tavern, gone from the party and the save");
    reload.close();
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
