import { expect, test } from "@playwright/test";

/**
 * Towns 8: `?jump=hearthgate` stands in Hearthwick after the Hollow Crown, its Tavern at III. The castle on the
 * skyline paints Hearthwick's seal an ember and the other three dark, and the Keeper's portal menu shows the
 * same four seals in its header, each named, with no page error.
 */
test("the Hearthgate's seals on the skyline and in the portal menu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?jump=hearthgate");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.kind === "village", null, { timeout: 20_000 });
  await page.waitForTimeout(1000);
  const hexes = await page.evaluate(() => (window as any).game.room.skyline?.sealHexes());
  expect(hexes).toEqual([0xb8441c, 0x1c1426, 0x1c1426, 0x1c1426]);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.portalMenu.open(g.profile.data.storyCleared ?? [], 3, [], g.profile.seals);
  });
  await expect(page.locator(".portal-menu .seal-ember")).toHaveCount(1);
  await expect(page.locator(".portal-menu .seal-dark")).toHaveCount(3);
  await expect(page.locator(".portal-menu .seal-row")).toContainText("Hearthwick");
  expect(errors).toEqual([]);
});
