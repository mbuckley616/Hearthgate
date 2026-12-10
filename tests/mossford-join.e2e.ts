import { chromium, expect, test } from "@playwright/test";

/**
 * The critic, 10 Dec: a friend joining a `?jump=mossford` room by its code, picking a class with Enter
 * before the welcome, dropped out within a second and landed in a worker village of their own. The friend
 * stays in Alpha's Mossford, a visitor, with no page error.
 */
test("a friend who picks a class with Enter joins a Mossford jump and stays", async ({ page, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`alpha: ${e.message}`));
  await page.goto("/?jump=mossford");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.kind === "village", null, { timeout: 20_000 });
  const code: string = await page.evaluate(() => (window as any).game.session.code);

  const other = await chromium.launch(test.info().project.use.launchOptions);
  try {
    const bravo = await (await other.newContext({ baseURL })).newPage();
    bravo.on("pageerror", (e) => errors.push(`bravo: ${e.message}`));
    const logs: string[] = [];
    bravo.on("console", (m) => logs.push(m.text()));
    await bravo.goto(`/?join=${code}`);
    // Straight after the load, before the welcome, as the critic's script did.
    await bravo.waitForFunction(() => !!(window as any).game, null, { timeout: 20_000 });
    for (let i = 0; i < 10; i++) {
      await bravo.keyboard.press("Enter");
      await bravo.waitForTimeout(100);
    }
    await bravo.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 20_000 });
    await bravo.waitForTimeout(3000);
    const b = await bravo.evaluate(() => {
      const s = (window as any).game.session;
      return { code: s.code, local: !!s.local, kind: s.kind, town: s.world.level.village?.town ?? null };
    });
    expect(b, logs.join("\n")).toMatchObject({ code, local: false, kind: "village" });
    await expect.poll(async () => page.evaluate(() => (window as any).game.session.view().curr.players.filter((p: any) => !p.henchman).length)).toBe(2);
    expect(errors).toEqual([]);
  } finally {
    await other.close();
  }
});
