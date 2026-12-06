import { expect, test } from "@playwright/test";

/**
 * The class screen (the classes item): Play on a hero with no class opens the four classes, the
 * suggested one focused (the Knight for a new hero, the Sorceress for an old save whose staff was its
 * highest weapon); every card is at least 48 px, nothing scrolls sideways on a phone, keys pick, and the
 * class is saved with what it cannot wear moved off. A hero with a class goes straight to play.
 */
const oldSave = {
  version: 2,
  xp: { sword: 400, bow: 0, staff: 900 },
  bag: [{ uid: "b-staff", id: "ash-staff", rarity: "common", perk: null, bonus: null }],
  worn: { weapon: { uid: "w-sword", id: "steel-sword", rarity: "common", perk: null, bonus: null } },
  talents: {},
  runs: 0,
  wins: 0,
  coin: 0,
  name: "Old",
};

for (const [width, height] of [
  [1920, 1080],
  [390, 844],
] as const) {
  test(`a new hero picks a class at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator(".title-play").click();
    await expect(page.locator(".class-pick")).toBeVisible();
    const got = await page.evaluate(() => ({
      focused: (document.activeElement as HTMLElement | null)?.dataset.cls,
      heights: [...document.querySelectorAll<HTMLElement>(".class-pick .menu-btn")].map((b) => b.getBoundingClientRect().height),
      cards: document.querySelectorAll(".class-card").length,
      wide: document.documentElement.scrollWidth > window.innerWidth,
      right: Math.max(...[...document.querySelectorAll<HTMLElement>(".class-card")].map((b) => b.getBoundingClientRect().right)),
    }));
    expect(got.cards).toBe(4);
    expect(got.focused).toBe("knight");
    for (const h of got.heights) expect(h).toBeGreaterThanOrEqual(48);
    expect(got.wide).toBe(false);
    expect(got.right).toBeLessThanOrEqual(width);
    // S steps the focus to the next card; F (or Enter) picks it.
    await page.keyboard.press("s", { delay: 120 });
    await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.cls)).toBe("sorceress");
    await page.keyboard.press("f", { delay: 120 });
    await expect(page.locator(".title-screen")).toBeHidden();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hearthgate.profile.v2") ?? "{}").heroClass);
    expect(saved).toBe("sorceress");
  });
}

test("an old save opens the class screen on its pick, once", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem("hearthgate.profile.v2", JSON.stringify(s));
  }, oldSave);
  await page.reload();
  await page.locator(".title-play").click();
  await expect(page.locator(".class-pick")).toBeVisible();
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.cls)).toBe("sorceress");
  await page.keyboard.press("Enter");
  await expect(page.locator(".title-screen")).toBeHidden();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("hearthgate.profile.v2") ?? "{}"));
  expect(saved.heroClass).toBe("sorceress");
  expect(saved.worn.weapon.uid).toBe("b-staff");
  expect(saved.xp.staff).toBe(900);
  // Once: the next Play goes straight in.
  await page.reload();
  await page.locator(".title-play").click();
  await expect(page.locator(".title-screen")).toBeHidden();
  await expect(page.locator(".class-pick")).toBeHidden();
});

test("a join link with no class picks one before playing; with a class it goes straight in", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?join=ZZZZ");
  await expect(page.locator(".class-pick")).toBeVisible();
  await page.locator(".class-card.class-rogue").click();
  await expect(page.locator(".title-screen")).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("hearthgate.profile.v2") ?? "{}").heroClass)).toBe("rogue");
  await page.goto("/?join=ZZZZ");
  await page.waitForTimeout(1500);
  await expect(page.locator(".title-screen")).toBeHidden();
});
