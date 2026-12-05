import { expect, test } from "@playwright/test";

/**
 * Jump-ins (docs/jump-ins.md): `?jump=gravehand` opens straight into play on the jump's floor, with
 * its banner, and the browser's real save reads the same before and after; `?jump` alone lists every
 * jump point as a button.
 */
test("a jump plays on a throwaway save and leaves the real one alone", async ({ page }) => {
  // A real save first: a village and a hero of the player's own.
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  await page.evaluate(() => (window as any).game.profile.save());
  const keys = ["hearthgate.profile.v2", "hearthgate.champion.v1", "hearthgate.village.v1"];
  const before = await page.evaluate((ks) => ks.map((k) => localStorage.getItem(k)), keys);
  expect(before.every((v) => v !== null)).toBe(true);

  const t0 = Date.now();
  await page.goto("/?jump=gravehand");
  await expect(page.locator(".jump-banner")).toContainText("Gravehand");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.kind === "floor", null, { timeout: 15_000 });
  console.log(`gravehand playing in ${Date.now() - t0} ms`);
  const spec = await page.evaluate(() => (window as any).game.session.world.level.dungeon.def.spec);
  expect(spec.story).toBe("mossgate");
  expect(spec.start).toBe("exit");
  // Whatever the page does in a jump, it saves under the jump's keys.
  await page.evaluate(() => (window as any).game.profile.save());
  const after = await page.evaluate((ks) => ks.map((k) => localStorage.getItem(k)), keys);
  expect(after).toEqual(before);
  expect(await page.evaluate(() => localStorage.getItem("hearthgate.jump.profile"))).not.toBeNull();
});

test("?jump alone lists every jump point, and keys pick one", async ({ page }) => {
  await page.goto("/?jump");
  const links = page.locator(".jump-list a");
  await expect(links.first()).toBeVisible();
  expect(await links.count()).toBeGreaterThanOrEqual(12);
  const ids = await links.locator("span").allTextContents();
  expect(ids).toContain("gravehand");
  for (const box of await links.evaluateAll((as) => as.map((a) => a.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(48);
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("href"));
  expect(focused).toMatch(/^\?jump=/);
});

test("&demo plays the jump's keys: the hero walks in on its own", async ({ page }) => {
  await page.goto("/?jump=crypt-crowd&demo");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.hero(), null, { timeout: 20_000 });
  const at = () => page.evaluate(() => {
    const h = (window as any).game.session.hero().curr;
    return { x: h.x, z: h.z };
  });
  const a = await at();
  await page.waitForTimeout(3500);
  const b = await at();
  const moved = Math.hypot(b.x - a.x, b.z - a.z);
  console.log(`demo moved the hero ${moved.toFixed(1)} m`);
  expect(moved).toBeGreaterThan(2);
});
