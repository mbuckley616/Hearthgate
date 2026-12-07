import { ABILITIES, ABILITY_NAMES, STYLES, type AbilityKind, type Style } from '../config/tuning';
import { CATALOGUE, type Worn } from './catalogue';

/**
 * The four classes (`docs/progression.md`, "Classes"): a class is the set of weapons, off-hands and
 * armour a hero may wear. Underneath, the sim's three styles stay as they are. This is the classes
 * item's first part: the table and the rules a save, the server and the hero screen will share; the
 * class on the loadout, `readLoadout`'s wear rule and the class screen come next.
 */
export type HeroClass = 'knight' | 'sorceress' | 'ranger' | 'rogue';
export const HERO_CLASSES: readonly HeroClass[] = ['knight', 'sorceress', 'ranger', 'rogue'];
export const CLASS_NAMES: Record<HeroClass, string> = { knight: 'Knight', sorceress: 'Sorceress', ranger: 'Ranger', rogue: 'Rogue' };

/** Each class's weapons and off-hands, by catalogue shape (the Classes table). Arrows are the Ranger's ammo. */
const HELD: Record<HeroClass, readonly string[]> = {
  knight: ['sword', 'mace', 'axe', 'warhammer', 'squareShield', 'kiteshield'],
  sorceress: ['staff', 'wand', 'sceptre', 'tome', 'focusOrb'],
  ranger: ['shortbow', 'longbow', 'crossbow', 'buckler', 'arrows'],
  rogue: ['daggers', 'knives', 'parryingDagger', 'handCrossbow'],
};

/** Armour by its material's family: metal the Knight's, cloth the Sorceress's, hide the Ranger's and the Rogue's. */
const ARMOUR: Record<string, readonly HeroClass[]> = { metal: ['knight'], cloth: ['sorceress'], hide: ['ranger', 'rogue'] };

/** Worn by any class: a cape, an amulet, a ring. */
const ANY_SLOT = new Set(['cape', 'neck', 'ring']);

/** The classes that may wear a catalogue id; every class for an id the catalogue does not know (nothing to refuse it by). */
export function classesFor(id: string): readonly HeroClass[] {
  const e = CATALOGUE.get(id);
  if (!e || ANY_SLOT.has(e.slot)) return HERO_CLASSES;
  if (e.slot === 'weapon' || e.slot === 'shield' || e.slot === 'ammo') return HERO_CLASSES.filter((c) => HELD[c].includes(e.shape.id));
  return ARMOUR[e.material.family] ?? HERO_CLASSES;
}

/**
 * A henchman's kit (henchmen as classes): the three styles the Tavern's first hires were keyed by, which
 * an old save's `hench`, `hired` and `gear` still use (sword the Knight, bow the Ranger, staff the
 * Sorceress), and the Rogue, who fights in the sword's style with daggers. Keeping the old keys means an
 * old save's henchman XP is already its class's.
 */
export type HenchKit = Style | 'rogue';
export const HENCH_KITS: readonly HenchKit[] = ['sword', 'bow', 'staff', 'rogue'];
export const KIT_CLASS: Record<HenchKit, HeroClass> = { sword: 'knight', bow: 'ranger', staff: 'sorceress', rogue: 'rogue' };
/** The style a kit fights in underneath: the Rogue's daggers are the sword's. */
export const KIT_STYLE: Record<HenchKit, Style> = { sword: 'sword', bow: 'bow', staff: 'staff', rogue: 'sword' };

export function isHenchKit(v: unknown): v is HenchKit {
  return HENCH_KITS.includes(v as HenchKit);
}

/** A henchman's kit, from the hero it is: its class's when it has the Rogue's, else its style. */
export function kitOf(p: { style: Style; heroClass?: HeroClass }): HenchKit {
  return p.heroClass === 'rogue' ? 'rogue' : p.style;
}

export function canWear(cls: HeroClass, id: string): boolean {
  return classesFor(id).includes(cls);
}

/** The style a class fights in underneath, by the weapon in hand (the Rogue's daggers the sword's, knives the bow's). */
export const CLASS_STYLE: Record<Exclude<HeroClass, 'rogue'>, Style> = { knight: 'sword', ranger: 'bow', sorceress: 'staff' };

/**
 * The class an old save's screen opens on (the progression note, "An old save"): the Rogue when its
 * worn weapon is daggers or throwing knives, otherwise its highest weapon level's (sword to Knight, bow
 * to Ranger, staff to Sorceress); a tie goes to the worn weapon's style, then the table's order.
 */
export function classFromSave(weaponXp: Record<Style, number>, worn: Worn): HeroClass {
  const weapon = worn.weapon ? CATALOGUE.get(worn.weapon.id) : undefined;
  if (weapon && (weapon.shape.id === 'daggers' || weapon.shape.id === 'knives')) return 'rogue';
  const held = weapon?.shape.style;
  const best = Math.max(...STYLES.map((s) => weaponXp[s] ?? 0));
  const style = held && (weaponXp[held] ?? 0) >= best ? held : STYLES.find((s) => (weaponXp[s] ?? 0) >= best)!;
  return style === 'sword' ? 'knight' : style === 'bow' ? 'ranger' : 'sorceress';
}

/**
 * Class abilities (`docs/progression.md` 7): abilities belong to the class, not the style, so every
 * weapon a class may hold keeps its two. For the Knight, the Sorceress and the Ranger that is their
 * style's pair already; the Rogue's Shadowstep and Fan of Knives are its own, with daggers (the
 * sword's style) and knives (the bow's) alike.
 */
export const CLASS_ABILITIES: Record<HeroClass, readonly [AbilityKind, AbilityKind]> = {
  knight: ABILITIES.sword,
  sorceress: ABILITIES.staff,
  ranger: ABILITIES.bow,
  rogue: ['shadowstep', 'fanOfKnives'],
};

/** A hero's slots 1 and 2: their class's, or with no class (a henchman, a hero before the class screen) their style's. */
export function heroAbilities(p: { heroClass?: HeroClass; style: Style; slotted?: readonly string[] }): readonly [AbilityKind, AbilityKind] {
  if (!p.heroClass) return ABILITIES[p.style];
  // What the hero put on slots 1 and 2 (the cards item), checked by the server against what it knows.
  if (p.slotted) {
    const a = slotKind(p.slotted[0]!);
    const b = slotKind(p.slotted[1]!);
    if (a && b) return [a, b];
  }
  return CLASS_ABILITIES[p.heroClass];
}

/**
 * The ability each ability card turns (the "From" column: a specialization's version of the style's
 * Q or E, or its Crescendo, which takes the nearer of the two). A card slotted fires this until its
 * own effect is built; the effect then switches on the slotted card's id, not on a specialization.
 */
export const CARD_ABILITY_BASE: Readonly<Record<string, AbilityKind>> = {
  'knight.shield-rush': 'charge',
  'knight.consecrate': 'whirlwind',
  'knight.blazing-charge': 'charge',
  'knight.blade-storm': 'whirlwind',
  'knight.frost-charge': 'charge',
  'knight.judgement': 'whirlwind',
  'knight.blade-tempest': 'whirlwind',
  'sorceress.thorn-ring': 'frostRing',
  'sorceress.curse-ring': 'frostRing',
  'sorceress.grave-call': 'frostRing',
  'sorceress.wild-growth': 'blink',
  'sorceress.shadow-swap': 'blink',
  'sorceress.bone-step': 'blink',
  'sorceress.fire-step': 'blink',
  'sorceress.army-of-the-dead': 'frostRing',
  'sorceress.cataclysm': 'frostRing',
  'ranger.snare-trap': 'disengage',
  'ranger.bramble-rain': 'volley',
  'ranger.storm-volley': 'volley',
  'ranger.gale-step': 'disengage',
  'ranger.venom-volley': 'volley',
  'ranger.wildwood': 'volley',
  'ranger.stormcaller': 'volley',
  'rogue.smoke-bomb': 'disengage',
  'rogue.thousand-cuts': 'fanOfKnives',
};

/** The ability a slot entry fires: one of the class's own, or an ability card's base. */
export function slotKind(id: string): AbilityKind | undefined {
  return CARD_ABILITY_BASE[id] ?? (Object.hasOwn(ABILITY_NAMES, id) ? (id as AbilityKind) : undefined);
}


