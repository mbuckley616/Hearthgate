import { expect, test } from "@playwright/test";

/**
 * The cover on the title screen (Michael, 3 Dec): at a desktop's 1920x1080 and a phone's 390x844 the
 * picture is shown whole (its logo inside the screen, nothing cropped) behind the menu, and every
 * button is at least 48 px tall (CLAUDE.md rule 5).
 */
for (const [width, height] of [
  [1920, 1080],
  [390, 844],
] as const) {
  test(`the cover fits the title screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.waitForFunction(() => document.querySelector(".title-screen")?.classList.contains("has-cover"), null, { timeout: 15_000 });
    const got = await page.evaluate(async () => {
      const img = new Image();
      img.src = "/cover.webp";
      await img.decode();
      const box = document.querySelector(".title-cover")!.getBoundingClientRect();
      // `contain`: the picture's drawn size is the box scaled to its own shape.
      const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
      const buttons = [...document.querySelectorAll<HTMLElement>(".title-menu .menu-btn, .title-corner .menu-btn")].filter((b) => b.offsetParent);
      return {
        drawn: [img.naturalWidth * scale, img.naturalHeight * scale],
        box: [box.width, box.height],
        heights: buttons.map((b) => b.getBoundingClientRect().height),
        logoShown: getComputedStyle(document.querySelector(".title-logo")!).display !== "none",
      };
    });
    expect(got.drawn[0]).toBeLessThanOrEqual(got.box[0] + 0.5);
    expect(got.drawn[1]).toBeLessThanOrEqual(got.box[1] + 0.5);
    expect(Math.max(got.drawn[0] / got.box[0], got.drawn[1] / got.box[1])).toBeGreaterThan(0.99);
    // Play, Host and Join, and the corner's Settings and Controls (menus 9).
    expect(got.heights.length).toBe(5);
    for (const h of got.heights) expect(h).toBeGreaterThanOrEqual(48);
    expect(got.logoShown).toBe(false);
  });
}
