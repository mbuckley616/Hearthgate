/**
 * Costs as pictures (menus 4): lumber, stone and coin each a small icon with what is had over what is
 * needed, the short ones in ember, so a keeper's card and the village map say "not yet" without a sentence.
 * Plain strings and markup only, so a node check can read them (`tests/cost-icons.ts`).
 */

export type Resource = 'lumber' | 'stone' | 'coin';
export type Amounts = Record<Resource, number>;

export const RESOURCES: readonly Resource[] = ['lumber', 'stone', 'coin'];

/** Each drawn on a 16-unit box in its own colours, so it reads on the dark card and the map alike. */
const ICON: Record<Resource, string> = {
  lumber:
    '<rect x="1" y="5" width="13" height="6" rx="3" fill="#a06a3a" stroke="#5c3a1c"/><ellipse cx="13" cy="8" rx="2" ry="3" fill="#e0b27a" stroke="#5c3a1c"/><circle cx="13" cy="8" r="0.9" fill="#a06a3a"/>',
  stone:
    '<path d="M2 12 L4 5 L10 3 L14 7 L13 13 Z" fill="#9a97a8" stroke="#4d4a58"/><path d="M4 5 L9 8 L14 7 M9 8 L8 13" fill="none" stroke="#6b687a"/>',
  coin: '<circle cx="8" cy="8" r="6" fill="#f2c14e" stroke="#8a6414"/><circle cx="8" cy="8" r="3.6" fill="none" stroke="#b8871f"/>',
};

/** The lock on a choice that cannot be taken yet. */
export const LOCK_ICON =
  '<svg class="lock-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3.5" y="7" width="9" height="7" rx="1.2" fill="currentColor"/></svg>';

export function resourceIcon(r: Resource): string {
  return `<svg class="res-icon res-${r}" viewBox="0 0 16 16" width="18" height="18" role="img" aria-label="${r}">${ICON[r]}</svg>`;
}

/** What each resource is short by (0 when there is enough). */
export function shortBy(need: Amounts, have: Amounts): Amounts {
  return { lumber: Math.max(0, need.lumber - have.lumber), stone: Math.max(0, need.stone - have.stone), coin: Math.max(0, need.coin - have.coin) };
}

export const canPay = (need: Amounts, have: Amounts) => RESOURCES.every((r) => have[r] >= need[r]);

/**
 * A cost as a row of icons: with `have`, each reads "have/need" and is marked short or ok; without, the need
 * alone (a later tier's price). A resource the cost does not ask for is left out.
 */
export function costRow(need: Amounts, have?: Amounts): string {
  const parts = RESOURCES.filter((r) => need[r] > 0).map((r) => {
    const state = have ? (have[r] >= need[r] ? ' ok' : ' short') : '';
    const amount = have ? `<span class="have">${have[r]}</span>/${need[r]}` : `${need[r]}`;
    return `<span class="cost-part${state}" data-res="${r}">${resourceIcon(r)}<span class="amount">${amount}</span></span>`;
  });
  return `<span class="cost-row">${parts.join('')}</span>`;
}
