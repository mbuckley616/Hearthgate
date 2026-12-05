import { expect, test, type Page } from "@playwright/test";
import { longText } from "./keeperWords";

/**
 * Wren's menu to its concept art (menus 6's gate): key enemies as portraits, a locked dungeon showing what opens
 * it, the Random tab drawn locked and not chosen before the Portal's third tier, the tab keys on the tabs, no
 * text block over two lines at 1920x1080, and at a phone's 390x844 Open Portal on screen without scrolling.
 */
async function openWren(page: Page) {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  await page.evaluate(() => (window as any).game.openKeeperMenu({ building: "shrine" }));
  await expect(page.locator(".portal-menu")).toBeVisible();
}

test.describe("wide", () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("portraits, the locked dungeon's key, the locked Random tab, short words", async ({ page }) => {
    await openWren(page);
    const menu = page.locator(".portal-menu");
    // The first story dungeon: every key enemy a portrait with its name under.
    const enemies = menu.locator(".portal-enemy");
    expect(await enemies.count()).toBeGreaterThan(0);
    await expect(menu.locator(".portal-enemy svg.enemy-portrait")).toHaveCount(await enemies.count());
    await expect(menu.locator(".portal-foot .portal-open:not(.locked)")).toBeVisible();
    // The tab keys on the tabs: Q on the left, E on the right.
    await expect(menu.locator(".portal-tab").first().locator("kbd")).toHaveText("Q");
    await expect(menu.locator(".portal-tab").nth(1).locator("kbd")).toHaveText("E");
    // Random is locked at tier I: a padlock and III on the tab, and neither E nor a click chooses it.
    const random = menu.locator(".portal-tab").nth(1);
    await expect(random).toHaveClass(/locked/);
    await expect(random.locator(".portal-lock")).toBeVisible();
    await expect(random.locator(".portal-tier")).toHaveText("III");
    await page.keyboard.press("KeyE");
    await random.click({ force: true });
    await expect(menu.locator(".portal-tab").first()).toHaveClass(/\bon\b/);
    await expect(menu.locator(".portal-story")).toBeVisible();
    // The second dungeon is shut: its row and its pane show the lock and the dungeon before it, crossed, no sentence.
    await menu.locator(".portal-entry").nth(1).click();
    await expect(menu.locator(".portal-entry").nth(1).locator(".portal-lock")).toBeVisible();
    await expect(menu.locator(".portal-entry").nth(1).locator(".portal-needs-num")).toHaveText("01");
    const needs = menu.locator(".portal-detail .portal-locked");
    await expect(needs.locator(".portal-lock")).toBeVisible();
    await expect(needs.locator(".portal-needs b")).toHaveText(await menu.locator(".portal-entry").first().locator("b").innerText());
    expect(await needs.innerText()).not.toMatch(/Clear|to open/);
    await expect(menu.locator(".portal-foot .portal-open.locked")).toBeDisabled();
    // Each story dungeon's pane in two lines a block at most.
    const found: string[] = [];
    const n = await menu.locator(".portal-list .portal-entry").count();
    for (let i = 0; i < n; i++) {
      await menu.locator(".portal-list .portal-entry").nth(i).click();
      found.push(...(await longText(page, ".portal-menu")).map((t) => `${i}: ${t}`));
    }
    expect(found).toEqual([]);
    await page.screenshot({ path: "test-results/wren-menu-wide.png" });
  });

  test("the Random tab opens at the Portal's third tier", async ({ page }) => {
    await openWren(page);
    await page.evaluate(() => {
      const g = (window as any).game;
      g.portalMenu.open([], 3, []);
    });
    const random = page.locator(".portal-menu .portal-tab").nth(1);
    await expect(random).not.toHaveClass(/locked/);
    await page.keyboard.press("KeyE");
    await expect(random).toHaveClass(/\bon\b/);
    await expect(page.locator(".portal-menu .portal-foot .portal-open")).toContainText("Reshape");
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Open Portal is on screen without scrolling", async ({ page }) => {
    await openWren(page);
    for (const i of [0, 3]) {
      await page.evaluate((i) => {
        const g = (window as any).game;
        g.portalMenu.open(["old-cellar", "mossgate", "saltmarsh", "emberhall", "hollow-crown"].slice(0, i), 1, []);
      }, i);
      const open = page.locator(".portal-menu .portal-foot .portal-open");
      await expect(open).toBeVisible();
      const box = (await open.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.y + box.height, "Open Portal on screen").toBeLessThanOrEqual(844);
      expect(box.y).toBeGreaterThanOrEqual(0);
    }
    await page.screenshot({ path: "test-results/wren-menu-phone.png" });
  });
});
