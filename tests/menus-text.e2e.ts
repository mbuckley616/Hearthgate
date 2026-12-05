import { expect, test, type Page } from "@playwright/test";
import { clippedText, smallText } from "./smallText";

/**
 * The 14 px floor (menus 3's gate, first half): the title, the village's HUD, the hero screen, each keeper's
 * card and menu, the village map, the pause card with Settings and Controls, and a floor's HUD in a fight
 * show no text under 14 px (12 for a key glyph's letter), at 1920x1080 and at a phone's 390x844, with the Text
 * size setting at 100% and at 150%; and at 150% on 1920x1080 no text is out of the window beyond scrolling.
 */
const SIZES = [
  { name: "wide", viewport: { width: 1920, height: 1080 } },
  { name: "phone", viewport: { width: 390, height: 844 } },
];

async function play(page: Page, query: string) {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => (window as any).game?.session?.playing === true, null, { timeout: 45_000 });
  await page.waitForTimeout(1200);
}

async function closeAll(page: Page) {
  await page.evaluate(() => {
    const g = (window as any).game;
    g.keeperCard.visible && g.keeperCard.close();
    for (const s of [g.store, g.bank, g.portalMenu, g.hire, g.equip]) s.visible && s.setVisible(false);
    g.villageMap.visible && g.villageMap.close();
    if (g.__spotOf) g.spotOf = g.__spotOf;
    g.paused = false;
    g.updateOverlay();
  });
  await page.waitForTimeout(200);
}

async function keeper(page: Page, building: string, menu: boolean) {
  await page.evaluate(
    ([building, menu]) => {
      const g = (window as any).game;
      const v = g.world.level.village.villagers.find((n: any) => n.building === building);
      g.__spotOf ??= g.spotOf;
      g.spotOf = () => ({ x: g.me().x, z: g.me().z });
      g.profile.village.tiers.storehouse = Math.max(2, g.profile.village.tiers.storehouse);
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
  await page.waitForTimeout(300);
}

for (const size of SIZES) for (const scale of [1, 1.5]) {
  test(`no text under 14 px on any menu, ${size.name} at ${scale * 100}%`, async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ viewport: size.viewport });
    const page = await ctx.newPage();
    await page.addInitScript((scale) => {
      const key = "combat-slice.settings.v1";
      const was = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({ ...was, textSize: scale }));
    }, scale);
    const found: string[] = [];
    const clipCheck = scale > 1 && size.name === "wide";
    const look = async (screen: string) => {
      for (const line of await smallText(page)) found.push(`${screen}: ${line}`);
      if (clipCheck) for (const line of await clippedText(page)) found.push(`${screen}: clipped ${line}`);
    };

    await page.goto("/");
    await page.waitForFunction(() => (window as any).game);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--text-scale").trim())).toBe(String(scale));
    await look("title");

    await play(page, "?play");
    await page.evaluate(() => {
      const g = (window as any).game;
      const bag = g.profile.data.bag;
      ["steel-sword", "ash-staff", "oak-shortbow", "iron-kiteshield", "leather-coif"].forEach(
        (id, i) => (bag[6 + i] = { uid: `t-${i}`, id, rarity: i % 2 ? "rare" : "common", perk: null, bonus: null }),
      );
    });
    await look("village hud");
    await page.evaluate(() => {
      const g = (window as any).game;
      g.equip.setVisible(true);
      g.equip.setTab("gear");
      g.kbm.exitPointerLock();
      g.updateOverlay();
    });
    await page.waitForTimeout(300);
    await look("hero screen");
    await closeAll(page);

    for (const b of ["shrine", "store", "tavern", "storehouse"]) {
      await keeper(page, b, false);
      await look(`${b} card`);
      await closeAll(page);
      await keeper(page, b, true);
      await look(`${b} menu`);
      await closeAll(page);
    }

    await page.evaluate(() => (window as any).game.openVillageMap());
    await page.waitForTimeout(300);
    await look("village map");
    await closeAll(page);

    await page.evaluate(() => {
      const g = (window as any).game;
      g.paused = true;
      g.kbm.exitPointerLock();
      g.updateOverlay();
    });
    await page.waitForTimeout(200);
    await look("pause");
    for (const label of ["Settings", "Controls"]) {
      await page.evaluate((label) => {
        const b = [...document.querySelectorAll(".pause-buttons button")].find((x) => x.textContent === label);
        (b as HTMLElement).click();
      }, label);
      await page.waitForTimeout(200);
      await look(label.toLowerCase());
    }
    await closeAll(page);

    await play(page, "?play&floor&seed=11&pieces=24");
    await page.evaluate(() => {
      const s = (window as any).game.session;
      for (let i = 0; i < 2; i++) s.request({ k: "cheat", cheat: "henchman" });
    });
    await page.waitForTimeout(1500);
    await look("floor hud");

    await ctx.close();
    expect(found, found.join("\n")).toEqual([]);
  });
}
