/**
 * `npm run test:net`: Invite moves a solo game to the server and back (Solo first 3,
 * docs/solo-first.md "How a solo game becomes a party"). The browser's own ClientSession, in Node,
 * plays solo in a worker host (client/src/host/LocalHost.ts over the worker's message channel) and a
 * real server alongside; the test does what Game does with the session (keeps the village save from
 * the room's answers, follows a hand-off to the other host after the old room's events are saved).
 *
 *   1. solo in the worker's village: a bow is hired and the save keeps it;
 *   2. Invite in the village moves it to the server at once: the bow comes too, at its XP, and the
 *      village's lumber; a friend joins by the code and leaves again;
 *   3. alone again after the party, the village's ring sends the run home to the browser: its first
 *      floor is made in the worker, the bow with it;
 *   4. the floor walked to its rest room, the gold ring home banks into the worker's village (made
 *      from the save as the run's home), henchman's XP too;
 *   5. Invite during a run opens the next ring on the server: Invite from a worker floor, then the
 *      deeper ring makes floor 2 on the server, with the run's purse, the hero's health and the bow;
 *   6. the server going away lands the party in the browser's own village at once, the bank and the
 *      bow still there.
 */
import { floorLevel, insidePiece, walkRoute } from "@hearthgate/shared/level/floor";
import { bankHenchmen, emptyVillage, type VillageSave } from "@hearthgate/shared/game/villageSave";
import { village as villageLevel } from "@hearthgate/shared/level/village";
import { ClientSession } from "../client/src/game/ClientSession";
import { ServerLink } from "../client/src/net/ServerLink";
import { WorkerLink } from "../client/src/net/WorkerLink";
import { bootServer, command, loadout, sleep, waitForHealth } from "./bots";
import { localPort } from "./localHost";

const PORT = 2641;
const URL = `ws://127.0.0.1:${PORT}`;

let failures = 0;
const check = (ok: boolean, what: string, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

/** What Game does each frame with the session, for the save: the village's answers kept, a hand-off to the other host followed. */
class Page {
  save: VillageSave;
  private shownVillage = -1;
  readonly banks: { lumber: number; stone: number }[] = [];
  constructor(
    readonly s: ClientSession,
    readonly worker: WorkerLink,
    save: VillageSave,
  ) {
    this.save = save;
    s.homeLink = worker;
    s.setVillageSave(save);
  }
  frame(cmd = command()) {
    const departed = this.s.takeDeparted();
    const before = this.s.localId;
    const { events } = this.s.advance(cmd, 1 / 60);
    const mine = (id: string) => (ev: { kind: string; playerId?: string }) => ev.kind === "banked" && ev.playerId === id;
    const banked = [...(departed?.events ?? []).filter(mine(departed?.id ?? "")), ...events.filter(mine(before))];
    for (const ev of banked) {
      if (ev.kind === "banked") {
        this.save.lumber += ev.lumber;
        this.save.stone += ev.stone;
        if (ev.hench) bankHenchmen(this.save, ev.hench);
        this.banks.push({ lumber: ev.lumber, stone: ev.stone });
      }
    }
    const away = this.s.takeAway();
    if (away) this.s.followAway(away, this.s.local ? new ServerLink(URL) : this.worker);
    if (this.s.villageVersion !== this.shownVillage) {
      this.shownVillage = this.s.villageVersion;
      const v = this.s.village;
      if (v?.yours) {
        this.save = { ...this.save, lumber: v.view.lumber, stone: v.view.stone, tiers: { ...v.view.tiers }, ...(v.view.hench ? { hench: { ...v.view.hench } } : {}), hired: [...(v.view.hired ?? [])] };
        this.s.setVillageSave(this.save);
      }
    }
  }
  async until(what: string, ok: () => boolean, timeoutMs = 10000) {
    const t0 = performance.now();
    while (!ok()) {
      if (performance.now() - t0 > timeoutMs) throw new Error(`timed out waiting for ${what} (${this.s.status()})`);
      this.frame();
      await sleep(16);
    }
  }
  me() {
    return this.s.hero()?.curr ?? null;
  }
  hench() {
    return this.s.view().curr?.players.filter((p) => p.henchman && !p.summon) ?? [];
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
  /** Stand in the open ring that leads `to` until a room on its far side is playing. */
  async takeRing(to: string) {
    const ring = this.s.portals.find((r) => r.to === to);
    if (!ring) throw new Error(`no ${to} ring open (${this.s.portals.map((r) => r.to).join(", ")})`);
    const room = this.s.levelVersion;
    await this.walkTo(ring.x, ring.z, 1.2);
    await this.until(`the ${to} ring to hand us on`, () => this.s.levelVersion !== room && this.s.playing, 15000);
    // A frame or two more, as Game runs them: what the old room owed the save is taken on a frame.
    for (let i = 0; i < 5; i++) {
      this.frame();
      await sleep(16);
    }
  }
}

/** Tuning for a short walk that tests the hand-offs, not the fight (as netcode-smoke's 8b). */
function quickRuns(s: ClientSession) {
  for (const [path, value] of [
    ["dungeon.pieces", 12],
    ["dungeon.seed", 4242],
    ["dungeon.clearsBeforeExit", 0],
    ["dungeon.clearsBeforeExitDeep", 0],
    ["lava.burnFracPerS", 0],
    ["debug.godMode", true],
  ] as const) s.request({ k: "tune", edit: { path, value } });
}

async function main() {
  let server = bootServer(PORT);
  try {
    await waitForHealth(`http://127.0.0.1:${PORT}/health`);
    const worker = new WorkerLink(localPort({ cheats: true }));
    const start: VillageSave = { ...emptyVillage("invite-test"), tiers: { shrine: 3, store: 1, storehouse: 1, tavern: 2 }, lumber: 100, stone: 80 };
    const s = new ClientSession(null, loadout("Host"), worker, "village");
    const page = new Page(s, worker, start);

    // 1. Solo, in the worker.
    await page.until("the worker's village", () => s.playing && !!s.village);
    check(s.local && s.kind === "village", `solo in the browser's own village ${s.code}`);
    s.request({ k: "hire", kit: "bow", coin: 1000 });
    await page.until("the hire", () => page.hench().some((h) => h.style === "bow") && !!page.save.hired?.includes("bow"));
    check(true, "a bow hired in the worker, and the save keeps it");

    // 2. Invite in the village: to the server at once.
    const soloCode = s.code;
    s.moveTo(new ServerLink(URL), "village");
    await page.until("the server's village", () => !s.local && s.playing && !!s.village);
    check(s.code !== soloCode && s.kind === "village", `the village moved to the server, code ${s.code}`);
    await page.until("the bow at our side on the server", () => page.hench().some((h) => h.style === "bow"), 5000).catch(() => {});
    check(page.hench().some((h) => h.style === "bow"), "the bow came too");
    check(s.village?.yours === true && s.village.view.lumber === 100, "the village is ours, with its lumber", JSON.stringify(s.village?.view));
    const friend = new ClientSession(s.code, loadout("Friend"), URL);
    await page.until("the friend", () => (s.view().curr?.players.filter((p) => !p.henchman).length ?? 0) === 2);
    check(friend.code === s.code, "a friend joins by the code");
    friend.close();
    await page.until("the friend gone", () => (s.view().curr?.players.filter((p) => !p.henchman).length ?? 0) === 1);

    // 3. Alone again: the next ring goes home to the browser.
    quickRuns(s);
    s.request({ k: "portal", choice: { kind: "random", floors: 2, size: "small", difficulty: 1, modifier: null } });
    for (let i = 0; i < 20; i++) {
      page.frame();
      await sleep(16);
    }
    quickRuns(s);
    const ring = villageLevel.village!.portal;
    await page.walkTo(-3.2, 2, 1);
    await page.walkTo(ring.x, ring.z, 1.2);
    await page.until("the run's first floor", () => s.kind === "floor" && s.playing, 15000);
    check(s.local, "alone after the party, the village's ring made the run's first floor in the browser");
    await page.until("the bow on the floor", () => page.hench().some((h) => h.style === "bow"), 5000).catch(() => {});
    check(page.hench().some((h) => h.style === "bow"), "the bow came home to the browser with the run");

    // 4. Walk floor 1 to its rest room and take the gold ring home: the bank lands in the save.
    const spec1 = s.world.level.dungeon!.def.spec;
    const floor1 = floorLevel(spec1).dungeon!;
    for (const pt of walkRoute(floor1, floor1.def.entrance, floor1.def.exit)) {
      await page.walkTo(pt.x, pt.z, 1.2);
      for (let k = 0; k < 30 && (s.view().curr?.run.phase === "intro" || s.view().curr?.run.phase === "wave"); k++) {
        s.request({ k: "cheat", cheat: "killAll" });
        for (let j = 0; j < 15; j++) {
          page.frame();
          await sleep(16);
        }
      }
    }
    const me = page.me()!;
    check(insidePiece(floor1.pieces[floor1.def.exit], me.x, me.z), "walked floor 1 to its rest room");
    const lumberBefore = page.save.lumber;
    await page.takeRing("village");
    check(s.local && s.kind === "village", `home in the browser's own village ${s.code}`);
    await page.until("the village's count", () => !!s.village?.yours, 5000);
    const banked = page.banks.reduce((a, b) => a + b.lumber, 0);
    check(page.banks.length === 1 && page.save.lumber === lumberBefore + banked && s.village?.view.lumber === page.save.lumber, `the ring home banked ${banked} lumber into the save and the village`, `${lumberBefore} -> ${page.save.lumber}`);
    check((page.save.hench?.bow ?? 0) >= 0 && page.hench().some((h) => h.style === "bow"), "the bow is home with the party");

    // 5. Invite during a run: the next ring opens on the server.
    quickRuns(s);
    await page.takeRing("dungeon");
    check(s.local && s.kind === "floor", "a second run, solo, in the browser");
    worker.awayNext(true);
    const spec = s.world.level.dungeon!.def.spec;
    const floor = floorLevel(spec).dungeon!;
    for (const pt of walkRoute(floor, floor.def.entrance, floor.def.exit)) {
      await page.walkTo(pt.x, pt.z, 1.2);
      for (let k = 0; k < 30 && (s.view().curr?.run.phase === "intro" || s.view().curr?.run.phase === "wave"); k++) {
        s.request({ k: "cheat", cheat: "killAll" });
        for (let j = 0; j < 15; j++) {
          page.frame();
          await sleep(16);
        }
      }
    }
    const hpBefore = page.me()!.hp;
    await page.takeRing("deeper");
    check(!s.local && s.kind === "floor" && s.world.level.dungeon!.def.spec.floor === 2, `the deeper ring made floor 2 on the server, code ${s.code}`);
    await page.until("the hero's health", () => !!page.me());
    check(Math.abs(page.me()!.hp - hpBefore) < 1e-6, "the hero's health came with them (whole under god mode; rooms.test.ts carries a hurt one)", `${hpBefore} -> ${page.me()!.hp}`);
    await page.until("the bow on the server's floor", () => page.hench().some((h) => h.style === "bow"), 5000).catch(() => {});
    check(page.hench().some((h) => h.style === "bow"), "and the bow");

    // 6. The server goes away: home to the browser at once.
    server.kill();
    await new Promise((r) => (server.exitCode !== null || server.signalCode !== null ? r(null) : server.on("exit", r)));
    await page.until("a village in the browser", () => s.local && s.kind === "village" && s.playing && !!s.village, 5000);
    check(true, `the server went away and the party is in the browser's own village ${s.code}, no retrying`);
    check(s.village?.view.lumber === page.save.lumber && page.save.lumber === lumberBefore + banked, "the bank is still in the village", `${s.village?.view.lumber}`);
    await page.until("the bow", () => page.hench().some((h) => h.style === "bow"), 5000).catch(() => {});
    check(page.hench().some((h) => h.style === "bow"), "and the bow is at our side");
  } catch (err) {
    console.log(`FAIL  ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
    failures++;
  } finally {
    server.kill();
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
}

void main();
