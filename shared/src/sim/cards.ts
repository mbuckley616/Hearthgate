import { OFFHAND_ABILITY, type AbilityKind } from '../config/tuning';
import { CLASS_ABILITIES, type HeroClass } from './classes';
export { CARD_ABILITY_BASE, slotKind } from './classes';

/**
 * The cards (`docs/progression.md`, "The cards"): what a hero learns at the set levels, from their
 * class's list and the shared one. This is the cards item's first part, the table and the rule for
 * what a choice offers; the card screen, the list and its slots, and each card's effect come next.
 * Plain data and pure functions, so the host and the browser offer the same cards.
 */
export type CardKind = 'ability' | 'upgrade' | 'passive' | 'move' | 'attunement';

export interface Card {
  id: string;
  /** A class's card, or the shared list's. */
  owner: HeroClass | 'shared';
  /** The level it is first offered at. */
  level: number;
  name: string;
  kind: CardKind;
  /** One line, no numbers (the note: "nothing to read twice"). */
  text: string;
  /**
   * An upgrade waits for what it makes better: another card's id, or an ability the class has
   * without a card (its two, or an off-hand's it may wear).
   */
  needs?: string;
  /** Left out until its world exists (Glide waited for floors with height until Session 465). */
  later?: boolean;
}

export const CARDS: readonly Card[] = [
  // Shared by every class
  { id: 'shared.full-chain', owner: 'shared', level: 2, name: 'Full Chain', kind: 'passive', text: 'Your weapon\'s chain of attacks gains its last, strongest step.' },
  { id: 'shared.double-jump', owner: 'shared', level: 6, name: 'Double Jump', kind: 'move', text: 'Jump again in the air.' },
  { id: 'shared.fleet', owner: 'shared', level: 10, name: 'Fleet', kind: 'passive', text: 'You run faster.' },
  { id: 'shared.glide', owner: 'shared', level: 15, name: 'Glide', kind: 'move', text: 'Hold Jump in the air to glide.' },
  { id: 'shared.second-wind', owner: 'shared', level: 20, name: 'Second Wind', kind: 'passive', text: 'Once a fight, dodge even with no stamina left.' },
  { id: 'shared.deep-belt', owner: 'shared', level: 30, name: 'Deep Belt', kind: 'passive', text: 'Carry one more red and one more blue potion.' },
  // Knight
  { id: 'knight.shield-rush', owner: 'knight', level: 2, name: 'Shield Rush', kind: 'ability', text: 'Charge into an enemy and it turns on you.' },
  { id: 'knight.consecrate', owner: 'knight', level: 4, name: 'Consecrate', kind: 'ability', text: 'Spin, and leave a holy ring where friends inside take less harm.' },
  { id: 'knight.blazing-charge', owner: 'knight', level: 4, name: 'Blazing Charge', kind: 'ability', text: 'Charge, and leave a trail of fire behind you.' },
  { id: 'knight.bulwark', owner: 'knight', level: 6, name: 'Bulwark', kind: 'passive', text: 'Your block holds against heavy blows.' },
  { id: 'knight.blade-storm', owner: 'knight', level: 8, name: 'Blade Storm', kind: 'ability', text: 'Spin, and drag small enemies in to you.' },
  { id: 'knight.spectral-blades', owner: 'knight', level: 8, name: 'Spectral Blades', kind: 'passive', text: 'Your spins conjure two blades that circle you.' },
  { id: 'knight.mercy', owner: 'knight', level: 10, name: 'Mercy', kind: 'passive', text: 'A perfectly timed block heals you.' },
  { id: 'knight.shield-slam', owner: 'knight', level: 15, name: 'Shield Slam', kind: 'upgrade', text: 'Shield Bash knocks down every enemy in front of you.', needs: 'bash' },
  { id: 'knight.wide-rush', owner: 'knight', level: 20, name: 'Wide Rush', kind: 'upgrade', text: 'Shield Rush turns every enemy near the one you hit.', needs: 'knight.shield-rush' },
  { id: 'knight.hallowed-ground', owner: 'knight', level: 25, name: 'Hallowed Ground', kind: 'upgrade', text: 'Consecrate\'s ring is wider and lasts longer.', needs: 'knight.consecrate' },
  { id: 'knight.third-blade', owner: 'knight', level: 25, name: 'Third Blade', kind: 'upgrade', text: 'Your spins conjure a third blade.', needs: 'knight.spectral-blades' },
  { id: 'knight.lingering-flame', owner: 'knight', level: 30, name: 'Lingering Flame', kind: 'upgrade', text: 'Blazing Charge\'s trail is wider and burns longer.', needs: 'knight.blazing-charge' },
  { id: 'knight.rallying-light', owner: 'knight', level: 35, name: 'Rallying Light', kind: 'upgrade', text: 'A perfect block heals friends near you too.', needs: 'knight.mercy' },
  { id: 'knight.eye-of-the-storm', owner: 'knight', level: 35, name: 'Eye of the Storm', kind: 'upgrade', text: 'Blade Storm drags enemies in from further away.', needs: 'knight.blade-storm' },
  { id: 'knight.frost-charge', owner: 'knight', level: 40, name: 'Frost Charge', kind: 'ability', text: 'Charge, and leave a trail of frost that chills.' },
  { id: 'knight.long-grudge', owner: 'knight', level: 40, name: 'Long Grudge', kind: 'upgrade', text: 'Enemies you turn on you stay turned longer.', needs: 'knight.shield-rush' },
  { id: 'knight.oath-of-mercy', owner: 'knight', level: 45, name: 'Oath of Mercy', kind: 'upgrade', text: 'Your healing blocks heal twice as much.', needs: 'knight.mercy' },
  { id: 'knight.keen-edges', owner: 'knight', level: 45, name: 'Keen Edges', kind: 'upgrade', text: 'Your spinning blades hit harder.', needs: 'knight.spectral-blades' },
  { id: 'knight.judgement', owner: 'knight', level: 50, name: 'Judgement', kind: 'ability', text: 'Hallow the ground around you and turn every enemy on it to face you.' },
  { id: 'knight.blade-tempest', owner: 'knight', level: 50, name: 'Blade Tempest', kind: 'ability', text: 'Your blades strike everything around you at once, and the ground burns.' },
  // Sorceress
  { id: 'sorceress.thorn-ring', owner: 'sorceress', level: 2, name: 'Thorn Ring', kind: 'ability', text: 'A ring of thorns that roots enemies where they stand.' },
  { id: 'sorceress.curse-ring', owner: 'sorceress', level: 4, name: 'Curse Ring', kind: 'ability', text: 'A ring that hexes; everyone hits hexed enemies harder.' },
  { id: 'sorceress.grave-call', owner: 'sorceress', level: 4, name: 'Grave Call', kind: 'ability', text: 'Raise a skeleton to fight beside you.' },
  { id: 'sorceress.fire-bolts', owner: 'sorceress', level: 6, name: 'Fire Bolts', kind: 'attunement', text: 'Your bolts burst in flame.' },
  { id: 'sorceress.wild-growth', owner: 'sorceress', level: 8, name: 'Wild Growth', kind: 'ability', text: 'Blink away and leave a grove that heals you while you stand in it.' },
  { id: 'sorceress.shadow-swap', owner: 'sorceress', level: 8, name: 'Shadow Swap', kind: 'ability', text: 'Trade places with the enemy you target.' },
  { id: 'sorceress.frost-bolts', owner: 'sorceress', level: 10, name: 'Frost Bolts', kind: 'attunement', text: 'Your bolts chill, then freeze.' },
  { id: 'sorceress.bone-step', owner: 'sorceress', level: 15, name: 'Bone Step', kind: 'ability', text: 'Blink, and leave a skeleton where you stood.' },
  { id: 'sorceress.bloom', owner: 'sorceress', level: 20, name: 'Bloom', kind: 'passive', text: 'Your bolts heal you a little as they land.' },
  { id: 'sorceress.legion', owner: 'sorceress', level: 25, name: 'Legion', kind: 'upgrade', text: 'Your skeletons stay longer, and one more may stand at once.', needs: 'sorceress.grave-call' },
  { id: 'sorceress.leech', owner: 'sorceress', level: 25, name: 'Leech', kind: 'upgrade', text: 'Your hits on hexed enemies heal you.', needs: 'sorceress.curse-ring' },
  { id: 'sorceress.fire-step', owner: 'sorceress', level: 30, name: 'Fire Step', kind: 'ability', text: 'Blink, and leave a trail of fire behind you.' },
  { id: 'sorceress.storm-bolts', owner: 'sorceress', level: 35, name: 'Storm Bolts', kind: 'attunement', text: 'Your bolts knock enemies back and leap to the next one.' },
  { id: 'sorceress.strangling-thorns', owner: 'sorceress', level: 35, name: 'Strangling Thorns', kind: 'upgrade', text: 'Thorn Ring holds longer.', needs: 'sorceress.thorn-ring' },
  { id: 'sorceress.stone-bolts', owner: 'sorceress', level: 40, name: 'Stone Bolts', kind: 'attunement', text: 'Your bolts stagger.' },
  { id: 'sorceress.corpse-burst', owner: 'sorceress', level: 40, name: 'Corpse Burst', kind: 'upgrade', text: 'Your skeletons burst in shadow as they fall.', needs: 'sorceress.grave-call' },
  { id: 'sorceress.lifespring', owner: 'sorceress', level: 45, name: 'Lifespring', kind: 'upgrade', text: 'Your groves are wider and heal faster.', needs: 'sorceress.wild-growth' },
  { id: 'sorceress.binding-swap', owner: 'sorceress', level: 45, name: 'Binding Swap', kind: 'upgrade', text: 'Shadow Swap hexes the enemy you trade places with.', needs: 'sorceress.shadow-swap' },
  { id: 'sorceress.army-of-the-dead', owner: 'sorceress', level: 50, name: 'Army of the Dead', kind: 'ability', text: 'Raise a whole legion of skeletons around you.' },
  { id: 'sorceress.cataclysm', owner: 'sorceress', level: 50, name: 'Cataclysm', kind: 'ability', text: 'A burst of your bolts\' element all around you.' },
  // Ranger
  { id: 'ranger.snare-trap', owner: 'ranger', level: 2, name: 'Snare Trap', kind: 'ability', text: 'Leap back and leave a trap where you stood.' },
  { id: 'ranger.bramble-rain', owner: 'ranger', level: 4, name: 'Bramble Rain', kind: 'ability', text: 'A volley that seeds brambles that root.' },
  { id: 'ranger.storm-volley', owner: 'ranger', level: 4, name: 'Storm Volley', kind: 'ability', text: 'A volley whose arrows chain lightning to one more enemy.' },
  { id: 'ranger.thornshot', owner: 'ranger', level: 6, name: 'Thornshot', kind: 'passive', text: 'Your charged shots root small enemies and slow big ones.' },
  { id: 'ranger.gale-step', owner: 'ranger', level: 8, name: 'Gale Step', kind: 'ability', text: 'Leap back twice in a row; the second is a full dodge.' },
  { id: 'ranger.marked', owner: 'ranger', level: 8, name: 'Marked', kind: 'passive', text: 'Your shots mark enemies, and the whole party hits marked enemies harder.' },
  { id: 'ranger.venom-volley', owner: 'ranger', level: 10, name: 'Venom Volley', kind: 'ability', text: 'A volley that poisons; every arrow that lands adds to it.' },
  { id: 'ranger.iron-jaws', owner: 'ranger', level: 15, name: 'Iron Jaws', kind: 'upgrade', text: 'Your snare holds longer, and two can wait at once.', needs: 'ranger.snare-trap' },
  { id: 'ranger.deep-roots', owner: 'ranger', level: 20, name: 'Deep Roots', kind: 'upgrade', text: 'Thornshot roots longer.', needs: 'ranger.thornshot' },
  { id: 'ranger.thicket', owner: 'ranger', level: 25, name: 'Thicket', kind: 'upgrade', text: 'Bramble Rain\'s patch is wider and lasts longer.', needs: 'ranger.bramble-rain' },
  { id: 'ranger.forked-lightning', owner: 'ranger', level: 25, name: 'Forked Lightning', kind: 'upgrade', text: 'Storm Volley\'s lightning leaps further, to two more enemies.', needs: 'ranger.storm-volley' },
  { id: 'ranger.exposed', owner: 'ranger', level: 30, name: 'Exposed', kind: 'upgrade', text: 'Party hits on your marks land harder still.', needs: 'ranger.marked' },
  { id: 'ranger.tailwind', owner: 'ranger', level: 35, name: 'Tailwind', kind: 'upgrade', text: 'Gale Step\'s second leap waits longer for you.', needs: 'ranger.gale-step' },
  { id: 'ranger.grasping-thorns', owner: 'ranger', level: 35, name: 'Grasping Thorns', kind: 'upgrade', text: 'Thornshot roots every enemy but a boss.', needs: 'ranger.thornshot' },
  { id: 'ranger.steady-guard', owner: 'ranger', level: 40, name: 'Steady Guard', kind: 'upgrade', text: 'Deflect holds a moment longer.', needs: 'deflect' },
  { id: 'ranger.quick-draw', owner: 'ranger', level: 40, name: 'Quick Draw', kind: 'passive', text: 'Your charged shots are ready sooner.' },
  { id: 'ranger.lingering-venom', owner: 'ranger', level: 45, name: 'Lingering Venom', kind: 'upgrade', text: 'Your venom lasts longer and builds higher.', needs: 'ranger.venom-volley' },
  { id: 'ranger.toxic-bite', owner: 'ranger', level: 45, name: 'Toxic Bite', kind: 'upgrade', text: 'Your venom bites harder.', needs: 'ranger.venom-volley' },
  { id: 'ranger.wildwood', owner: 'ranger', level: 50, name: 'Wildwood', kind: 'ability', text: 'Brambles burst from the ground all around you.' },
  { id: 'ranger.stormcaller', owner: 'ranger', level: 50, name: 'Stormcaller', kind: 'ability', text: 'Mark every enemy near you at once.' },
  // Rogue
  { id: 'rogue.from-the-shadows', owner: 'rogue', level: 2, name: 'From the Shadows', kind: 'passive', text: 'Dodge through an enemy and your next hit lands from behind, hard.' },
  { id: 'rogue.smoke-bomb', owner: 'rogue', level: 4, name: 'Smoke Bomb', kind: 'ability', text: 'Drop smoke and vanish from sight for a moment.' },
  { id: 'rogue.venom-blades', owner: 'rogue', level: 4, name: 'Venom Blades', kind: 'passive', text: 'Your daggers and knives poison; every hit adds to it.' },
  { id: 'rogue.deadeye', owner: 'rogue', level: 6, name: 'Deadeye', kind: 'passive', text: 'A knife thrown into an enemy\'s back always lands a critical hit.' },
  { id: 'rogue.long-shadow', owner: 'rogue', level: 8, name: 'Long Shadow', kind: 'upgrade', text: 'Shadowstep reaches an enemy further away.', needs: 'shadowstep' },
  { id: 'rogue.knife-storm', owner: 'rogue', level: 8, name: 'Knife Storm', kind: 'upgrade', text: 'Fan of Knives throws twice as many.', needs: 'fanOfKnives' },
  { id: 'rogue.vanishing-step', owner: 'rogue', level: 10, name: 'Vanishing Step', kind: 'upgrade', text: 'Shadowstep readies From the Shadows.', needs: 'shadowstep' },
  { id: 'rogue.thick-smoke', owner: 'rogue', level: 15, name: 'Thick Smoke', kind: 'upgrade', text: 'Smoke Bomb hides you longer.', needs: 'rogue.smoke-bomb' },
  { id: 'rogue.patient-blade', owner: 'rogue', level: 20, name: 'Patient Blade', kind: 'upgrade', text: 'From the Shadows waits longer for your next hit.', needs: 'rogue.from-the-shadows' },
  { id: 'rogue.honed-knives', owner: 'rogue', level: 25, name: 'Honed Knives', kind: 'upgrade', text: 'Fan of Knives hits twice as hard.', needs: 'fanOfKnives' },
  { id: 'rogue.cold-eye', owner: 'rogue', level: 25, name: 'Cold Eye', kind: 'upgrade', text: 'Deadeye counts any knife that lands in an enemy\'s back half.', needs: 'rogue.deadeye' },
  { id: 'rogue.lingering-venom', owner: 'rogue', level: 30, name: 'Lingering Venom', kind: 'upgrade', text: 'Your venom lasts longer and builds higher.', needs: 'rogue.venom-blades' },
  { id: 'rogue.deep-cut', owner: 'rogue', level: 35, name: 'Deep Cut', kind: 'upgrade', text: 'From the Shadows hits far harder.', needs: 'rogue.from-the-shadows' },
  { id: 'rogue.triple-shot', owner: 'rogue', level: 35, name: 'Triple Shot', kind: 'upgrade', text: 'Quick Shot fires three bolts.', needs: 'quickShot' },
  { id: 'rogue.toxic-bite', owner: 'rogue', level: 40, name: 'Toxic Bite', kind: 'upgrade', text: 'Your venom bites harder.', needs: 'rogue.venom-blades' },
  { id: 'rogue.killing-blow', owner: 'rogue', level: 40, name: 'Killing Blow', kind: 'upgrade', text: 'Deadeye hits far harder.', needs: 'rogue.deadeye' },
  { id: 'rogue.quick-riposte', owner: 'rogue', level: 45, name: 'Quick Riposte', kind: 'upgrade', text: 'Riposte comes back sooner.', needs: 'riposte' },
  { id: 'rogue.smoke-step', owner: 'rogue', level: 45, name: 'Smoke Step', kind: 'upgrade', text: 'Smoke Bomb readies From the Shadows.', needs: 'rogue.smoke-bomb' },
  { id: 'rogue.thousand-cuts', owner: 'rogue', level: 50, name: 'Thousand Cuts', kind: 'ability', text: 'A storm of knives all around you, and your next hit lands from behind.' },
  { id: 'rogue.vanish', owner: 'rogue', level: 50, name: 'Vanish', kind: 'passive', text: 'Every dodge leaves a puff of smoke that hides you for a moment.' },
];

const BY_ID = new Map(CARDS.map((c) => [c.id, c]));
export function cardById(id: string): Card | undefined {
  return BY_ID.get(id);
}

/** Levels with a choice: 2, 4, 6, 8, 10, then every 5 to the cap (13 to 50). */
export function isChoiceLevel(level: number): boolean {
  return level === 2 || level === 4 || level === 6 || level === 8 || (level >= 10 && level % 5 === 0);
}

export function choiceLevels(maxLevel: number): number[] {
  const out: number[] = [];
  for (let l = 2; l <= maxLevel; l++) if (isChoiceLevel(l)) out.push(l);
  return out;
}

/** What a class has without a card: its two, and every off-hand ability it may wear. */
const CLASS_OFFHANDS: Record<HeroClass, readonly AbilityKind[]> = {
  knight: [OFFHAND_ABILITY.shield],
  sorceress: [OFFHAND_ABILITY.tome, OFFHAND_ABILITY.focusOrb],
  ranger: [OFFHAND_ABILITY.buckler],
  rogue: [OFFHAND_ABILITY.parryingDagger, OFFHAND_ABILITY.handCrossbow],
};

export function knownWithoutCards(cls: HeroClass): readonly string[] {
  return [...CLASS_ABILITIES[cls], ...CLASS_OFFHANDS[cls]];
}

/** The most a choice shows. */
export const CARDS_A_CHOICE = 3;

/**
 * The cards a choice at `level` offers a hero of `cls` who has `learned` these: the class's and the
 * shared list's, none learned, none waiting on what the hero does not know, none left for later;
 * the cards new since the last choice first, then the oldest left over, three at most.
 */
export function cardsOffered(cls: HeroClass, level: number, learned: readonly string[]): Card[] {
  const known = new Set([...knownWithoutCards(cls), ...learned]);
  const previous = choiceLevels(level - 1).pop() ?? 0;
  const open = CARDS.filter(
    (c) => (c.owner === cls || c.owner === 'shared') && !c.later && c.level <= level && !known.has(c.id) && (!c.needs || known.has(c.needs)),
  );
  const fresh = open.filter((c) => c.level > previous);
  const left = open.filter((c) => c.level <= previous).sort((a, b) => a.level - b.level);
  return [...fresh, ...left].slice(0, CARDS_A_CHOICE);
}

/**
 * Why a hero of `cls` at `level` could not have learned `cards`, or null: a card that is not theirs
 * or not yet offered at their level, one twice, more than their choices so far, or an upgrade
 * without what it needs. The server applies it to a loadout as it applies `boardProblem` to a board.
 */
export function cardsProblem(cls: HeroClass, level: number, cards: readonly string[]): string | null {
  if (cards.length > choiceLevels(level).length) return 'more cards than choices';
  const known = new Set([...knownWithoutCards(cls), ...cards]);
  const seen = new Set<string>();
  for (const id of cards) {
    const c = cardById(id);
    if (!c || c.later) return `${id} is no card`;
    if (c.owner !== cls && c.owner !== 'shared') return `${id} is another class's`;
    if (c.level > level) return `${id} opens at level ${c.level}`;
    if (seen.has(id)) return `${id} twice`;
    seen.add(id);
    if (c.needs && !known.has(c.needs)) return `${id} needs ${c.needs}`;
  }
  return null;
}

/** The cards of `cards` a hero of `cls` at `level` may keep, in order: what an edited or outgrown save keeps. */
export function keepableCards(cls: HeroClass, level: number, cards: readonly string[]): string[] {
  const kept: string[] = [];
  for (const id of cards) if (!cardsProblem(cls, level, [...kept, id])) kept.push(id);
  // An upgrade read before what it needs is dropped above; a second pass picks it up once that is kept.
  for (const id of cards) if (!kept.includes(id) && !cardsProblem(cls, level, [...kept, id])) kept.push(id);
  return kept;
}

/** A choice the hero has yet to make: the level it belongs to and the cards it offers. */
export interface PendingChoice {
  level: number;
  cards: Card[];
}

/**
 * The first choice a hero of `cls` at `level` has not made, or null: each card learned is one choice
 * made, so a hero with fewer cards than choice levels reached has one waiting, offered as at its own
 * level (an old save at 20 with none walks them from 2, one at a time). A choice with nothing left to
 * offer is no choice. Pure, so the card screen and any later host check agree.
 */
export function nextChoice(cls: HeroClass, level: number, learned: readonly string[]): PendingChoice | null {
  const at = choiceLevels(level)[learned.length];
  if (at === undefined) return null;
  const cards = cardsOffered(cls, at, learned);
  return cards.length > 0 ? { level: at, cards } : null;
}

/** What a hero of `cls` may put on slot 1 or 2: the class's two, then each ability card learned, in order. */
export function slottable(cls: HeroClass, learned: readonly string[]): string[] {
  return [...CLASS_ABILITIES[cls], ...learned.filter((id) => cardById(id)?.kind === 'ability')];
}

/** Slots 1 and 2 as a hero of `cls` has them with nothing chosen: the class's two. */
export function defaultSlots(cls: HeroClass): [string, string] {
  return [...CLASS_ABILITIES[cls]];
}

/**
 * Why `slots` could not be on slots 1 and 2 for a hero of `cls` who learned `learned`, or null: two
 * entries, different, each one it has (`slottable`). The server applies it to a loadout.
 */
export function slotsProblem(cls: HeroClass, learned: readonly string[], slots: readonly string[]): string | null {
  if (slots.length !== 2) return 'two slots';
  if (slots[0] === slots[1]) return `${slots[0]} twice`;
  const have = slottable(cls, learned);
  for (const id of slots) if (!have.includes(id)) return `${id} is not known`;
  return null;
}

/** The attunements a hero has learned (the Sorceress's bolts): any one may be worn, or none. */
export function attunementProblem(learned: readonly string[], attunement: string): string | null {
  return cardById(attunement)?.kind === 'attunement' && learned.includes(attunement) ? null : `${attunement} is not learned`;
}
