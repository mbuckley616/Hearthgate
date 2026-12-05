import type { Page } from "@playwright/test";

/**
 * The menus note's readable-size rule (`docs/menus.md`, item 3): every piece of text a player can see on the
 * page is at least 14 px on screen, a key glyph's letter at least 12. Lists what is under, one line each.
 *
 * Left out on purpose: the debug panel (a dev build's), the Talents and Champion tabs and their badges, Flow
 * and Focus (the progression note removes them whole), and the canvas's own drawing (not text in the page).
 */
export const SMALL_TEXT_SKIP = [
  ".lil-gui", ".debug-stats", ".slowmo-badge", ".hud-flow", ".hud-combo", ".hud-focus",
  ".talent", ".talent-head", ".talent-note", ".talent-respec", ".talent-armed", ".spec-pick", ".mastery-row",
  ".slot-bar", ".champion-status", ".hero-points", ".equip-tabs b",
];
export const GLYPH = "kbd, .glyph, .hud-ability-key";

export async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(
    ([skip, glyph]) => {
      const out: string[] = [];
      const seen = new Set<Element>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = (n.textContent ?? "").trim();
        const el = n.parentElement;
        if (!text || !el || seen.has(el)) continue;
        seen.add(el);
        if (el.closest(skip)) continue;
        if (el.closest("script, style, noscript")) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden") continue;
        let o = 1;
        for (let e: Element | null = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
        if (o < 0.05) continue;
        // SVG text is in user units: what counts is its size on screen.
        let px = parseFloat(cs.fontSize);
        if (el instanceof SVGGraphicsElement) px *= el.getScreenCTM()?.a ?? 1;
        else {
          // `zoom` (the Text size setting) scales what is drawn but not the computed size.
          for (let e: Element | null = el; e; e = e.parentElement) px *= Number((getComputedStyle(e) as any).zoom) || 1;
        }
        const floor = el.closest(glyph) ? 12 : 14;
        if (px + 0.01 < floor) {
          const cls = typeof el.className === "string" && el.className ? `.${el.className.trim().split(/\s+/).join(".")}` : "";
          out.push(`${el.tagName.toLowerCase()}${cls} ${px.toFixed(1)}px "${text.slice(0, 30)}"`);
        }
      }
      return out;
    },
    [SMALL_TEXT_SKIP.join(", "), GLYPH] as const,
  );
}
