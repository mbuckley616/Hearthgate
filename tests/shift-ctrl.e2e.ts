import { expect, test } from "@playwright/test";

/** Shift held sprints and Ctrl dodges (Michael, 3 Dec), on the hero the server moves. */
test("Shift sprints and Ctrl dodges", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  const speed = () => page.evaluate(() => {
    const me = (window as any).game.session.me;
    return Math.hypot(me.vx, me.vz);
  });
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(600);
  const walk = await speed();
  await page.keyboard.down("ShiftLeft");
  await page.waitForTimeout(600);
  const run = await speed();
  await page.keyboard.up("ShiftLeft");
  await page.keyboard.up("KeyW");
  expect(run).toBeGreaterThan(walk + 1);
  await page.waitForTimeout(800);
  const modes: string[] = [];
  await page.keyboard.press("ControlLeft");
  for (let i = 0; i < 20; i++) {
    modes.push(await page.evaluate(() => (window as any).game.session.me.mode));
    await page.waitForTimeout(20);
  }
  expect(modes).toContain("dodge");
});
