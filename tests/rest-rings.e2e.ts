import { expect, test } from "@playwright/test";

/**
 * The rest room's choice without words (menus 8; Michael's A on the lost tellings): the gold ring home carries a
 * house with the bag, the violet ring deeper stairs down with the bag and a plus, the village's own ring its
 * words alone. Draws each ring's label as the game does and keeps the picture in test-results.
 */
test.use({ viewport: { width: 900, height: 400 } });

test("each rest-room ring carries its picture over its words", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  const widths = await page.evaluate(async () => {
    const m = await import("/src/render/PortalView.ts" as string);
    const sheet = document.createElement("div");
    sheet.id = "ring-sheet";
    sheet.style.cssText = "position:fixed;inset:0;z-index:99;background:#111;display:flex;flex-direction:column;gap:16px;padding:16px";
    document.body.appendChild(sheet);
    const out: Record<string, [string | null, number, number]> = {};
    for (const [to, words] of [["village", "Home"], ["deeper", "Deeper"], ["dungeon", "The Old Cellar"]] as const) {
      const icon = m.ringIcon(to);
      const { texture } = m.labelTexture(words, icon);
      const plain = m.labelTexture(words, null).texture.image as HTMLCanvasElement;
      const c = texture.image as HTMLCanvasElement;
      c.style.cssText = "width:auto;height:64px;align-self:flex-start;image-rendering:auto";
      sheet.appendChild(c);
      out[to] = [icon, c.width, plain.width];
    }
    return out;
  });
  expect(widths.village[0]).toBe("home");
  expect(widths.deeper[0]).toBe("deeper");
  expect(widths.dungeon[0]).toBeNull();
  // A ring with a picture is drawn wider than its words alone; the village's own ring is not.
  expect(widths.village[1]).toBeGreaterThan(widths.village[2]);
  expect(widths.deeper[1]).toBeGreaterThan(widths.deeper[2]);
  expect(widths.dungeon[1]).toBe(widths.dungeon[2]);
  await page.locator("#ring-sheet").screenshot({ path: "test-results/rest-rings.png" });
});
