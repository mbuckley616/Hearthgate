import { expect, test } from "@playwright/test";

/**
 * The prompt strip on every menu (menus 1's gate): each shows its strip and no sentence of keys, at a phone's
 * 390x844 a tap on Back (Resume on the pause card, Carry on on the run's summary) closes it, and a pad's press
 * turns the glyphs to that pad's buttons. The keeper card's strip is tested with it in `tests/prompt-strip.ts`.
 */
const MENUS: { name: string; root: string; open: string; word?: string }[] = [
  // Opened as a keeper's card opens them (`openKeeperMenu`), which lets the pointer go, as a click needs.
  { name: "Wren's menu", root: ".portal-menu", open: "g.openKeeperMenu({ building: 'shrine' })" },
  { name: "the store", root: ".store", open: "g.openStore()" },
  { name: "the Stag", root: ".hire", open: "g.openKeeperMenu({ building: 'tavern' })" },
  { name: "the stash", root: ".bank", open: "g.openBank()" },
  { name: "the village map", root: ".village-map", open: "g.openVillageMap()" },
  { name: "the hero screen", root: ".equip:not(.store):not(.bank):not(.portal-menu)", open: "g.equip.setVisible(true); g.kbm.exitPointerLock(); g.updateOverlay()" },
  { name: "the pause card", root: ".overlay", word: "Resume", open: "g.paused = true; g.pausedAt = performance.now(); g.kbm.exitPointerLock(); g.updateOverlay()" },
  { name: "the run's summary", root: ".run-summary", word: "Carry on", open: "g.kbm.exitPointerLock(); g.summary.show({ deepest: 2, floors: 3, banked: 1, lost: 0, coin: 40, lumber: 3, stone: 1, ownVillage: true })" },
];

test.use({ viewport: { width: 390, height: 844 } });

test("each menu's strip closes it on a tap of Back, and follows the pad", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  for (const m of MENUS) {
    await page.evaluate((open) => {
      const g = (window as any).game;
      new Function("g", open)(g);
    }, m.open);
    const root = page.locator(m.root);
    await expect(root, m.name).toBeVisible();
    const text = await root.innerText();
    expect(text, `${m.name} has no sentence of keys`).not.toMatch(/Esc,|Esc to leave|Esc or|F or A|X or Q|Q \/ E|or stick|press Resume/);
    const back = root.locator(".prompt-strip .prompt", { hasText: m.word ?? "Back" });
    await expect(back, m.name).toBeVisible();
    const box = (await back.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.y + box.height, `${m.name}'s Back is on screen without scrolling`).toBeLessThanOrEqual(844);
    // Where it is drawn, as a thumb finds it: no scrolling it into view first.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(root, `${m.name} closes on Back`).toBeHidden();
  }

  // A PlayStation pad's press: the glyphs read as its buttons; a key brings the keyboard's back.
  await page.evaluate(() => {
    const g = (window as any).game;
    const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: i === 12, touched: false, value: i === 12 ? 1 : 0 }));
    const pad = { id: "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", connected: true, axes: [0, 0, 0, 0], buttons, index: 0, mapping: "standard" };
    (navigator as any).getGamepads = () => [pad];
    g.hire.open([], 3, 1000);
  });
  const take = page.locator(".hire .prompt-strip .prompt", { hasText: "Hire" });
  await expect(take.locator(".glyph")).toHaveText("✕");
  await page.evaluate(() => ((navigator as any).getGamepads = () => []));
  await page.keyboard.press("ArrowDown");
  await expect(take.locator(".glyph")).toHaveText("F");

  // The talk prompt names the same key in the same glyph (read at once: Game redraws it each frame).
  const hint = await page.evaluate(() => {
    const g = (window as any).game;
    g.hire.setVisible(false);
    g.talk.update({ name: "Aldous", line: "" }, false, 0.016);
    const el = document.querySelector(".talk-hint")!;
    return { glyph: el.querySelector(".glyph")?.textContent, text: el.textContent };
  });
  expect(hint.glyph).toBe("F");
  expect(hint.text).toContain("Talk to Aldous");
});
