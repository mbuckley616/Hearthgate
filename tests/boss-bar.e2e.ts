import { expect, test } from "@playwright/test";

/**
 * The boss bar without words (menus 8): the Ossuary Mason's bar on a floor, Bound with two Wardstones standing,
 * at 70% health: two phase notches, the first still ahead and the second too, the stones' icon and "×2" beside
 * the bar, and the name with no "Bound" sentence. Then past its first phase: that notch dims. Kept as
 * `test-results/boss-bar.png`, at both sizes.
 */
for (const size of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
  test(`the Mason's bar at ${size.width}x${size.height}: notches and the Wardstones' count`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/?play");
    await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
    const got = await page.evaluate(async () => {
      const m = await import("/src/ui/RunUi.ts" as string);
      for (const el of document.querySelectorAll(".boss-bar")) (el as HTMLElement).remove();
      const ui = new m.RunUi();
      ui.setFloor({ seed: 1, pieces: 12, floor: 3, floors: 3 });
      const mason = { id: 7, kind: "mason", ai: "chase", hp: 700, maxHp: 1000, phase: 1 };
      const stones = [{ id: 8, kind: "wardstone", ai: "idle" }, { id: 9, kind: "wardstone", ai: "idle" }, { id: 10, kind: "wardstone", ai: "dead" }];
      const sim = { run: { bossId: 7, phase: "wave", elapsed: 90, timer: 0, gateWait: -1 }, enemies: [mason, ...stones], players: [], floor: null };
      ui.update(sim, 0.016, "host");
      const read = () => ({
        name: document.querySelector(".boss-name")!.textContent,
        notches: [...document.querySelectorAll(".boss-notch")].map((n) => n.classList.contains("passed")),
        wards: (document.querySelector(".boss-wards") as HTMLElement).style.display !== "none" ? document.querySelector(".boss-ward-count")!.textContent : null,
      });
      const bound = read();
      mason.hp = 500;
      ui.update(sim, 0.016, "host");
      const past = read();
      mason.hp = 700;
      ui.update(sim, 0.016, "host");
      return { bound, past };
    });
    expect(got.bound).toEqual({ name: "The Ossuary Mason", notches: [false, false], wards: "×2" });
    expect(got.past.notches).toEqual([true, false]);
    const box = (await page.locator(".boss-bar").last().boundingBox())!;
    await page.screenshot({ path: `test-results/boss-bar-${size.width}.png`, clip: { x: Math.max(0, box.x - 12), y: box.y - 8, width: Math.min(size.width, box.width + 24), height: box.height + 16 } });
  });
}
