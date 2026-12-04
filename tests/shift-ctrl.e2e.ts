import { expect, test } from "@playwright/test";

/** Shift held sprints and Ctrl dodges (Michael, 3 Dec), on the hero the server moves. */
test("Shift sprints and Ctrl dodges", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  const speed = () => page.evaluate(() => {
    const me = (window as any).game.session.me;
    return Math.hypot(me.vx, me.vz);
  });
  // The fastest reading over a stretch, so a frame that lands on a stop or a slow page's
  // single sample cannot decide it. Each stretch is short and starts from rest: from the
  // village spawn W meets a wall about 10 m on, and a walk straight into a sprint reached
  // it at 30 fps (the critic, 4 Dec).
  const fastest = async (ms: number) => {
    let top = 0;
    for (const end = Date.now() + ms; Date.now() < end; ) {
      top = Math.max(top, await speed());
      await page.waitForTimeout(30);
    }
    return top;
  };
  await page.keyboard.down("KeyW");
  const walk = await fastest(450);
  await page.keyboard.up("KeyW");
  await page.waitForTimeout(500);
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyW");
  const run = await fastest(450);
  await page.keyboard.up("KeyW");
  await page.keyboard.up("ShiftLeft");
  expect(run).toBeGreaterThan(walk + 1);
  await page.waitForTimeout(800);
  // Read after every frame's step, in the page: on a slow headless page (frames of 150 ms
  // and more) one poll from here can straddle the whole 420 ms roll. A spent charge
  // (back after 1.2 s) catches a roll that began and ended inside one long frame.
  await page.evaluate(() => {
    const w = window as any;
    const s = w.game.session;
    const step = s.advance.bind(s);
    w.__dodge = [];
    s.advance = (c: unknown, dt: number) => {
      const r = step(c, dt);
      if (s.me) w.__dodge.push(s.me.mode === "dodge" || s.me.dodgeCharges < w.tuning.dodge.charges);
      return r;
    };
  });
  await page.keyboard.press("ControlLeft");
  await page.waitForTimeout(800);
  const rolled: boolean[] = await page.evaluate(() => (window as any).__dodge);
  expect(rolled).toContain(true);
});
