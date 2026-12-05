import type { Page } from "@playwright/test";

/**
 * Text blocks over `max` lines inside `root` (menus 5's gate): every block-level element with words of its
 * own, its lines counted from where its text's boxes sit, so a paragraph that wraps to three lines is listed
 * and a column of short words is not.
 */
export function longText(page: Page, root: string, max = 2): Promise<string[]> {
  return page.evaluate(
    ([root, max]) => {
      const out: string[] = [];
      for (const scope of document.querySelectorAll<HTMLElement>(root as string)) {
        if (!scope.offsetParent && getComputedStyle(scope).position !== "fixed") continue;
        for (const el of [scope, ...scope.querySelectorAll<HTMLElement>("*")]) {
          const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
          if (!own) continue;
          const cs = getComputedStyle(el);
          // Inline words are counted with their block; a flex or grid box's own words sit among its items.
          if (!["block", "inline-block", "list-item", "table-cell"].includes(cs.display)) continue;
          if (cs.visibility === "hidden" || el.getClientRects().length === 0) continue;
          const range = document.createRange();
          range.selectNodeContents(el);
          const tops = new Set<number>();
          for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.bottom / 6));
          // Neighbouring buckets are one line (a glyph or an icon sitting a little lower).
          const lines = [...tops].sort((a, b) => a - b).filter((t, i, a) => i === 0 || t - a[i - 1] > 1).length;
          if (lines > (max as number)) out.push(`${lines} lines: ${el.textContent!.trim().slice(0, 80)}`);
        }
      }
      return out;
    },
    [root, max] as const,
  );
}
