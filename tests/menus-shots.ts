// Screenshots of every screen for the menus note (`docs/menus.md`): the title, the hero screen's tabs,
// each keeper's card and menu, the village map, the pause menu and settings, the HUD in a fight and the
// death card, at 1920x1080 and at a phone's 390x844, saved as WebP under docs/screenshots/menus/.
//
// Needs `npm run dev` running (the cheats are dev-only). Headed, in the machine's own Chrome, so the
// pictures are the GPU's and not headless software GL (Session 200).
//
//   npx tsx tests/menus-shots.ts [--only name] [--size wide|phone]
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg("client", "http://localhost:5173");
const only = arg("only", "");
const sizeOnly = arg("size", "");
const outDir = "docs/screenshots/menus";
mkdirSync(outDir, { recursive: true });

const SIZES = [
  { name: "wide", width: 1920, height: 1080, phone: false },
  { name: "phone", width: 390, height: 844, phone: true },
];

/** The screenshot, re-encoded as WebP in the page so nothing beyond Playwright is needed. */
async function shoot(page: Page, name: string, size: string): Promise<void> {
  await page.waitForTimeout(700);
  const png = await page.screenshot({ type: "png" });
  const webp = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c.toDataURL("image/webp", 0.6).split(",")[1];
  }, png.toString("base64"));
  const file = `${outDir}/${name}-${size}.webp`;
  writeFileSync(file, Buffer.from(webp, "base64"));
  console.log(`${file}  ${Math.round(Buffer.from(webp, "base64").length / 1024)} KB`);
}

async function play(page: Page, query: string): Promise<void> {
  await page.goto(`${base}/${query}`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 45_000 });
  await page.waitForTimeout(1500);
}

/** Give the save something to show: a few items in the bag and some coin. */
async function stock(page: Page): Promise<void> {
  await page.evaluate(() => {
    const g = (window as any).game;
    const bag = g.profile.data.bag;
    const ids = ["steel-sword", "ash-staff", "oak-shortbow", "iron-kiteshield", "leather-coif"];
    ids.forEach((id, i) => (bag[6 + i] = { uid: `shot-${i}`, id, rarity: i % 2 ? "rare" : "common", perk: null, bonus: null }));
    g.profile.data.coin = Math.max(g.profile.data.coin ?? 0, 640);
  });
}

/** Open a keeper's card as F beside them would, with the hero counted as standing by them. */
async function keeper(page: Page, building: string, menu: boolean): Promise<void> {
  await page.evaluate(
    ([building, menu]) => {
      const g = (window as any).game;
      const v = g.world.level.village.villagers.find((n: any) => n.building === building);
      g.__spotOf ??= g.spotOf;
      g.spotOf = () => {
        const m = g.me();
        return { x: m.x, z: m.z };
      };
      g.keeperCard.open(v.id, v.name, g.keeperLine(v), g.keeperChoices(v));
      g.kbm.exitPointerLock();
      g.updateOverlay();
      if (menu) {
        g.keeperCard.close();
        g.spotOf = g.__spotOf;
        g.openKeeperMenu(v);
      }
    },
    [building, menu] as const,
  );
}

async function closeAll(page: Page): Promise<void> {
  await page.evaluate(() => {
    const g = (window as any).game;
    g.keeperCard.visible && g.keeperCard.close();
    for (const s of [g.store, g.bank, g.portalMenu, g.hire, g.equip]) s.visible && s.setVisible(false);
    g.villageMap.visible && g.villageMap.close();
    if (g.__spotOf) g.spotOf = g.__spotOf;
    g.talk.clear();
    g.paused = false;
    g.updateOverlay();
  });
  await page.waitForTimeout(300);
}

type Shot = { name: string; run: (page: Page, size: string) => Promise<void> };

const SHOTS: Shot[] = [
  {
    name: "title",
    run: async (page, size) => {
      await page.goto(`${base}/`);
      await page.waitForTimeout(3000);
      await shoot(page, "01-title", size);
    },
  },
  {
    name: "village",
    run: async (page, size) => {
      await play(page, "?play");
      await stock(page);
      await page.waitForTimeout(800);
      await shoot(page, "02-village-hud", size);

      for (const [i, tab] of (["gear", "talents", "champion"] as const).entries()) {
        await page.evaluate((tab) => {
          const g = (window as any).game;
          g.equip.setVisible(true);
          g.equip.setTab(tab);
          g.kbm.exitPointerLock();
          g.updateOverlay();
        }, tab);
        await shoot(page, `03-hero-${i + 1}-${tab}`, size);
      }
      await closeAll(page);

      for (const [b, label] of [
        ["shrine", "wren"],
        ["store", "aldous"],
        ["tavern", "fenn"],
        ["storehouse", "marta"],
      ] as const) {
        await keeper(page, b, false);
        await shoot(page, `04-card-${label}`, size);
        await closeAll(page);
      }
      await keeper(page, "shrine", true);
      await shoot(page, "05-portal-menu", size);
      // The random tab, if the menu has one.
      await page.evaluate(() => {
        const t = [...document.querySelectorAll(".portal-menu button")].find((b) => /random/i.test(b.textContent ?? ""));
        (t as HTMLElement | undefined)?.click();
      });
      await shoot(page, "05-portal-menu-random", size);
      await closeAll(page);
      await page
        .waitForFunction(() => ((window as any).game.session.village?.view.stock ?? []).length > 0, null, { timeout: 8000 })
        .catch(() => console.log("the store has no stock today"));
      await keeper(page, "store", true);
      await shoot(page, "06-store", size);
      await closeAll(page);
      await keeper(page, "tavern", true);
      await shoot(page, "07-hire", size);
      await closeAll(page);
      await page.evaluate(() => {
        const g = (window as any).game;
        g.profile.village.tiers.storehouse = Math.max(2, g.profile.village.tiers.storehouse);
      });
      await keeper(page, "storehouse", true);
      await shoot(page, "08-stash", size);
      await closeAll(page);

      await page.evaluate(() => (window as any).game.openVillageMap());
      await shoot(page, "09-village-map", size);
      await closeAll(page);

      await page.evaluate(() => {
        const g = (window as any).game;
        g.paused = true;
        g.kbm.exitPointerLock();
        g.updateOverlay();
      });
      await shoot(page, "10-pause", size);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll(".pause-buttons button")].find((x) => x.textContent === "Settings");
        (b as HTMLElement).click();
      });
      await shoot(page, "11-settings", size);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll(".pause-buttons button")].find((x) => x.textContent === "Controls");
        (b as HTMLElement).click();
      });
      await shoot(page, "12-controls", size);
      await closeAll(page);
    },
  },
  {
    name: "fight",
    run: async (page, size) => {
      await play(page, "?play&floor&seed=11&pieces=24");
      await page.evaluate(() => {
        const s = (window as any).game.session;
        s.request({ k: "tune", edit: { path: "debug.godMode", value: true } });
        for (let i = 0; i < 3; i++) s.request({ k: "cheat", cheat: "henchman" });
        for (let i = 0; i < 6; i++) s.request({ k: "cheat", cheat: i % 2 ? "spawnArcher" : "spawnBrute" });
      });
      await page.waitForTimeout(2500);
      // Swing a few times so the HUD shows a fight.
      await page.keyboard.down("KeyJ");
      await page.waitForTimeout(600);
      await page.keyboard.up("KeyJ");
      await page.keyboard.press("Digit1");
      await page.waitForTimeout(250);
      await shoot(page, "13-fight-hud", size);
      await page.keyboard.press("KeyM");
      await shoot(page, "14-floor-map", size);
      await page.keyboard.press("KeyM");
      await page.keyboard.press("KeyM");
      await page.waitForTimeout(200);

    },
  },
  {
    name: "death",
    run: async (page, size) => {
      await play(page, "?play&floor&seed=11&pieces=24");
      // God mode is the server's, one per process: the fight shot left it on.
      await page.evaluate(() => (window as any).game.session.request({ k: "tune", edit: { path: "debug.godMode", value: false } }));
      // Walk in until the first room's fight starts (only then does a fall end the run).
      await page.keyboard.down("KeyW");
      await page
        .waitForFunction(() => (window as any).game.session.view().curr.run.phase === "wave", null, { timeout: 15_000 })
        .catch(() => console.log("no fight started"));
      await page.keyboard.up("KeyW");
      await page.evaluate(() => {
        const s = (window as any).game.session;
        for (let i = 0; i < 14; i++) s.request({ k: "cheat", cheat: "spawnBrute" });
      });
      const fell = await page
        .waitForFunction(() => (window as any).game.session.view().curr.run.phase === "lost", null, { timeout: 120_000 })
        .then(() => true)
        .catch(() => false);
      if (!fell) console.log("the party never fell; no death card");
      else {
        await page.waitForTimeout(1500);
        await shoot(page, "15-death-card", size);
      }
    },
  },
];

async function main(): Promise<void> {
  const browser = await chromium.launch({ channel: "chrome", headless: false, args: ["--ignore-gpu-blocklist"] });
  for (const size of SIZES) {
    if (sizeOnly && size.name !== sizeOnly) continue;
    for (const shot of SHOTS) {
      if (only && shot.name !== only) continue;
      const ctx = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: 1,
        hasTouch: size.phone,
        isMobile: size.phone,
      });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => console.log(`page error: ${e.message}`));
      await page.addInitScript("window.__name = (f) => f");
      try {
        await shot.run(page, size.name);
      } catch (e) {
        console.log(`${shot.name} ${size.name} failed: ${(e as Error).message.split("\n")[0]}`);
        await shoot(page, `zz-failed-${shot.name}`, size.name).catch(() => {});
      }
      await ctx.close();
    }
  }
  await browser.close();
}

void main();
