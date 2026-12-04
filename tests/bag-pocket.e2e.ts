import { expect, test, type Page } from "@playwright/test";

/**
 * Pick up and put down, part two (Michael, 3 Dec): a lifted item rides under the pointer with its own
 * space drawn empty, and the safe pocket is its own row under a lock and "Kept if you fall", on the
 * hero screen and at Marta's stash. The gate's walk: a sword into the pocket, into the stash and back.
 */
async function start(page: Page): Promise<void> {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    const bag = g.profile.data.bag;
    for (let i = 0; i < bag.length; i++) bag[i] = null;
    bag[8] = { uid: "t-sword", id: "steel-sword", rarity: "common", perk: null, bonus: null };
  });
}

const uids = (page: Page, where: "bag" | "stash") =>
  page.evaluate((w) => {
    const p = (window as any).game.profile;
    return (w === "bag" ? p.data.bag : p.stash()).map((i: any) => i?.uid ?? null);
  }, where);

test("the hero screen: the pocket is its own row, and a lifted sword follows the pointer", async ({ page }) => {
  await start(page);
  await page.evaluate(() => (window as any).game.equip.toggleBag());
  const pocket = await page.evaluate(() => (window as any).game.profile.pocketSize());
  const box = page.locator(".equip:not(.bank) .pocket-box");
  await expect(box).toBeVisible();
  await expect(box).toContainText("Kept if you fall");
  await expect(box.locator(".pocket-lock")).toBeVisible();
  await expect(box.locator(".gear-cell.bag")).toHaveCount(pocket);

  const cell = (space: number) => page.locator(".gear-cell.bag").nth(space);
  await cell(8).click();
  await expect(page.locator(".gear-cell.bag.held img")).toBeHidden();
  const ghost = page.locator(".equip:not(.bank) .held-ghost");
  await expect(ghost).toBeVisible();
  await page.mouse.move(300, 220);
  const at = await ghost.boundingBox();
  expect(Math.abs(at!.x + at!.width / 2 - 300)).toBeLessThan(4);
  expect(Math.abs(at!.y + at!.height / 2 - 220)).toBeLessThan(4);

  // Into the pocket, the first space of its own row.
  await cell(0).click();
  await expect(ghost).toBeHidden();
  expect((await uids(page, "bag"))[0]).toBe("t-sword");
});

test("at Marta's stash: into the stash and back into the pocket, under a lock", async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    // A built Storehouse, so Marta has spaces to keep things in.
    g.profile.village.tiers.storehouse = Math.max(2, g.profile.village.tiers.storehouse);
    g.bank.setVisible(true);
  });
  const box = page.locator(".bank .pocket-box");
  await expect(box).toContainText("Kept if you fall");
  const bagCell = (space: number) => page.locator(".bank [data-area=bag]").nth(space);
  const stashCell = (space: number) => page.locator(".bank [data-area=stash]").nth(space);

  await bagCell(8).click();
  await expect(page.locator(".bank .held-ghost")).toBeVisible();
  await stashCell(2).click();
  expect((await uids(page, "stash"))[2]).toBe("t-sword");
  expect((await uids(page, "bag"))[8]).toBeNull();

  await stashCell(2).click();
  await bagCell(1).click();
  expect((await uids(page, "bag"))[1]).toBe("t-sword");
  await expect(box.locator("[data-area=bag]").nth(1).locator("img")).toBeVisible();
});

test("at Marta's stash a double click wears a bag item, and J does too", async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.profile.data.bag[4] = { uid: "t-staff", id: "ash-staff", rarity: "common", perk: null, bonus: null };
    g.profile.village.tiers.storehouse = Math.max(2, g.profile.village.tiers.storehouse);
    g.bank.setVisible(true);
  });
  const worn = () => page.evaluate(() => (window as any).game.profile.data.worn.weapon?.uid ?? null);
  const before = await worn();
  await page.locator(".bank [data-area=bag]").nth(8).dblclick();
  expect(await worn()).toBe("t-sword");
  // What it replaced took its space, and nothing is left held.
  expect((await uids(page, "bag"))[8]).toBe(before);
  await expect(page.locator(".bank .held-ghost")).toBeHidden();

  await page.locator(".bank [data-area=bag]").nth(4).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyJ");
  await expect.poll(worn).toBe("t-staff");
});
