import { expect, test, type Page } from "@playwright/test";

/**
 * One focus style, and focus on open (menus 2's gate): the title and the pause card each open with their main
 * action focused, and walking them and their Settings by keys alone (the arrows, F) lands on one element at a
 * time, each wearing the violet fill and gold rim.
 */
const GOLD = "rgb(255, 207, 106)";

/** A key held as a finger holds it, a frame or more: the game reads held keys once a frame. */
async function tap(page: Page, key: string) {
  await page.keyboard.down(key);
  await page.waitForTimeout(50);
  await page.keyboard.up(key);
  await page.waitForTimeout(40);
}

async function focused(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    const at = [...document.querySelectorAll("button, input, select, textarea")].indexOf(el);
    return { at, text: (el.textContent ?? "").trim() || el.getAttribute("aria-label") || (el as HTMLInputElement).type || el.tagName, tag: el.tagName, outline: cs.outlineColor, outlineStyle: cs.outlineStyle, fill: cs.backgroundColor };
  });
}

function styled(f: Awaited<ReturnType<typeof focused>>, where: string) {
  expect(f, `${where}: something is focused`).not.toBeNull();
  expect(f!.outlineStyle, `${where}: ${f!.text} has the rim`).toBe("solid");
  expect(f!.outline, `${where}: ${f!.text}'s rim is gold`).toBe(GOLD);
  // A range or a checkbox draws no fill of its own; every other element shows the violet.
  if (!["range", "checkbox"].includes(f!.text)) expect(f!.fill, `${where}: ${f!.text} is filled violet`).toBe("rgba(122, 72, 196, 0.42)");
}

/** Down until the focused element's text is `label`, checking the style at each step. */
async function walkTo(page: Page, label: string, where: string) {
  for (let i = 0; i < 20; i++) {
    const f = await focused(page);
    styled(f, where);
    if (f!.text === label) return;
    await tap(page, "ArrowDown");
  }
  throw new Error(`${where}: never reached ${label}`);
}

async function walkSettings(page: Page, where: string) {
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const f = await focused(page);
    styled(f, where);
    seen.add(`${f!.at}`);
    await tap(page, "ArrowDown");
  }
  expect(seen.size, `${where}: down moves through the controls`).toBeGreaterThan(3);
}

test("the title and the pause card open focused, and keys walk them and their Settings in one style", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => (window as any).game);
  const first = await focused(page);
  expect(first?.text, "the title opens on Play").toBe("Play");
  styled(first, "title");
  await walkTo(page, "Settings", "title");
  await tap(page, "KeyF");
  expect((await focused(page))?.tag, "Settings opens on its first control").toMatch(/INPUT|BUTTON|SELECT/);
  await walkSettings(page, "title settings");

  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    g.paused = true;
    g.pausedAt = performance.now() - 1000;
    g.kbm.exitPointerLock();
    g.updateOverlay();
  });
  const resume = await focused(page);
  expect(resume?.text, "the pause card opens on Resume").toBe("Resume");
  styled(resume, "pause");
  await walkTo(page, "Settings", "pause");
  await tap(page, "KeyF");
  await walkSettings(page, "pause settings");
});
