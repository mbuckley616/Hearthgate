import { expect, test } from "@playwright/test";

/**
 * The Abilities tab (the cards item): on `?jump=card-choice` a level-4 Knight learns Shield Rush and
 * Consecrate from the card screen, opens the hero screen (Tab) and its Abilities tab (2). The list is the
 * class's two and the two cards, every button 48 px and on screen; S and F put Shield Rush on slot 1, a
 * click puts Consecrate on slot 2; the save keeps both. A jump's room puts the table's loadout in place
 * of every loadout the page sends, so the server's half is `abilitySlots.test.ts`'s.
 */
const profile = (page: import("@playwright/test").Page) => page.evaluate(() => JSON.parse(localStorage.getItem("hearthgate.jump.profile") ?? "{}"));

for (const [width, height] of [
  [1920, 1080],
  [390, 844],
] as const) {
  test(`a learned card goes on slot 1 by keys and slot 2 by a click at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?jump=card-choice");
    await expect(page.locator(".card-screen")).toBeVisible({ timeout: 30_000 });
    await page.locator('.learn-card[data-card="knight.shield-rush"]').click();
    await expect(page.locator(".card-screen-head")).toHaveText("Level 4: learn one");
    await page.locator('.learn-card[data-card="knight.consecrate"]').click();
    await expect.poll(async () => (await profile(page)).cards).toEqual(["knight.shield-rush", "knight.consecrate"]);
    await page.waitForTimeout(500);
    await expect(page.locator(".card-screen")).toBeHidden();

    await page.keyboard.press("Tab", { delay: 120 });
    await page.keyboard.press("2", { delay: 120 });
    await expect(page.locator(".ability-row:not(.always)")).toHaveCount(4);
    const got = await page.evaluate(() => ({
      names: [...document.querySelectorAll<HTMLElement>(".ability-row:not(.always) .ability-name")].map((n) => n.textContent?.trim() ?? ""),
      slots: [...document.querySelectorAll<HTMLElement>(".ability-slot b")].map((n) => n.textContent),
      buttons: [...document.querySelectorAll<HTMLElement>(".ability-btns button")].map((b) => b.getBoundingClientRect()),
      wide: document.documentElement.scrollWidth > window.innerWidth,
    }));
    expect(got.names[0]).toContain("Charge");
    expect(got.names[2]).toContain("Shield Rush");
    expect(got.names[3]).toContain("Consecrate");
    expect(got.slots.slice(0, 2)).toEqual(["Charge", "Whirlwind"]);
    for (const r of got.buttons) {
      expect(r.height).toBeGreaterThanOrEqual(48);
      expect(r.width).toBeGreaterThanOrEqual(48);
      expect(r.right).toBeLessThanOrEqual(width);
    }
    expect(got.wide).toBe(false);

    // S twice to Shield Rush, F puts it on slot 1.
    await page.keyboard.press("s", { delay: 120 });
    await page.keyboard.press("s", { delay: 120 });
    await expect(page.locator(".ability-row:not(.always)").nth(2)).toHaveClass(/chosen/);
    await page.keyboard.press("f", { delay: 120 });
    await expect.poll(async () => (await profile(page)).slotted).toEqual(["knight.shield-rush", "whirlwind"]);
    // A click (a tap) on Consecrate's 2 puts it on slot 2.
    await page.locator(".ability-row:not(.always)").nth(3).locator('button[data-slot="1"]').click();
    await expect.poll(async () => (await profile(page)).slotted).toEqual(["knight.shield-rush", "knight.consecrate"]);
    await expect(page.locator(".ability-slot b").first()).toHaveText("Shield Rush");
  });
}
