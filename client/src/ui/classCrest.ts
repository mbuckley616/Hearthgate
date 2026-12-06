import { CLASS_NAMES, canWear, classesFor, type HeroClass } from '@hearthgate/shared/sim/classes';
import type { GearItem } from '@hearthgate/shared/sim/catalogue';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import type { Style } from '@hearthgate/shared/config/tuning';

/**
 * The crossed crest (the progression note, "What you cannot wear"): a piece the hero's class may not
 * wear is marked in the bag with a small crest of a class that may, crossed, top right, in that
 * class's cover colour, so it reads without hovering (rule 5). Nothing for a hero with no class yet,
 * or a piece the class may wear.
 */
export function crestFor(item: GearItem, cls: HeroClass | undefined): HeroClass | null {
  if (!cls || canWear(cls, item.id)) return null;
  return classesFor(item.id)[0] ?? null;
}

export function crestHtml(item: GearItem, cls: HeroClass | undefined): string {
  const owner = crestFor(item, cls);
  if (!owner) return '';
  return `<span class="gear-crest class-${owner}" aria-label="${CLASS_NAMES[owner]}'s: not for a ${CLASS_NAMES[cls!]}"></span>`;
}

/** The one line the hero screen gives a piece the class may not wear. */
export function crestLine(item: GearItem, cls: HeroClass | undefined): string {
  const owner = crestFor(item, cls);
  if (!owner) return '';
  const all = classesFor(item.id).map((c) => CLASS_NAMES[c]);
  return `A ${all.join(' or ')}'s: a ${CLASS_NAMES[cls!]} cannot wear it. Sell it, keep it in Marta's stash, or give it to a henchman who can.`;
}

/** A henchman's kit is its class until the henchmen-as-classes item gives them one of their own. */
const KIT_CLASS: Record<Style, HeroClass> = { sword: 'knight', bow: 'ranger', staff: 'sorceress' };

/** Whose class a frame or the portrait shows: a hero's chosen class, a henchman's kit; none before a pick. */
export function frameClass(p: PlayerState): HeroClass | null {
  if (p.henchman) return KIT_CLASS[p.style];
  return p.heroClass ?? null;
}

/**
 * The class crest on a portrait (the HUD item: the frames' class crests), uncrossed, in the class's
 * cover colour, so who is the Knight and who the Sorceress reads without words.
 */
export function classBadgeHtml(cls: HeroClass | null): string {
  if (!cls) return '';
  return `<span class="class-badge class-${cls}" role="img" aria-label="${CLASS_NAMES[cls]}"></span>`;
}
