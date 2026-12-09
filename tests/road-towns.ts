/**
 * `npm run test:net`: roads as runs and towns as rooms (towns 4, docs/towns.md build cut 4), on a real
 * server. The browser's own ClientSession, in Node, with what Game does for the world save (banks kept,
 * the village's answers folded into the town being played, `walked` and a hand-off's town taken at once):
 *
 *   1. in Hearthwick with the shrine at II, a bow hired; the gate's road walked: the first stretch is
 *      a road from the town gate, the bow along;
 *   2. the first stretch walked to its camp, the deeper ring to the second, which ends at a gatehouse;
 *   3. the gatehouse's band down, its ring seats the party in a Mossford village room: the world has
 *      the road and the town (its shrine at I, the rest plots), the bow is there, and the purse is the
 *      lumber the road banked;
 *   4. a friend joins Mossford by its code; the road map's travel takes the whole party to Hearthwick
 *      at once and back again, the bow and the purse kept each way, the friend's world never opened.
 *
 * Then the same walk solo in the browser's own host (a worker's LocalHost, Solo first 2): the road, the
 * gatehouse into Mossford and travel home and back never leave the worker.
 */
import { floorLevel, insidePiece, walkRoute } from "@hearthgate/shared/level/floor";
import { bankHenchmen, emptyVillage, type VillageSave } from "@hearthgate/shared/game/villageSave";
import { emptyWorld, openRoad, villageOf, withVillage, type WorldSave } from "@hearthgate/shared/game/worldSave";
import type { TownId } from "@hearthgate/shared/game/towns";
import type { SimEvent } from "@hearthgate/shared/sim/types";
import { ClientSession } from "../client/src/game/ClientSession";
import { WorkerLink } from "../client/src/net/WorkerLink";
import { ServerLink } from "../client/src/net/ServerLink";
import { bootServer, command, loadout, sleep, waitForHealth } from "./bots";
import { localPort } from "./localHost";

const PORT = 2651;
const URL = `ws://127.0.0.1:${PORT}`;

let failures = 0;
const checkAt = (ok: boolean, what: string, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

/** What Game and Profile do with the session for the world save: one town played at a time, one purse. */
class Page {
  world: WorldSave;
  save: VillageSave;
  private shownVillage = -1;
  readonly banks: { lumber: number; stone: number }[] = [];
  constructor(readonly s: ClientSession, world: WorldSave) {
    this.world = world;
    this.save = villageOf(world);
    s.setVillageSave(this.save);
    s.towns = {
      walked: (road, id) => {
        if (id !== this.world.id) return;
        this.world = openRoad(withVillage(this.world, this.save), road);
        this.save = { ...this.save, roads: [...this.world.roads] };
      },
      enter: (town: TownId) => {
        if (!this.world.towns[town]) return null;
        this.settle(this.s.takeDeparted(), [], "");
        this.world = withVillage(this.world, this.save);
        this.save = villageOf(this.world, town);
        return this.save;
      },
    };
  }
  /** The banks among what the old room owed and this frame brought, into the town being played (Game's `progress`). */
  private settle(departed: { id: string; events: SimEvent[] } | null, events: SimEvent[], me: string) {
    const mine = (id: string) => (ev: { kind: string; playerId?: string }) => ev.kind === "banked" && ev.playerId === id;
    for (const ev of [...(departed?.events ?? []).filter(mine(departed?.id ?? "")), ...events.filter(mine(me))]) {
      if (ev.kind !== "banked") continue;
      this.save.lumber += ev.lumber;
      this.save.stone += ev.stone;
      if (ev.hench) bankHenchmen(this.save, ev.hench);
      this.banks.push({ lumber: ev.lumber, stone: ev.stone });
    }
  }
  frame(cmd = command()) {
    const departed = this.s.takeDeparted();
    const before = this.s.localId;
    const { events } = this.s.advance(cmd, 1 / 60);
    this.settle(departed, events, before);
    if (this.s.villageVersion !== this.shownVillage) {
      this.shownVillage = this.s.villageVersion;
      const v = this.s.village;
      if (v?.yours && (v.view.town ?? "hearthwick") === (this.save.town ?? "hearthwick")) {
        this.save = { ...this.save, lumber: v.view.lumber, stone: v.view.stone, tiers: { ...v.view.tiers }, ...(v.view.hench ? { hench: { ...v.view.hench } } : {}), hired: [...(v.view.hired ?? [])] };
        this.s.setVillageSave(this.save);
      }
    }
  }
  async until(what: string, ok: () => boolean, timeoutMs = 10000, also: () => void = () => {}) {
    const t0 = performance.now();
    while (!ok()) {
      if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what} (${this.s.status()})`);
      this.frame();
      also();
      await sleep(16);
    }
  }
  me() {
    return this.s.hero()?.curr ?? null;
  }
  hench() {
    return this.s.view().curr?.players.filter((p) => p.henchman && !p.summon).map((p) => p.style) ?? [];
  }
  /** Walk to a mark, sidestepping whatever stops us; a hand-off on the way ends the walk. */
  async walkTo(x: number, z: number, tol = 0.8, timeoutMs = 30000) {
    const t0 = performance.now();
    const room = this.s.levelVersion;
    let still = { x: NaN, z: NaN, since: t0 };
    let sideUntil = 0;
    let side = 1;
    for (;;) {
      if (this.s.levelVersion !== room || !this.s.playing) return;
      const p = this.me();
      if (p && Math.hypot(p.x - x, p.z - z) <= tol) return;
      if (performance.now() - t0 > timeoutMs) throw new Error(`never reached (${x}, ${z}): at ${p ? `(${p.x.toFixed(1)}, ${p.z.toFixed(1)})` : "nowhere"}`);
      let dx = p ? x - p.x : 0;
      let dz = p ? z - p.z : -1;
      let d = Math.hypot(dx, dz) || 1;
      const now = performance.now();
      if (p && Math.hypot(p.x - still.x, p.z - still.z) > 0.1) still = { x: p.x, z: p.z, since: now };
      else if (p && now - still.since > 600 && now > sideUntil) {
        sideUntil = now + 400;
        side = -side;
        still.since = now;
      }
      if (now < sideUntil) {
        [dx, dz] = [dx / d - (side * dz) / d, dz / d + (side * dx) / d];
        d = Math.hypot(dx, dz) || 1;
      }
      const k = Math.min(1, Math.max(0.25, d / 4));
      this.frame(command({ moveX: (dx / d) * k, moveZ: (dz / d) * k, aimX: dx / d, aimZ: dz / d }));
      await sleep(16);
    }
  }
  /** Walk the stretch from its gate to its far end, every ambush cleared by the dev build's cheat. */
  async walkStretch() {
    const layout = floorLevel(this.s.world.level.dungeon!.def.spec).dungeon!;
    for (const pt of walkRoute(layout, layout.def.entrance, layout.def.exit)) {
      await this.walkTo(pt.x, pt.z, 1.2);
      await this.clearFights();
    }
    return layout;
  }
  async clearFights() {
    for (let k = 0; k < 40 && (this.s.view().curr?.run.phase === "intro" || this.s.view().curr?.run.phase === "wave"); k++) {
      this.s.request({ k: "cheat", cheat: "killAll" });
      for (let j = 0; j < 15; j++) {
        this.frame();
        await sleep(16);
      }
    }
  }
  /** Stand in the open ring that leads `to` until a room on its far side is playing. */
  async takeRing(to: string, timeoutMs = 15000) {
    await this.until(`a ${to} ring`, () => this.s.portals.some((r) => r.to === to), timeoutMs);
    const ring = this.s.portals.find((r) => r.to === to)!;
    const room = this.s.levelVersion;
    await this.walkTo(ring.x, ring.z, 1.2);
    await this.until(`the ${to} ring to hand us on`, () => this.s.levelVersion !== room && this.s.playing, 15000);
    for (let i = 0; i < 5; i++) {
      this.frame();
      await sleep(16);
    }
  }
}

/** Tuning for a walk that tests the hand-offs, not the fight. */
function quick(s: ClientSession) {
  for (const [path, value] of [
    ["dungeon.pieces", 12],
    ["dungeon.clearsBeforeExit", 0],
    ["dungeon.clearsBeforeExitDeep", 0],
    ["debug.godMode", true],
  ] as const) s.request({ k: "tune", edit: { path, value } });
}

/** The walk on one host: the server (with a friend for the travel), or a solo game's worker. */
async function walk(where: "server" | "worker") {
  let friend: ClientSession | null = null;
  const at = (what: string) => `${where}: ${what}`;
  const check = (ok: boolean, what: string, detail = "") => checkAt(ok, at(what), detail);
  const id = `road-towns-${where}`;
  const start = withVillage(emptyWorld(id), { ...emptyVillage(id), tiers: { shrine: 2, store: 1, storehouse: 1, tavern: 2 }, lumber: 100, stone: 80 });
  const s = new ClientSession(null, loadout("Host"), where === "server" ? URL : new WorkerLink(localPort({ cheats: true })), "village");
  const page = new Page(s, start);
  try {

    // 1. Hearthwick, a bow hired, the road walked from the gate.
    await page.until("Hearthwick", () => s.playing && !!s.village);
    check(s.village?.yours === true && !s.village.view.town && s.local === (where === "worker"), `in Hearthwick, ${s.code}`);
    s.request({ k: "hire", kit: "bow", coin: 1000 });
    await page.until("the hire", () => page.hench().includes("bow") && !!page.save.hired?.includes("bow"));
    quick(s);
    s.request({ k: "road", road: "hearthwick-mossford" });
    await page.until("the road's first stretch", () => s.kind === "floor" && s.playing, 15000);
    const spec1 = s.world.level.dungeon!.def.spec;
    const gate = floorLevel(spec1).dungeon!;
    check(!!spec1.road && spec1.floor === 1 && spec1.floors === 2 && gate.def.pieces[gate.def.entrance].kind === "roadGate", "the gate's road is a run: stretch 1 of 2 from the town gate", JSON.stringify({ floor: spec1.floor, floors: spec1.floors }));
    await page.until("the bow on the road", () => page.hench().includes("bow"), 5000).catch(() => {});
    check(page.hench().includes("bow"), "the bow walks it too");

    // 2. The first stretch to its camp, then on.
    quick(s);
    const first = await page.walkStretch();
    check(insidePiece(first.pieces[first.def.exit], page.me()!.x, page.me()!.z) && first.def.pieces[first.def.exit].kind === "rest", "walked the first stretch to its camp");
    await page.takeRing("deeper");
    const spec2 = s.world.level.dungeon!.def.spec;
    const second = floorLevel(spec2).dungeon!;
    check(!!spec2.road && spec2.floor === 2 && second.def.pieces[second.def.exit].kind === "gatehouse", "the deeper ring: stretch 2, ending at a gatehouse");

    // 3. The gatehouse, and the ring past it into Mossford.
    quick(s);
    await page.walkStretch();
    await page.until("the road won", () => s.view().curr?.run.phase === "won", 20000, () => s.request({ k: "cheat", cheat: "killAll" }));
    check(true, "the gatehouse's band is down and the road is won");
    const lumberBefore = page.save.lumber;
    await page.takeRing("village", 20000);
    await page.until("Mossford's answer", () => !!s.village, 5000);
    check(s.kind === "village" && s.village?.view.town === "mossford" && s.village.yours, `the gatehouse's ring seats the party in Mossford, ${s.code}`, JSON.stringify(s.village?.view.town));
    check(page.world.roads.includes("hearthwick-mossford") && !!page.world.towns.mossford, "the world has the road walked and Mossford open");
    check(JSON.stringify(s.village?.view.tiers) === JSON.stringify({ shrine: 1, store: 0, storehouse: 0, tavern: 0 }), "Mossford stands half-ruined: its shrine at I, the rest plots", JSON.stringify(s.village?.view.tiers));
    await page.until("the bow in Mossford", () => page.hench().includes("bow"), 5000).catch(() => {});
    check(page.hench().includes("bow"), "the bow came into Mossford with the party (Hearthwick's Tavern counts there)");
    const banked = page.banks.reduce((a, b) => a + b.lumber, 0);
    const purse = page.save.lumber;
    check(page.banks.length === 1 && purse === lumberBefore + banked && s.village?.view.lumber === purse, `the gatehouse banked ${banked} lumber into the one purse`, `${lumberBefore} -> ${purse}, Mossford holds ${s.village?.view.lumber}`);

    // 4. A friend in Mossford (on the server), and the road map's travel there and back.
    const mossCode = s.code;
    friend = where === "server" ? new ClientSession(mossCode, loadout("Friend"), URL) : null;
    const friendPage = friend ? new Page(friend, emptyWorld("friend-world")) : null;
    const tick = () => friendPage?.frame();
    if (friend) {
      await page.until("the friend", () => (s.view().curr?.players.filter((p) => !p.henchman).length ?? 0) === 2, 10000, tick);
      check(friend.village?.yours === false, "a friend joins Mossford by its code, a visitor there");
    }
    s.request({ k: "travel", town: "hearthwick" });
    await page.until("Hearthwick again", () => s.kind === "village" && s.playing && s.code !== mossCode && !!s.village, 10000, tick);
    check(s.village?.view.town === undefined && s.village?.yours === true && s.local === (where === "worker"), `the road map took the party home to Hearthwick at once, ${s.code}`);
    if (friend) {
      await page.until("the friend along", () => friend!.code === s.code && friend!.playing, 10000, tick);
      check(friend.code === s.code, "the friend came too");
    }
    await page.until("the bow home", () => page.hench().includes("bow"), 5000, tick).catch(() => {});
    check(page.hench().includes("bow") && s.village?.view.lumber === purse, "with the bow and the purse", `lumber ${s.village?.view.lumber}`);
    const homeCode = s.code;
    s.request({ k: "travel", town: "mossford" });
    await page.until("Mossford again", () => s.kind === "village" && s.playing && s.code !== homeCode && s.village?.view.town === "mossford", 10000, tick);
    await page.until("the bow back in Mossford", () => page.hench().includes("bow"), 5000, tick).catch(() => {});
    check(page.hench().includes("bow") && s.village?.view.lumber === purse && s.village.yours, "and back to Mossford, the bow and the purse kept", `lumber ${s.village?.view.lumber}`);
    if (friendPage) check(friendPage.world.roads.length === 0 && !friendPage.world.towns.mossford, "the friend's own world opened nothing (Michael, 4 Dec, A)");
    check(s.local === (where === "worker"), where === "worker" ? "and none of it left the browser" : "all of it on the server");
    if (where === "worker") {
      // Invite in Mossford (Solo first 3): the town moves to the server as Mossford, the bow with it.
      const soloCode = s.code;
      s.moveTo(new ServerLink(URL), "village");
      await page.until("Mossford on the server", () => !s.local && s.playing && s.code !== soloCode && !!s.village, 10000);
      await page.until("the bow on the server", () => page.hench().includes("bow"), 5000).catch(() => {});
      check(s.village?.view.town === "mossford" && s.village.yours && s.village.view.lumber === purse && page.hench().includes("bow"), `Invite in Mossford moves it to the server as Mossford, ${s.code}, the bow and the purse with it`);
    }
  } catch (err) {
    console.log(`FAIL  ${at(err instanceof Error ? (err.stack ?? err.message) : String(err))}`);
    failures++;
  } finally {
    friend?.close();
    s.close();
  }
}

async function main() {
  const server = bootServer(PORT);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    await walk("server");
    await walk("worker");
  } finally {
    server.kill();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
}

void main();
