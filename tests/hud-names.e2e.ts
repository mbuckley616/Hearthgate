import { expect, test } from "@playwright/test";

/**
 * The critic, 7 Dec: on `?jump=rogue-cards` the portrait read "Knight · Level 40" over the Rogue's crest (the title
 * came from the weapon's style), and "Shadowstep" ran past its slot into "Smoke Bomb". The title is the class's
 * now, and each name stays in its own slot's width. Keeps a picture in test-results.
 */
test.use({ viewport: { width: 844, height: 390 } });

test("a Rogue's portrait reads Rogue and its ability names keep to their slots", async ({ page }) => {
  await page.goto("/?jump=rogue-cards");
  await page.waitForFunction(() => (window as any).game?.session?.playing && document.querySelector(".hud-ability-name")?.textContent, null, { timeout: 30_000 });
  await page.waitForTimeout(500);
  await expect(page.locator(".hud-level")).toContainText("Rogue");
  const names = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".hud-ability-name")]
      .filter((n) => n.textContent && n.offsetParent)
      .map((n) => {
        const r = n.getBoundingClientRect();
        return { text: n.textContent, x: r.x, right: r.right, fits: n.scrollWidth <= n.clientWidth };
      }),
  );
  expect(names.map((n) => n.text)).toContain("Shadowstep");
  for (const n of names) expect(n.fits, `${n.text} fits its box`).toBe(true);
  for (let i = 1; i < names.length; i++) expect(names[i].x, `${names[i].text} clear of ${names[i - 1].text}`).toBeGreaterThanOrEqual(names[i - 1].right);
  await page.screenshot({ path: "test-results/hud-names-844x390.png" });
});
