import { expect, test } from "@playwright/test";

/**
 * The card screen (the cards item): `?jump=card-choice` stands a level-4 Knight in a village with two
 * choices waiting. Out of a fight the screen opens on the level-2 choice, the first card focused, every
 * card at least 48 px and on screen; keys choose and take one, which is saved; the level-4 choice opens
 * next and a click takes it; then nothing is waiting. Later (Esc) puts a choice off.
 */
const saved = (page: import("@playwright/test").Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("hearthgate.jump.profile") ?? "{}").cards ?? []);

for (const [width, height] of [
  [1920, 1080],
  [390, 844],
] as const) {
  test(`two choices waiting are taken by keys and by a click at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?jump=card-choice");
    await expect(page.locator(".card-screen")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".card-screen-head")).toHaveText("Level 2: learn one");
    const got = await page.evaluate(() => ({
      cards: [...document.querySelectorAll<HTMLElement>(".learn-card")].map((b) => ({ id: b.dataset.card, chosen: b.classList.contains("chosen"), r: b.getBoundingClientRect() })),
      wide: document.documentElement.scrollWidth > window.innerWidth,
    }));
    expect(got.cards.length).toBeGreaterThanOrEqual(2);
    expect(got.cards[0]!.chosen).toBe(true);
    for (const c of got.cards) {
      expect(c.r.height).toBeGreaterThanOrEqual(48);
      expect(c.r.right).toBeLessThanOrEqual(width);
      expect(c.r.bottom).toBeLessThanOrEqual(height);
    }
    expect(got.wide).toBe(false);
    // D steps to the second card, F takes it.
    await page.keyboard.press("d", { delay: 120 });
    await expect(page.locator(".learn-card").nth(1)).toHaveClass(/chosen/);
    await page.keyboard.press("f", { delay: 120 });
    await expect.poll(() => saved(page)).toEqual([got.cards[1]!.id]);
    // The level-4 choice comes next; a click takes its first card.
    await expect(page.locator(".card-screen-head")).toHaveText("Level 4: learn one");
    const first = await page.locator(".learn-card").first().getAttribute("data-card");
    await page.locator(".learn-card").first().click();
    await expect.poll(() => saved(page)).toEqual([got.cards[1]!.id, first]);
    await page.waitForTimeout(500);
    await expect(page.locator(".card-screen")).toBeHidden();
  });
}

test("Later puts the choice off and nothing is learned", async ({ page }) => {
  await page.goto("/?jump=card-choice");
  await expect(page.locator(".card-screen")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape", { delay: 120 });
  await expect(page.locator(".card-screen")).toBeHidden();
  await page.waitForTimeout(500);
  await expect(page.locator(".card-screen")).toBeHidden();
  expect(await saved(page)).toEqual([]);
});

test("a jump not made for it never opens the screen", async ({ page }) => {
  await page.goto("/?jump=village-built");
  await expect(page.locator(".jump-banner")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2000);
  await expect(page.locator(".card-screen")).toBeHidden();
});
