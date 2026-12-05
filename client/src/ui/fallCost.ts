import type { GearItem } from '@hearthgate/shared/sim/catalogue';
import { LOCK_ICON, resourceIcon } from './costIcons';

/**
 * What a fall cost and what it kept (menus 9; the menus note's death card: "nothing on the card says so; the
 * player finds out in the village"): two short rows of icons under the title. Lost: the bag past its pocket,
 * the floor's carried finds, and the lumber and stone in the bag. Kept: the pocket, and the run's coin while
 * coin is safe. Plain markup, so a node check reads it (`tests/fall-cost.ts`).
 */
export interface FallCost {
  lost: GearItem[];
  lumber: number;
  stone: number;
  kept: GearItem[];
  coin: number;
}

export const emptyFall = (): FallCost => ({ lost: [], lumber: 0, stone: 0, kept: [], coin: 0 });

/** Items shown in a row before the rest are a count. */
export const FALL_ROW_ITEMS = 8;

/** A bag crossed through in ember: what the fall took. */
const LOST_ICON =
  '<svg class="fall-mark" viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><path d="M4 6 h8 l1 8 h-10 z" fill="#8a6a46" stroke="#4a3420"/><path d="M6 6 V4.5 a2 2 0 0 1 4 0 V6" fill="none" stroke="#4a3420" stroke-width="1.2"/><path d="M2 2 L14 14 M14 2 L2 14" stroke="#ff6a3a" stroke-width="2.2" stroke-linecap="round"/></svg>';

function itemsHtml(items: GearItem[], icon: (item: GearItem) => string | null): string {
  const shown = items.slice(0, FALL_ROW_ITEMS).map((i) => {
    const url = icon(i);
    return url ? `<img class="fall-item ${i.rarity}" src="${url}" alt="">` : `<span class="fall-item ${i.rarity}"></span>`;
  });
  const more = items.length - FALL_ROW_ITEMS;
  return shown.join('') + (more > 0 ? `<span class="fall-more">+${more}</span>` : '');
}

/** The two rows' markup; a row with nothing in it is left out, and nothing at all is the empty string. */
export function fallRowsHtml(cost: FallCost, icon: (item: GearItem) => string | null): string {
  const lost =
    itemsHtml(cost.lost, icon) +
    (cost.lumber > 0 ? `<span class="fall-res">${resourceIcon('lumber')}${cost.lumber}</span>` : '') +
    (cost.stone > 0 ? `<span class="fall-res">${resourceIcon('stone')}${cost.stone}</span>` : '');
  const kept = itemsHtml(cost.kept, icon) + (cost.coin > 0 ? `<span class="fall-res">${resourceIcon('coin')}${cost.coin}</span>` : '');
  return (
    (lost ? `<div class="fall-row lost" aria-label="Lost">${LOST_ICON}${lost}</div>` : '') +
    (kept ? `<div class="fall-row kept" aria-label="Kept"><span class="fall-mark">${LOCK_ICON}</span>${kept}</div>` : '')
  );
}
