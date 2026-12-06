import { CLASS_NAMES, canWear, classesFor, type HeroClass } from '@hearthgate/shared/sim/classes';
import type { GearItem } from '@hearthgate/shared/sim/catalogue';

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
