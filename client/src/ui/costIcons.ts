/**
 * Costs as pictures (menus 4): lumber, stone and coin each a small icon with what is had over what is
 * needed, the short ones in ember, so a keeper's card and the village map say "not yet" without a sentence.
 * Plain strings and markup only, so a node check can read them (`tests/cost-icons.ts`).
 */

import { MATERIALS, type Cost, type Material } from '@hearthgate/shared/game/villageSave';

/** Lumber, stone and coin, and the towns' four materials (towns 2), which a price names only from tier III. */
export type Resource = 'lumber' | 'stone' | 'coin' | Material;
export type Amounts = Record<'lumber' | 'stone' | 'coin', number> & Partial<Record<Material, number>>;

export const RESOURCES: readonly Resource[] = ['lumber', 'stone', ...MATERIALS, 'coin'];

const amount = (a: Amounts, r: Resource): number => a[r] ?? 0;

/** A building's price as the icons read it: its materials beside lumber, stone and coin. */
export const amountsOf = (c: Cost): Amounts => ({ lumber: c.lumber, stone: c.stone, coin: c.coin, ...c.materials });

/** Each drawn on a 16-unit box in its own colours, so it reads on the dark card and the map alike. */
const ICON: Record<Resource, string> = {
  lumber:
    '<rect x="1" y="5" width="13" height="6" rx="3" fill="#a06a3a" stroke="#5c3a1c"/><ellipse cx="13" cy="8" rx="2" ry="3" fill="#e0b27a" stroke="#5c3a1c"/><circle cx="13" cy="8" r="0.9" fill="#a06a3a"/>',
  stone:
    '<path d="M2 12 L4 5 L10 3 L14 7 L13 13 Z" fill="#9a97a8" stroke="#4d4a58"/><path d="M4 5 L9 8 L14 7 M9 8 L8 13" fill="none" stroke="#6b687a"/>',
  coin: '<circle cx="8" cy="8" r="6" fill="#f2c14e" stroke="#8a6414"/><circle cx="8" cy="8" r="3.6" fill="none" stroke="#b8871f"/>',
  // The four materials, each its town's colour: a pale ingot, a red-cored log, a glowing ore, a blue shard.
  graveSilver: '<path d="M2 11 L4 6 L13 6 L15 11 Z" fill="#c9ccd6" stroke="#5d6170"/><path d="M4 6 L5 4 L12 4 L13 6" fill="#e8eaf0" stroke="#5d6170"/>',
  heartwood: '<rect x="1" y="5" width="13" height="6" rx="3" fill="#5a1a2a" stroke="#2a0a12"/><ellipse cx="13" cy="8" rx="2" ry="3" fill="#e8c060" stroke="#2a0a12"/><circle cx="13" cy="8" r="0.9" fill="#a02a3a"/>',
  emberOre: '<path d="M2 12 L4 5 L10 3 L14 7 L13 13 Z" fill="#4a3530" stroke="#22140f"/><path d="M5 7 L8 9 M9 5 L11 8 M7 11 L10 11" stroke="#ff8a2a" stroke-width="1.4"/>',
  rimeCrystal: '<path d="M8 1 L12 6 L10 15 L6 15 L4 6 Z" fill="#9fd8f4" stroke="#2f6f96"/><path d="M8 1 L8 15 M4 6 L12 6" fill="none" stroke="#e0f4ff" stroke-width="0.8"/>',
};

/** What a resource is called, for a screen reader's label. */
const LABEL: Record<Resource, string> = { lumber: 'lumber', stone: 'stone', coin: 'coin', graveSilver: 'grave silver', heartwood: 'heartwood', emberOre: 'ember ore', rimeCrystal: 'rime crystal' };

/** The lock on a choice that cannot be taken yet. */
export const LOCK_ICON =
  '<svg class="lock-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 7 V5 a3 3 0 0 1 6 0 V7" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3.5" y="7" width="9" height="7" rx="1.2" fill="currentColor"/></svg>';

export function resourceIcon(r: Resource): string {
  return `<svg class="res-icon res-${r}" viewBox="0 0 16 16" width="18" height="18" role="img" aria-label="${LABEL[r]}">${ICON[r]}</svg>`;
}

/** What each resource is short by (0 when there is enough). */
export function shortBy(need: Amounts, have: Amounts): Amounts {
  const out: Amounts = { lumber: Math.max(0, need.lumber - have.lumber), stone: Math.max(0, need.stone - have.stone), coin: Math.max(0, need.coin - have.coin) };
  for (const m of MATERIALS) if (amount(need, m) > 0) out[m] = Math.max(0, amount(need, m) - amount(have, m));
  return out;
}

export const canPay = (need: Amounts, have: Amounts) => RESOURCES.every((r) => amount(have, r) >= amount(need, r));

/**
 * A cost as a row of icons: with `have`, each reads "have/need" and is marked short or ok; without, the need
 * alone (a later tier's price). A resource the cost does not ask for is left out.
 */
export function costRow(need: Amounts, have?: Amounts): string {
  const parts = RESOURCES.filter((r) => amount(need, r) > 0).map((r) => {
    const state = have ? (amount(have, r) >= amount(need, r) ? ' ok' : ' short') : '';
    const shown = have ? `<span class="have">${amount(have, r)}</span>/${amount(need, r)}` : `${amount(need, r)}`;
    return `<span class="cost-part${state}" data-res="${r}">${resourceIcon(r)}<span class="amount">${shown}</span></span>`;
  });
  return `<span class="cost-row">${parts.join('')}</span>`;
}
