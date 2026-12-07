import { expect, test } from "@playwright/test";

/**
 * The road (towns 3): `?jump=road-stretch` opens on a stretch of road under the village's sky, the
 * clearings' trees drawn, with no error on the page. The shot is for a look beside `docs/art/towns/08`.
 */
test("road-stretch plays outdoors under the sky", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?jump=road-stretch");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.kind === "floor", null, { timeout: 30_000 });
  const spec = await page.evaluate(() => (window as any).game.session.world.level.dungeon.def.spec);
  expect(spec.road).toBe(true);
  await page.waitForTimeout(1500);
  const sky = await page.evaluate(() => {
    let found = false;
    (window as any).game.gfx.scene.traverse((o: any) => {
      if (o.isMesh && o.material?.side === 1 && o.material?.vertexColors && o.visible) found = true;
    });
    return found;
  });
  expect(sky).toBe(true);
  await page.screenshot({ path: "test-results/road-stretch.png" });
  expect(errors).toEqual([]);
});
