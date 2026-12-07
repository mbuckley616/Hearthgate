import { expect, test, type Page } from "@playwright/test";

/**
 * Phone layouts (menus 7's gate), at 390x844: the hero screen's body and bag full width with nothing past the
 * card's edge; the Stag one card at a time with its Hire on screen; on a floor the corner map, the hero's block,
 * the toasts and the party frames each in their own place, none over another.
 */
test.use({ viewport: { width: 390, height: 844 } });

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function village(page: Page) {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
}

test("the hero screen's body and bag fit the phone's width", async ({ page }) => {
  await village(page);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.equip.setVisible(true);
    g.kbm.exitPointerLock();
    g.updateOverlay();
  });
  const card = page.locator(".equip:not(.store):not(.bank):not(.portal-menu) .equip-card");
  await expect(card).toBeVisible();
  const { scroll, client, right, cells } = await card.evaluate((c) => ({
    scroll: c.scrollWidth,
    client: c.clientWidth,
    right: c.getBoundingClientRect().right,
    cells: [...c.querySelectorAll(".gear-cell")].map((e) => e.getBoundingClientRect().right),
  }));
  expect(scroll, "no sideways scroll").toBeLessThanOrEqual(client);
  expect(cells.length).toBeGreaterThan(30);
  for (const r of cells) expect(r).toBeLessThanOrEqual(right);
});

test("the Stag shows one card at a time, its arrows step, its Hire on screen", async ({ page }) => {
  await village(page);
  await page.evaluate(() => (window as any).game.openKeeperMenu({ building: "tavern" }));
  const shown = page.locator(".hire-card:visible");
  await expect(shown).toHaveCount(1);
  const first = await shown.locator("b").innerText();
  await page.locator(".hire-step").nth(1).click();
  await expect(shown).toHaveCount(1);
  await expect(shown.locator("b")).not.toHaveText(first);
  const hire = (await shown.locator(".hire-act").boundingBox())!;
  expect(hire.height).toBeGreaterThanOrEqual(48);
  expect(hire.y + hire.height).toBeLessThanOrEqual(844);
  for (const step of await page.locator(".hire-step").all()) expect((await step.boundingBox())!.width).toBeGreaterThanOrEqual(48);
});

test("on a floor the map, the hero's block, the toasts and the party keep apart", async ({ page }) => {
  await page.goto("/?floor&seed=3&pieces=12&play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && document.querySelector(".minimap canvas"), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const h = (window as any).game.hud;
    for (let i = 0; i < 3; i++) h.toast(`<b>Toast ${i}</b><span>words</span>`, "level");
  });
  await page.waitForTimeout(300);
  const boxes = async () =>
    page.evaluate(() =>
      [".minimap", ".hud", ".hud-toasts", ".party-frames", ".run-timer", ".hud-abilities"].flatMap((s) => {
        const e = document.querySelector(s);
        if (!e || getComputedStyle(e).display === "none") return [];
        const r = e.getBoundingClientRect();
        return r.width && r.height ? [{ s, x: r.x, y: r.y, width: r.width, height: r.height }] : [];
      }),
    );
  const all = await boxes();
  expect(all.map((b) => b.s)).toEqual(expect.arrayContaining([".minimap", ".hud", ".hud-toasts"]));
  for (const a of all) {
    expect(a.x + a.width, `${a.s} inside the window`).toBeLessThanOrEqual(390);
    for (const b of all) if (a !== b) expect(overlaps(a, b), `${a.s} over ${b.s}`).toBe(false);
  }
  // The whole floor's map stays inside the phone's width.
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(200);
  const big = (await page.locator(".minimap").boundingBox())!;
  expect(big.x).toBeGreaterThanOrEqual(0);
  expect(big.x + big.width).toBeLessThanOrEqual(390);
});

// The critic, 6 Dec: on a phone in landscape the party frames covered the hero's own bars. The hero's block and
// the frames now share the top-left column, which ends above the action bar.
test.describe("a phone in landscape", () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test("the hero's bars, the party's frames and the action bar keep apart", async ({ page }) => {
    await page.goto("/?jump=crypt-crowd");
    await page.waitForFunction(() => (window as any).game?.session?.playing && document.querySelectorAll(".party-frame").length >= 3, null, { timeout: 30_000 });
    const all = await page.evaluate(() =>
      [".hud", ".party-frames", ".hud-abilities", ".minimap", ".run-timer", ".hud-toasts"].flatMap((s) => {
        const e = document.querySelector(s);
        if (!e || getComputedStyle(e).display === "none") return [];
        const r = e.getBoundingClientRect();
        // The ability names sit over their slots, one or two lines.
        const names = s === ".hud-abilities" ? [...e.querySelectorAll(".hud-ability-name")].filter((n) => n.textContent).map((n) => n.getBoundingClientRect().y) : [];
        const top = Math.min(r.y, ...names);
        return [{ s, x: r.x, y: top, width: r.width, height: r.bottom - top }];
      }),
    );
    expect(all.map((b) => b.s)).toEqual(expect.arrayContaining([".hud", ".party-frames", ".hud-abilities"]));
    for (const a of all) {
      expect(a.y + a.height, `${a.s} inside the window`).toBeLessThanOrEqual(390);
      for (const b of all) if (a !== b) expect(overlaps(a, b), `${a.s} over ${b.s}`).toBe(false);
    }
  });
});
