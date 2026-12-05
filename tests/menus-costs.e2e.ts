import { expect, test } from "@playwright/test";

/**
 * Costs as icons on the village map (menus 4): a new village holds nothing, so the chosen building's next tier
 * shows its price as icons, have over need, the short ones in ember, behind a lock, and the stock as three icons.
 * The keeper card's half of the gate (a locked Confirm that only says no) is in `smoke.e2e.ts`.
 */
test("the village map's price is icons with a lock when short", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  await page.evaluate(() => (window as any).game.openVillageMap());
  const side = page.locator(".village-map");
  await expect(side).toBeVisible();
  await expect(side.locator(".vm-stock .res-icon")).toHaveCount(3);
  const cost = side.locator(".vm-cost");
  await expect(cost.locator(".lock-icon")).toHaveCount(1);
  await expect(cost.locator('.cost-part.short[data-res="lumber"] .res-icon')).toHaveCount(1);
  await expect(cost).not.toContainText("more");
});
