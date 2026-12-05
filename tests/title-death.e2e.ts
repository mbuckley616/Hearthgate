import { expect, test } from "@playwright/test";

/**
 * Menus 9: the title and the death card. A fresh page has Play focused, large, and Enter starts; friends' play
 * is one pair, Settings and Controls corner icons of 48 px, the editor not on the title, the footer in the
 * menu's column and off the cover. A wipe's card shows what the bag lost and what the pocket kept, as icons,
 * from the game's own handling of the wipe. At 1920x1080 and 390x844; the cards kept in test-results.
 */
for (const size of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
  test(`the title at ${size.width}x${size.height}: Play first, the rest out of its way`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    await page.waitForFunction(() => document.querySelector(".title-screen")?.classList.contains("has-cover"), null, { timeout: 15_000 });
    const got = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const play = box(".title-play");
      const pair = [...document.querySelectorAll<HTMLElement>(".title-pair .menu-btn")];
      const icons = [...document.querySelectorAll<HTMLElement>(".title-corner .title-icon")];
      const foot = box(".title-foot");
      return {
        focused: (document.activeElement?.textContent ?? "").trim(),
        playTaller: play.height > Math.max(...pair.map((b) => b.getBoundingClientRect().height)),
        pair: pair.map((b) => b.textContent),
        icons: icons.map((b) => [b.getAttribute("aria-label"), b.getBoundingClientRect().width, b.getBoundingClientRect().height]),
        editor: [...document.querySelectorAll(".title-screen button")].some((b) => b.textContent === "Dungeon editor"),
        footInside: foot.right <= window.innerWidth && foot.bottom <= window.innerHeight && foot.top >= 0,
        footUnderMenu: foot.top >= box(".title-menu").bottom - 1,
      };
    });
    expect(got.focused).toBe("Play");
    expect(got.playTaller).toBe(true);
    expect(got.pair).toEqual(["Host", "Join"]);
    expect(got.icons.map((i) => i[0])).toEqual(["Settings", "Controls"]);
    for (const [, w, h] of got.icons) expect(Math.min(w as number, h as number)).toBeGreaterThanOrEqual(48);
    expect(got.editor).toBe(false);
    expect(got.footInside && got.footUnderMenu).toBe(true);
    await page.screenshot({ path: `test-results/title-${size.width}.png` });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
  });

  test(`a wipe's card at ${size.width}x${size.height}: the lost and the kept as icons`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/?play&floor&seed=11&pieces=24");
    await page.waitForFunction(() => (window as any).game?.session?.playing, null, { timeout: 30_000 });
    const rows = await page.evaluate(() => {
      const g = (window as any).game;
      const bag = g.profile.data.bag as unknown[];
      bag.fill(null);
      bag[0] = { uid: "k1", id: "steel-sword", rarity: "rare", perk: null };
      bag[20] = { uid: "l1", id: "ash-shortbow", rarity: "common", perk: null };
      bag[21] = { uid: "l2", id: "ash-staff", rarity: "common", perk: null };
      const me = g.session.localId;
      g.progress([{ kind: "coinKept", playerId: me, coin: 35 }, { kind: "bagLost", playerId: me }], 0.016, me);
      const read = (s: string) => document.querySelectorAll(`.run-end-fall ${s}`).length;
      const out = { lost: read(".fall-row.lost .fall-item"), kept: read(".fall-row.kept .fall-item"), coin: read(".fall-row.kept .res-coin"), bagAfter: bag.filter(Boolean).length };
      // The card itself, as a wipe shows it: a copy of the game's end card with its rows, held open.
      const card = document.querySelector(".run-end")!.cloneNode(true) as HTMLElement;
      card.id = "death-card";
      card.style.cssText = "display:flex;position:fixed;inset:0;z-index:99";
      card.querySelector(".run-end-title")!.textContent = "You died";
      card.querySelector(".run-end-title")!.className = "run-end-title lost";
      document.body.appendChild(card);
      return out;
    });
    expect(rows).toEqual({ lost: 2, kept: 1, coin: 1, bagAfter: 1 });
    await page.locator("#death-card .run-end-card").screenshot({ path: `test-results/death-card-${size.width}.png` });
  });
}
