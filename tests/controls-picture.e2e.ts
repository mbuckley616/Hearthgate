import { expect, test } from "@playwright/test";

/**
 * Controls as a picture (menus 10): from the title's pad icon, the keyboard and the pad drawn with an icon on
 * each key the game uses, no table, inside the window at a desktop's and a phone's size. Kept in test-results.
 */
for (const size of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
  test(`the controls picture at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.waitForFunction(() => (window as any).game);
    await page.locator('.title-corner [aria-label="Controls"]').click();
    const got = await page.evaluate(() => {
      const panel = document.querySelector(".title-side .controls-panel") as HTMLElement;
      const caps = [...panel.querySelectorAll<HTMLElement>(".ctl-cap")];
      return {
        table: panel.querySelectorAll("table").length,
        withIcons: caps.filter((c) => c.querySelector(".ctl-icon")).length,
        minHeight: Math.min(...caps.map((c) => c.getBoundingClientRect().height)),
        scrollsSideways: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    expect(got.table).toBe(0);
    expect(got.withIcons).toBeGreaterThan(20);
    expect(got.minHeight).toBeGreaterThanOrEqual(48);
    expect(got.scrollsSideways).toBe(false);
    await page.locator(".title-side").screenshot({ path: `test-results/controls-${size.width}.png` });
  });
}
