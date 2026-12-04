// Screenshots of the game beside each concept image in docs/art/look/, for the look note (`docs/look.md`): the party
// in the village, the square, the portal ring, the edge of the village, Wren's menu, the Stag, a Crypt fight and the
// lava cavern, at 1920x1080 in the default (retro) look, saved as WebP under docs/screenshots/look/. Each builder item
// in the note ends with these taken again beside the old.
//
// Needs `npm run dev` running (the cheats are dev-only). Headed, in the machine's own Chrome, so the pictures are the
// GPU's and not headless software GL (Session 200). There is no teleport, so the hero walks: the page steers the
// camera along the floor's own `walkRoute` while W is held.
//
//   npx tsx tests/look-shots.ts [--only name] [--client http://localhost:5173] [--server ws://localhost:2567]
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg("client", "http://localhost:5173");
const server = arg("server", "");
const only = arg("only", "");
const outDir = "docs/screenshots/look";
const shared = resolve("shared/src").replace(/\\/g, "/");
mkdirSync(outDir, { recursive: true });

/** The screenshot, re-encoded as WebP in the page so nothing beyond Playwright is needed. */
async function shoot(page: Page, name: string): Promise<void> {
  const png = await page.screenshot({ type: "png" });
  const webp = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c.toDataURL("image/webp", 0.7).split(",")[1];
  }, png.toString("base64"));
  const file = `${outDir}/${name}.webp`;
  writeFileSync(file, Buffer.from(webp, "base64"));
  console.log(`${file}  ${Math.round(Buffer.from(webp, "base64").length / 1024)} KB`);
}

async function play(page: Page, query: string): Promise<void> {
  const q = server ? `${query}&server=${encodeURIComponent(server)}` : query;
  await page.goto(`${base}/${q}`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 45_000 });
  await page.waitForTimeout(1500);
}

/** God mode and three henchmen (sword, bow, staff: the cheat hires one of each in turn). */
async function party(page: Page): Promise<void> {
  await page.evaluate(() => {
    const s = (window as any).game.session;
    s.request({ k: "tune", edit: { path: "debug.godMode", value: true } });
    for (let i = 0; i < 3; i++) s.request({ k: "cheat", cheat: "henchman" });
  });
  await page.waitForTimeout(1500);
}

/** Hold the camera at a yaw and pitch (radians) until released, so a shot is framed the same every run. */
async function aim(page: Page, yaw: number, pitch?: number): Promise<void> {
  await page.evaluate(
    ([yaw, pitch]) => {
      const g = (window as any).game;
      g.__aim && cancelAnimationFrame(g.__aim);
      const hold = () => {
        g.cam.yaw = yaw;
        if (pitch !== null) g.cam.pitch = pitch;
        g.__aim = requestAnimationFrame(hold);
      };
      hold();
    },
    [yaw, pitch ?? null] as const,
  );
}

/** Walk the hero to a point, steering the camera so W points at each waypoint in turn. */
async function walkTo(page: Page, points: { x: number; z: number }[], killOnTheWay: boolean): Promise<void> {
  await page.evaluate(() => {
    const g = (window as any).game;
    g.__aim && cancelAnimationFrame(g.__aim);
  });
  await page.keyboard.down("KeyW");
  for (const pt of points) {
    for (let i = 0; i < 200; i++) {
      const d = await page.evaluate(
        ([x, z, kill]) => {
          const g = (window as any).game;
          const m = g.me();
          const dx = x - m.x;
          const dz = z - m.z;
          // Forward is (-sin yaw, -cos yaw) (OrbitCamera.basis).
          g.cam.yaw = Math.atan2(-dx, -dz);
          if (kill) g.session.request({ k: "cheat", cheat: "killAll" });
          return Math.hypot(dx, dz);
        },
        [pt.x, pt.z, killOnTheWay] as const,
      );
      if (d < 1.2) break;
      await page.waitForTimeout(60);
    }
  }
  await page.keyboard.up("KeyW");
}

/** The way from the hero's piece to the first piece a test picks, through the floor's own doorways. */
async function routeTo(page: Page, pick: string): Promise<{ route: { x: number; z: number }[]; target: { x: number; z: number }; piece: any }> {
  return page.evaluate(
    async ([shared, pick]) => {
      const { walkRoute, pieceAt, openMiddle } = await import(`/@fs/${shared}/level/floor.ts`);
      const g = (window as any).game;
      const layout = g.world.level.dungeon;
      const m = g.me();
      const choose = new Function("p", "layout", `return (${pick})(p, layout)`) as (p: any, l: any) => boolean;
      const piece = layout.pieces.find((p: any) => choose(p, layout));
      const from = pieceAt(layout, m.x, m.z);
      const route = walkRoute(layout, from, piece.id);
      return { route, target: openMiddle(piece), piece: { id: piece.id, kind: piece.kind, title: piece.title, inner: piece.inner } };
    },
    [shared, pick] as const,
  );
}

/** Open a keeper's menu as F beside them would. */
async function keeperMenu(page: Page, building: string): Promise<void> {
  await page.evaluate((building) => {
    const g = (window as any).game;
    const v = g.world.level.village.villagers.find((n: any) => n.building === building);
    g.openKeeperMenu(v);
    g.kbm.exitPointerLock();
    g.updateOverlay();
  }, building);
  await page.waitForTimeout(900);
}

async function closeAll(page: Page): Promise<void> {
  await page.evaluate(() => {
    const g = (window as any).game;
    g.keeperCard.visible && g.keeperCard.close();
    for (const s of [g.store, g.bank, g.portalMenu, g.hire, g.equip]) s.visible && s.setVisible(false);
    g.talk.clear();
    g.updateOverlay();
  });
  await page.waitForTimeout(300);
}

/** Face the camera at the middle of the living enemies, from behind the hero. */
async function faceCrowd(page: Page, pitch?: number): Promise<void> {
  const yaw = await page.evaluate(() => {
    const g = (window as any).game;
    const m = g.me();
    const es = g.session.view().curr.enemies.filter((e: any) => e.ai !== "dead");
    if (!es.length) return g.cam.yaw as number;
    const x = es.reduce((a: number, e: any) => a + e.x, 0) / es.length;
    const z = es.reduce((a: number, e: any) => a + e.z, 0) / es.length;
    return Math.atan2(-(x - m.x), -(z - m.z));
  });
  await aim(page, yaw, pitch);
}

type Shot = { name: string; run: (page: Page) => Promise<void> };
const DEG = Math.PI / 180;

const SHOTS: Shot[] = [
  {
    // 00 cover, 05 style board: the party of four. 04 market: the square behind them. 06: the portal ring.
    name: "village",
    run: async (page) => {
      // A new village first: what a player meets on the first evening.
      await play(page, "?play");
      await aim(page, 0, 14 * DEG);
      await page.waitForTimeout(1200);
      await shoot(page, "04-square-new");
      // Then every building at its highest tier and one henchman of each kit hired (the village refuses cheats, so the
      // save says so and the page loads again: the room takes the save from the hello and welcomes the hires home).
      await page.evaluate(async (shared) => {
        const { tuning } = await import(`/@fs/${shared}/config/tuning.ts`);
        const g = (window as any).game;
        const v = g.profile.village;
        for (const b of Object.keys(v.tiers)) v.tiers[b] = tuning.village.maxTier;
        v.hired = ["sword", "bow", "staff"];
        v.lumber = 999;
        v.stone = 999;
        g.profile.data.coin = 9999;
        g.profile.save();
      }, shared);
      await play(page, "?play");
      await page.waitForTimeout(1500);
      // The party walks a few steps toward the ring so the henchmen gather behind the hero.
      await walkTo(page, [{ x: 0, z: 8 }], false);
      await page.waitForTimeout(2500);
      // Turning the camera round and back has the henchmen face it: the four as the cover and the board show them.
      await aim(page, Math.PI, 12 * DEG);
      await page.waitForTimeout(1200);
      await aim(page, 0, 14 * DEG);
      await page.waitForTimeout(1200);
      await shoot(page, "00-party");
      // Walking to the ring with the henchmen behind (06), taken as the hero stops.
      await walkTo(page, [{ x: 4.5, z: 5 }, { x: 4.5, z: -5 }, { x: 1.5, z: -6.5 }], false);
      await aim(page, 0, 10 * DEG);
      await page.waitForTimeout(250);
      await shoot(page, "06-portal");
      // From the ring back across the square, the Tavern beyond (04).
      await aim(page, Math.PI, 14 * DEG);
      await page.waitForTimeout(1500);
      await shoot(page, "04-square-built");
      // Out past the palisade: what the village has for the land beyond (07, 08, 10).
      await walkTo(page, [{ x: 8, z: 6 }], false);
      await aim(page, -Math.PI / 2, 6 * DEG);
      await page.waitForTimeout(1200);
      await shoot(page, "07-beyond");
      await keeperMenu(page, "shrine");
      await shoot(page, "01-portal-keeper");
      await closeAll(page);
      await keeperMenu(page, "tavern");
      await shoot(page, "02-tavern-hire");
      await closeAll(page);
    },
  },
  {
    // 03: a Crypt fight in a room of pillars, the floor's own enemies, the party in it.
    name: "crypt",
    run: async (page) => {
      await play(page, "?play&floor&seed=11&pieces=24");
      await party(page);
      const r = await routeTo(page, "(p) => p.fight && (p.kind === 'pillared' || p.kind === 'greatHall')");
      console.log("crypt room", JSON.stringify(r.piece));
      await walkTo(page, r.route.slice(0, -1), true);
      // Into the room itself: its doors shut and its own enemies wake.
      await walkTo(page, [r.target], false);
      await page.waitForTimeout(2500);
      await faceCrowd(page);
      await page.waitForTimeout(900);
      await shoot(page, "03-crypt-fight");
    },
  },
  {
    // 09: the great hall with five strips of lava (seed 11, its second floor: lava waits for floor 2), the nearest the game has to the lava hall.
    name: "lava",
    run: async (page) => {
      await play(page, "?play&floor&seed=11&pieces=24&at=2");
      await party(page);
      const r = await routeTo(page, "(p, l) => l.lava.length && p.id === l.lava[0].piece");
      console.log("lava room", JSON.stringify(r.piece));
      await walkTo(page, r.route.slice(0, -1), true);
      // Four metres in from the doorway (the middle may be lava), so the henchmen come past and the hall opens out.
      const door = r.route[r.route.length - 2] ?? r.target;
      const len = Math.hypot(r.target.x - door.x, r.target.z - door.z) || 1;
      await walkTo(page, [{ x: door.x + ((r.target.x - door.x) / len) * 4, z: door.z + ((r.target.z - door.z) / len) * 4 }], false);
      await page.waitForTimeout(2000);
      // Higher than the default, to see over the party and the staff's glow into the hall.
      await faceCrowd(page, 28 * DEG);
      await page.waitForTimeout(900);
      await shoot(page, "09-lava");
    },
  },
];

async function main(): Promise<void> {
  const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--ignore-gpu-blocklist"] });
  for (const shot of SHOTS) {
    if (only && shot.name !== only) continue;
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on("pageerror", (e) => console.log("page error:", e.message));
    // tsx names the page functions' inner arrows with a helper the page does not have.
    await page.addInitScript("window.__name = (f) => f");
    await shot.run(page);
    await page.close();
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
