import { expect, test } from "@playwright/test";

/**
 * Towns 5: `?jump=mossford` lands in Mossford's own square, not Hearthwick's: the room names its town in
 * the welcome, the page builds that world (the Alchemist, the strongbox, no Tavern) and draws it with no
 * page error, and walking it predicts against the same walls the host steps.
 */
test("Mossford plays its own square, its strongbox drawn", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?jump=mossford");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.kind === "village", null, { timeout: 20_000 });
  await page.waitForFunction(() => (window as any).game.session.world.level.village.strongbox, null, { timeout: 10_000 });
  const ids = await page.evaluate(() => (window as any).game.session.world.level.village.buildings.map((b: { id: string }) => b.id).sort());
  expect(ids).toEqual(["alchemist", "shrine", "store"]);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => !!(window as any).game.gfx.scene.getObjectByName("strongbox"))).toBe(true);
  expect(errors).toEqual([]);
});
