import { expect, test } from "@playwright/test";

/**
 * The jump icon on a low blow (menus 8; Michael's A on the lost tellings: "jump it" shown, not said): a Brute's
 * slam and the Warden's sweep carry it on their telegraph's front edge, a Skeleton Warrior's swing does not.
 * Feeds `TelegraphView` the enemies as a snapshot would and keeps the icon's picture in test-results.
 */
test.use({ viewport: { width: 400, height: 200 } });

test("a low blow's telegraph carries the jump icon, a plain swing none", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  const sprites = await page.evaluate(async () => {
    const m = await import("/src/render/TelegraphView.ts" as string);
    const world = (window as any).game.session.world;
    const view = new m.TelegraphView(world);
    const enemy = (id: number, kind: string, ai: string, attack: string, shape: string) => ({
      id, kind, ai, attack, aiTime: 0.3, frozen: 0, x: id * 6, y: 0, z: 0, yaw: 0,
      tele: { shape, x: id * 6, z: 0, radius: 3, yaw: 0, arcDeg: shape === "cone" ? 120 : 360 },
    });
    view.update([enemy(1, "brute", "slamWindup", "", "circle"), enemy(2, "warden", "sweepWindup", "sweep", "cone"), enemy(3, "grunt", "windup", "", "cone")], 1);
    const count = (i: number) => (view.group.children[i].children as { type: string }[]).filter((c) => c.type === "Sprite").length;
    const c = m.jumpIconTexture().image as HTMLCanvasElement;
    c.id = "jump-icon";
    c.style.cssText = "position:fixed;left:0;top:0;width:128px;height:128px;z-index:99;background:#7a2a10";
    document.body.appendChild(c);
    return [count(0), count(1), count(2)];
  });
  expect(sprites).toEqual([3, 1, 0]);
  await page.locator("#jump-icon").screenshot({ path: "test-results/jump-icon.png" });
});
