import { expect, test } from "@playwright/test";

/**
 * A mouse alone hires at the Tavern (3 Dec playtest: "You cannot click with the mouse to hire
 * companions"). Game updates the board every frame; a press and a release a few frames apart, as a
 * hand makes them, must still land on the same button. The Tavern's tier is the village's, so the
 * test reads what the board asked the room for rather than the room's answer.
 */
test("a slow click on Hire asks the room to hire", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    g.sent = [];
    const request = g.session.request.bind(g.session);
    g.session.request = (m: any) => {
      g.sent.push(m);
      request(m);
    };
    g.profile.data.coin = 1000;
    g.session.village.view.tiers.tavern = 3;
    g.hire.open([], 3, 1000);
  });
  const button = page.locator(".hire-act").first();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForTimeout(200);
  const sent = await page.evaluate(() => (window as any).game.sent.filter((m: any) => m.k === "hire"));
  expect(sent.length).toBe(1);
});
