import { expect, test, type Page } from "@playwright/test";
import { longText } from "./keeperWords";

/**
 * Keeper words to one line (menus 5's gate): at 1920x1080 no keeper's card, its tier path or its menu has a
 * text block over two lines, and each card's choices carry a picture. Wren's portal menu is left to menus 6,
 * which draws it anew to its concept art (its story blurbs run three lines today).
 */
test.use({ viewport: { width: 1920, height: 1080 } });

async function card(page: Page, building: string, path: boolean) {
  await page.evaluate(
    ([building, path]) => {
      const g = (window as any).game;
      const v = g.world.level.village.villagers.find((n: any) => n.building === building);
      g.__spotOf ??= g.spotOf;
      g.spotOf = () => ({ x: g.me().x, z: g.me().z });
      g.keeperPath = path;
      g.keeperCard.open(v.id, v.name, g.keeperLine(v), g.keeperChoices(v));
      g.keeperCard.update(v.name, g.keeperLine(v), g.keeperChoices(v), g.keeperSteps(v));
    },
    [building, path] as const,
  );
  await page.waitForTimeout(200);
}

test("no keeper card or menu has a text block over two lines", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    for (const b of ["store", "tavern", "storehouse"]) g.profile.village.tiers[b] = 2;
  });
  const found: string[] = [];
  for (const b of ["shrine", "store", "tavern", "storehouse"]) {
    for (const path of [false, true]) {
      await card(page, b, path);
      await expect(page.locator(".keeper-card")).toBeVisible();
      if (!path) await expect(page.locator(".keeper-choice .choice-icon")).toHaveCount(await page.locator(".keeper-choice").count());
      found.push(...(await longText(page, ".keeper-card")).map((t) => `${b}${path ? " path" : ""}: ${t}`));
    }
    await page.evaluate((b) => {
      const g = (window as any).game;
      g.keeperCard.close();
      g.keeperPath = false;
      g.spotOf = g.__spotOf;
      g.openKeeperMenu(g.world.level.village.villagers.find((n: any) => n.building === b));
    }, b);
    await page.waitForTimeout(300);
    found.push(...(await longText(page, ".store, .hire, .bank")).map((t) => `${b} menu: ${t}`));
    await page.evaluate(() => {
      const g = (window as any).game;
      for (const s of [g.store, g.bank, g.portalMenu, g.hire]) s.visible && s.setVisible(false);
      g.updateOverlay();
    });
  }
  expect(found).toEqual([]);
});
