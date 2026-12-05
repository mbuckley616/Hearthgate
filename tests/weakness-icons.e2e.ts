import { expect, test } from "@playwright/test";

/**
 * The Gravehand's rings carry the style that hurts them (menus 8): builds the Iron, Silver and Bone Rings'
 * figures as the game does, counts the icon over each and keeps both icons as `test-results/weakness-icons.png`.
 */
test.use({ viewport: { width: 400, height: 200 } });

test("an Iron Ring wears a staff, a Silver Ring a bow, a Bone Ring nothing", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  const got = await page.evaluate(async () => {
    const v = await import("/src/render/EnemyView.ts" as string);
    const w = await import("/src/render/weaknessIcon.ts" as string);
    const props = await import("/src/render/props.ts" as string);
    const palette = new props.Palette();
    const out: Record<string, boolean> = {};
    for (const kind of ["ironRing", "silverRing", "boneRing"]) out[kind] = new v.EnemyView(kind, palette).weakness !== null;
    const sheet = document.createElement("div");
    sheet.id = "weak-sheet";
    sheet.style.cssText = "position:fixed;left:0;top:0;z-index:99;background:#5a5f6a;display:flex;gap:8px;padding:8px";
    for (const s of ["staff", "bow"]) {
      const c = w.weaknessIconTexture(s).image as HTMLCanvasElement;
      c.style.cssText = "width:96px;height:96px";
      sheet.appendChild(c);
    }
    document.body.appendChild(sheet);
    return out;
  });
  expect(got).toEqual({ ironRing: true, silverRing: true, boneRing: false });
  await page.locator("#weak-sheet").screenshot({ path: "test-results/weakness-icons.png" });
});
