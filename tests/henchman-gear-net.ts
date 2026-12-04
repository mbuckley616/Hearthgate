/**
 * `npm run test:net`: gear for henchmen (Michael, 4 Dec: "allow you to place your items on your
 * henchmen"). The browser's own ClientSession hires Garrick at the Tavern, puts a steel sword on him
 * (`henchGear`), and the server dresses him: every player is sent his look and the mods the sword
 * makes, so he hits harder. A reload (a fresh session and a fresh village room, the save in its hello)
 * finds him at the hero's side still wearing it. A bow sent for him is refused (strict classes).
 */
import { emptyVillage, type VillageSave } from "../shared/src/game/villageSave";
import type { GearItem } from "../shared/src/sim/catalogue";
import { styleDamageBonus } from "../shared/src/sim/combat";
import type { PlayerState } from "../shared/src/sim/types";
import { ClientSession } from "../client/src/game/ClientSession";
import { bootServer, loadout, sleep, waitForHealth } from "./bots";

const PORT = 2632;
const URL = `ws://127.0.0.1:${PORT}`;

async function until(what: string, ok: () => boolean, timeoutMs = 10000) {
  const t0 = performance.now();
  while (!ok()) {
    if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

const garrick = (s: ClientSession): PlayerState | undefined => s.view().curr?.players.find((p) => p.henchman && !p.summon && p.style === "sword");
const sword: GearItem = { uid: "net-sword", id: "steel-sword", rarity: "rare", perk: null, bonus: { kind: "damage", value: 0.08 } };
const bow: GearItem = { uid: "net-bow", id: "elm-shortbow", rarity: "common", perk: null, bonus: null };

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
    const save: VillageSave = { ...emptyVillage("hench-gear"), tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 2 } };
    const first = await play(save);
    first.request({ k: "hire", kit: "sword", coin: 1000 });
    await until("Garrick", () => !!garrick(first));
    const bare = styleDamageBonus(garrick(first)!, "sword");
    check(garrick(first)!.look === undefined, `hired Garrick in the Tavern's plain kit (damage bonus ${bare.toFixed(2)})`);

    // A bow for a swordsman is dropped whole by the server's check, so nothing changes.
    first.request({ k: "henchGear", kit: "sword", worn: { weapon: bow } });
    first.request({ k: "henchGear", kit: "sword", worn: { weapon: sword } });
    await until("Garrick in the steel sword", () => garrick(first)?.look?.includes("steel-sword") ?? false, 5000).catch(() => {});
    const dressed = garrick(first)!;
    check(JSON.stringify(dressed.look) === JSON.stringify(["steel-sword"]), `he wears it, as everyone draws him (${JSON.stringify(dressed.look)})`);
    const harder = styleDamageBonus(dressed, "sword");
    check(harder > bare, `and hits harder: damage bonus ${bare.toFixed(2)} -> ${harder.toFixed(2)}`);
    const kept: VillageSave = { ...save, hired: [...(first.village!.view.hired ?? [])], gear: { sword: { weapon: sword } } };
    first.close();
    await sleep(300);

    const reload = await play(kept);
    await until("Garrick back", () => !!garrick(reload), 5000).catch(() => {});
    const back = garrick(reload);
    check(!!back && JSON.stringify(back.look) === JSON.stringify(["steel-sword"]), `after a reload he is at your side, still in it (${JSON.stringify(back?.look)})`);
    check(!!back && styleDamageBonus(back, "sword") === harder, `and still hits as hard (${back ? styleDamageBonus(back, "sword").toFixed(2) : "-"})`);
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
