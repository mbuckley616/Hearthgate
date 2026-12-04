import { expect, test } from "@playwright/test";

/**
 * Pick up and put down with a mouse on the hero screen (Michael, 3 Dec): a click lifts an item, a
 * click on another space puts it down there, and a double click wears it.
 */
test("a click lifts, a click puts down, a double click wears", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    const bag = g.profile.data.bag;
    for (let i = 0; i < bag.length; i++) bag[i] = null;
    bag[5] = { uid: "t-sword", id: "steel-sword", rarity: "common", perk: null, bonus: null };
    g.equip.toggleBag();
  });
  const cell = (space: number) => page.locator(`.gear-cell.bag`).nth(space);
  await cell(5).click();
  await cell(9).click();
  const moved = await page.evaluate(() => (window as any).game.profile.data.bag.map((i: any) => i?.uid ?? null));
  expect(moved[5]).toBeNull();
  expect(moved[9]).toBe("t-sword");
  await cell(9).dblclick();
  const worn = await page.evaluate(() => (window as any).game.profile.data.worn.weapon?.uid);
  expect(worn).toBe("t-sword");
});
