import { entryOf, type GearItem, type Worn } from '@hearthgate/shared/sim/catalogue';

/**
 * Better or worse at a glance (menus 4): an item against what is worn in its slot, so a player reads an
 * arrow instead of two lines of numbers. Tier decides (bronze under steel), rarity breaks a tie. A weapon
 * of another style is another way to fight, not better or worse, so it gets no arrow; an empty slot is
 * always bettered. Plain functions and markup, so a node check can read them (`tests/gear-compare.ts`).
 */
export type Verdict = 'up' | 'down' | null;

const RARITY_RANK = { common: 0, rare: 1 } as const;

export function compareToWorn(item: GearItem, worn: Worn): Verdict {
  if (Object.values(worn).some((w) => w?.uid === item.uid && item.uid !== '')) return null;
  const e = entryOf(item);
  const on = worn[e.slot];
  if (!on) return 'up';
  const o = entryOf(on);
  if (e.slot === 'weapon' && e.shape.style !== o.shape.style) return null;
  if (e.slot === 'shield' && e.shape.offhand !== o.shape.offhand) return null;
  const d = e.tier - o.tier || RARITY_RANK[item.rarity] - RARITY_RANK[on.rarity];
  return d > 0 ? 'up' : d < 0 ? 'down' : null;
}

const ARROW = {
  up: '<svg viewBox="0 0 12 12" width="16" height="16"><path d="M6 1 L11 7 H8 V11 H4 V7 H1 Z" fill="#7fe07a" stroke="#1d3a1a" stroke-width="0.8"/></svg>',
  down: '<svg viewBox="0 0 12 12" width="16" height="16"><path d="M6 11 L11 5 H8 V1 H4 V5 H1 Z" fill="#ff7a5c" stroke="#4a1a10" stroke-width="0.8"/></svg>',
};

/** The arrow in a cell's corner, or nothing. */
export function compareMark(v: Verdict): string {
  return v ? `<span class="gear-cmp ${v}" aria-label="${v === 'up' ? 'better than worn' : 'worse than worn'}">${ARROW[v]}</span>` : '';
}

/** A rare's gem in the other corner (menus 4): rarity as a shape as well as the border's colour. */
export function rarityGem(item: GearItem): string {
  return item.rarity === 'rare'
    ? '<span class="gear-gem rare" aria-label="rare"><svg viewBox="0 0 12 12" width="14" height="14"><path d="M6 1 L11 6 L6 11 L1 6 Z" fill="#c78bff" stroke="#3a1f5c" stroke-width="0.8"/><path d="M6 1 L8 6 L6 11 M1 6 H11" fill="none" stroke="#efdcff" stroke-width="0.5"/></svg></span>'
    : '';
}

/** Both marks for an item's cell, against the given wearer's gear. */
export function gearMarks(item: GearItem, worn: Worn): string {
  return compareMark(compareToWorn(item, worn)) + rarityGem(item);
}
