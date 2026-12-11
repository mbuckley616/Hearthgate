import { expect, test } from "@playwright/test";

/**
 * The critic, 11 Dec: a friend's page froze for seconds on Mossford's welcome, compiling the square's programs
 * on the first frame that drew them. `SceneRenderer.warm` compiles them a little at a time first; this checks
 * it compiles the ones the frame uses (against the composer's buffer, not the screen: compiled for the screen,
 * three makes 45 programs the frame never uses and the frame compiles all 73 again itself).
 */
test("a town's programs are compiled before its first frame, and are the frame's own", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Long tasks, to see the square's first real frame: before its first draws were chunked it ran 1.9 to 2.7 s on software GL.
  await page.addInitScript(() => {
    (window as any).__long = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as any).__long.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true });
  });
  await page.goto("/?jump=mossford");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.world.level.village, null, { timeout: 60_000 });
  await page.waitForFunction(() => !(window as any).game.gfx.warmingUp && (window as any).game.gfx.warmedPrograms > 0, null, { timeout: 60_000 });
  const warmedAt = await page.evaluate(() => performance.now());
  // Draw the square a while: walking turns the camera onto every building.
  await page.keyboard.down("w");
  await page.waitForTimeout(3000);
  await page.keyboard.up("w");
  const { warmed, later } = await page.evaluate(() => {
    const g = (window as any).game.gfx;
    return { warmed: g.warmedPrograms as number, later: g.renderer.info.programs.slice(g.warmedPrograms).map((p: any) => p.type as string) as string[] };
  });
  const primed = await page.evaluate(() => ((window as any).game.gfx.primedDraws ?? 0) as number);
  const firstFrames = await page.evaluate((t) => Math.max(0, ...((window as any).__long as number[][]).filter(([s, d]) => s + d > t - 50 && s < t + 2000).map(([, d]) => d)), warmedAt);
  console.log(`first draws: ${primed} objects ahead of the frame; longest task over the first frames ${Math.round(firstFrames)} ms`);
  // Every drawn object went through `prime` alone, and the first real frames carry no seconds-long stall.
  expect(primed).toBeGreaterThan(500);
  expect(firstFrames).toBeLessThan(1000);
  console.log(`programs: ${warmed} warmed, ${later.length} more drawing (${later.join(", ")})`);
  // What the frame adds is the shadow map's depth programs and the post-processing passes, which are not in the
  // scene; none of the square's own materials (standard, lambert, basic, sprite) is compiled by a frame.
  expect(later.filter((t) => !/^(MeshDepthMaterial|MeshDistanceMaterial|ShaderMaterial|RawShaderMaterial)$/.test(t))).toEqual([]);
  expect(errors).toEqual([]);
});
