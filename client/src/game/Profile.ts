import { readMastery, type ComboMastery } from '@hearthgate/shared/sim/mastery';
import { RUNES, RUNE_KINDS, isRuneKind, type RuneKind } from '@hearthgate/shared/sim/runes';
import { tuning, type Style } from '@hearthgate/shared/config/tuning';
import {
  BAG_SIZE,
  CATALOGUE,
  SHAPES,
  entryOf,
  fromSliceItem,
  isGearItem,
  starterGear,
  socketRune,
  socketsOf,
  unsocketRune,
  lookOf,
  wornMods,
  wornStyle,
  wearableBy,
  type BodySlot,
  type GearItem,
  type Worn,
} from '@hearthgate/shared/sim/catalogue';
import { heroLevel, levelFor, oneHeroXp, type Item } from '@hearthgate/shared/sim/gear';
import { attunementProblem, cardsProblem, defaultSlots, keepableCards, slotsProblem } from '@hearthgate/shared/sim/cards';
import { HERO_CLASSES, canWear, classFromSave, type HeroClass } from '@hearthgate/shared/sim/classes';
import type { Loadout } from '@hearthgate/shared/sim/coop';
import { bagRoomOf, materialSpaces, roomFor, type Materials } from '@hearthgate/shared/sim/bagRoom';
import { elementProblem, specInfo, specProblem, treeProblem, type Element, type SpecElements, type SpecId, type Specs, type SpecTree } from '@hearthgate/shared/sim/specs';
import { TALENT_IDS, emptyTalents, maxRanks, pointsEarned, pointsSpent, talentLevel, type TalentId, type TalentRanks } from '@hearthgate/shared/sim/talents';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import { jumpClass, jumpVillage, jumpWorn, jumpXp, type JumpPoint } from '@hearthgate/shared/game/jumps';
import { emptyVillage, pocketSpaces, readVillageSave, stashSpaces, type VillageSave } from '@hearthgate/shared/game/villageSave';
import { readHenchGear } from '@hearthgate/shared/net/validate';
import {
  CHAMPION_IDS,
  SLOTTED_IDS,
  championMaxRanks,
  championPointsEarned,
  championPointsSpent,
  emptyChampion,
  slotCount,
  slottedUnlocked,
  type ChampionId,
  type ChampionState,
  type SlottedId,
} from '@hearthgate/shared/sim/champion';

const STORAGE_KEY = 'hearthgate.profile.v2';
/** The slice's save, read once and carried into the bag and body (T5b). */
const SLICE_KEY = 'combat-slice.profile.v1';
/** Champion points are the player's, not the hero's (shared across characters, decisions.md 27 Oct), so they keep a key of their own. */
const CHAMPION_KEY = 'hearthgate.champion.v1';
/** The village this browser opens (P1): its lumber and stone until P2 makes it a village save of its own. */
const VILLAGE_KEY = 'hearthgate.village.v1';


/**
 * What persists between runs (brief: "levels and gear persist in the browser"; T5b: a 28-space bag
 * and RuneScape's body, decisions.md 27 Oct). Items stay here until Phase 3's ledger (rule 3's
 * accepted risk).
 */
export interface ProfileData {
  version: 2;
  xp: Record<Style, number>;
  /** BAG_SIZE spaces, each an item or empty. */
  bag: (GearItem | null)[];
  worn: Worn;
  /** Talent ranks per weapon kind (the slice's heroes became styles). */
  talents: Record<Style, TalentRanks>;
  runs: number;
  wins: number;
  /** Earned by banking a floor (P1). */
  coin: number;
  /** Shown to other players in co-op. */
  name: string;
  /**
   * The three weapons' XP as they were before one hero level (Session 398), kept once so the classes
   * item's screen can pick an old save's class from its highest weapon (`classFromSave`). Absent on a
   * hero that never had three levels.
   */
  weaponXp?: Record<Style, number>;
  /**
   * The hero's class (the classes item): absent until the class screen picks one, for a new hero and
   * once for an old save. Set, it binds what the hero may wear here and on the server (`readLoadout`).
   */
  heroClass?: HeroClass;
  /** The cards learned (the cards item), by id, oldest first; kept only while the class and the level allow them. */
  cards?: string[];
  /** Slots 1 and 2 (the cards item): the class's own abilities or ability cards learned; absent, the class's two. */
  slotted?: [string, string];
  /** The Sorceress's worn attunement, an attunement card learned; absent, plain bolts. */
  attunement?: string;
  /** Health potions on the belt (D4): the server's count, saved so the next room starts with them. */
  potions?: number;
  /** Blue (Magicka) potions on the belt, the same way. */
  bluePotions?: number;
  /** Story dungeons cleared (P7), by id: each opens the next at Keeper Wren's. */
  storyCleared?: string[];
  /** Finds carried on this floor (D3), by uid: in the bag or worn, but lost on a wipe until banked. */
  carried?: string[];
  /**
   * Lumber and stone picked up on this run (Michael, 31 Oct, A): stacks of loop.bagStack filling the
   * bag's last empty spaces, always carried (they go to the village when the run banks, or with the bag).
   */
  mats?: Materials;
  /** Specializations (the builds pass), one a weapon kind from level 10. */
  spec?: Specs;
  /** The element chosen for each of those that offers more than one (the Spellblade's four). */
  elements?: SpecElements;
  /** Tree picks for each specialization (Michael's A, 8 Nov): node ids, one a row. */
  tree?: SpecTree;
  /** Payoffs landed per combo (combo mastery): the server's count, saved so the next room counts on from it. */
  mastery?: ComboMastery;
  /** Runes taken out of weapons (the builds pass), by kind; items, so the browser's until Phase 3's ledger. */
  runes?: Partial<Record<RuneKind, number>>;
}

function emptyBag(): (GearItem | null)[] {
  return Array.from({ length: BAG_SIZE }, () => null);
}

function fresh(): ProfileData {
  const start = starterGear();
  const bag = emptyBag();
  start.bag.forEach((item, i) => (bag[i] = item));
  return { version: 2, xp: { sword: 0, bow: 0, staff: 0 }, bag, worn: start.worn, talents: emptyTalents(), runs: 0, wins: 0, coin: 0, name: '' };
}

/** A village's id: only its own browser knows it, so only that browser keeps what its room sends back. */
function newVillageId(): string {
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
}

function newUid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** A slice save (v1: four slots and a list of finds) as a bag and a body; its levels, talents, runs and name carry over. */
function fromSliceSave(raw: string): ProfileData | null {
  try {
    const v1 = JSON.parse(raw) as { version: number; xp: Record<Style, number>; inventory: Item[]; equipped: Record<string, string>; talents: Record<Style, TalentRanks>; runs: number; wins: number; name: string };
    if (v1.version !== 1) return null;
    const out = fresh();
    out.weaponXp = { ...out.xp, ...v1.xp };
    out.xp = oneHeroXp(out.weaponXp);
    out.talents = { ...emptyTalents(), ...v1.talents };
    out.runs = v1.runs ?? 0;
    out.wins = v1.wins ?? 0;
    out.name = v1.name ?? '';
    const worn = new Set([v1.equipped?.sword, v1.equipped?.body]);
    for (const item of v1.inventory ?? []) {
      const g = fromSliceItem(item);
      if (worn.has(item.uid)) {
        const slot = entryOf(g).slot;
        const old = out.worn[slot];
        out.worn[slot] = g;
        if (old) placeInBag(out.bag, old);
      } else placeInBag(out.bag, g);
    }
    return out;
  } catch {
    return null;
  }
}

/** Put an item in the first free space; false if the bag is full. */
/**
 * Put an item in the first free bag space past the safe pocket (D5): what goes in the pocket is the
 * player's choice, made at Marta's, so a find never lands there by itself.
 */
function placeInBag(bag: (GearItem | null)[], item: GearItem, pocket = 0): boolean {
  const i = bag.findIndex((s, n) => n >= pocket && !s);
  if (i < 0) return false;
  bag[i] = item;
  return true;
}

/** A space in the bag or in Marta's stash (P9). */
export interface Space {
  area: 'bag' | 'stash';
  i: number;
}

/** Whose worn gear the hero screen shows (Michael, 4 Dec): the player's own, or their henchman's of a kit. */
export type Wearer = 'me' | Style;

/** Each class's plain starter weapon, for a hero whose class leaves nothing in hand. */
const CLASS_STARTER: Record<HeroClass, string> = { knight: 'bronze-sword', sorceress: 'ash-staff', ranger: 'ash-shortbow', rogue: 'bronze-daggers' };

/**
 * Take off what a class may not wear: into the bag's first empty space, else the stash's, else past the
 * stash's end, so nothing is lost. Without a stash (loading a save) a piece with no room in the bag stays
 * worn and the class screen moves it. Then a hand left empty takes the class's best weapon in the bag,
 * or the class's plain one.
 */
function settleWorn(data: ProfileData, cls: HeroClass, stash?: (GearItem | null)[]): void {
  for (const [slot, item] of Object.entries(data.worn) as [BodySlot, GearItem | undefined][]) {
    if (!item || canWear(cls, item.id)) continue;
    const at = data.bag.indexOf(null);
    if (at >= 0) data.bag[at] = item;
    else if (stash && stash.indexOf(null) >= 0) stash[stash.indexOf(null)] = item;
    else if (stash) stash.push(item);
    else continue;
    delete data.worn[slot];
  }
  if (data.worn.weapon) return;
  let best = -1;
  let score = -1;
  data.bag.forEach((item, i) => {
    if (!item || !canWear(cls, item.id)) return;
    const e = entryOf(item);
    if (e.slot !== 'weapon') return;
    const s = e.tier * 2 + (item.rarity === 'rare' ? 1 : 0);
    if (s > score) [score, best] = [s, i];
  });
  if (best >= 0) {
    data.worn.weapon = data.bag[best]!;
    data.bag[best] = null;
  } else data.worn.weapon = { uid: `starter-${cls}`, id: CLASS_STARTER[cls], rarity: 'common', perk: null, bonus: null };
}

/** This browser's own village (P2), with Marta's stash (P9), which only this browser holds until Phase 3. */
export type OwnVillage = VillageSave & { stash?: (GearItem | null)[] };

/**
 * The local player's saved progress. Client-side: in co-op each player keeps their own and brings
 * it to the server's fight when they join (their loadout).
 */
export class Profile {
  data: ProfileData;
  champion: ChampionState;
  /** This browser's own village (P2): sent in the hello when joining one, and what its room sends back. */
  village: OwnVillage;

  /** Where it saves: the player's own keys, or a jump's throwaway ones (docs/jump-ins.md rule 2). */
  private readonly keys = { data: STORAGE_KEY, champion: CHAMPION_KEY, village: VILLAGE_KEY };

  /**
   * A jump (docs/jump-ins.md) plays on a throwaway hero and village built from its table, saved under
   * keys of its own: the player's real save is read for their name only and never written.
   */
  constructor(jump?: JumpPoint) {
    if (!jump) {
      this.data = Profile.load();
      this.champion = Profile.loadChampion();
      this.village = Profile.loadVillage();
      return;
    }
    this.keys = { data: `hearthgate.jump.profile`, champion: `hearthgate.jump.champion`, village: `hearthgate.jump.village` };
    this.data = { ...fresh(), name: Profile.load().name, xp: oneHeroXp(jumpXp(jump)), worn: jumpWorn(jump), bag: emptyBag(), potions: jump.hero.potions, heroClass: jumpClass(jump), ...(jump.hero.cards ? { cards: [...jump.hero.cards] } : {}), ...(jump.hero.slotted ? { slotted: [...jump.hero.slotted] as [string, string] } : {}) };
    this.champion = emptyChampion();
    this.village = jumpVillage(jump) ?? emptyVillage(`jump-${jump.id}`);
  }

  private static loadVillage(): OwnVillage {
    try {
      const raw = localStorage.getItem(VILLAGE_KEY);
      // A browser with no village yet starts one: Wren's portal and empty plots (Michael, 31 Oct, A).
      if (raw === null) return emptyVillage(newVillageId());
      const v = JSON.parse(raw) as Partial<OwnVillage>;
      const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);
      // P1's save had only lumber and stone; it gains an id and the starting tiers.
      const save = { ...emptyVillage(typeof v.id === 'string' ? v.id : newVillageId()), tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 }, lumber: n(v.lumber), stone: n(v.stone) };
      // The henchmen's banked XP (P12) and who is hired are checked with the rest; if they are bad, the village keeps all but them.
      const tiers = { ...save.tiers, ...v.tiers };
      const hired = v.hired ? { hired: v.hired } : {};
      const read: OwnVillage =
        (v.hench ? readVillageSave({ ...save, tiers, hench: v.hench, ...hired }) : null) ??
        (v.hench ? readVillageSave({ ...save, tiers, hench: v.hench }) : null) ??
        readVillageSave({ ...save, tiers, ...hired }) ??
        readVillageSave({ ...save, tiers }) ??
        save;
      if (Array.isArray(v.stash)) read.stash = v.stash.map((i) => (i && CATALOGUE.has(i.id) ? i : null));
      // What the henchmen wear (Michael, 4 Dec), checked as the server checks it: a kit whose gear fails keeps none.
      const gear = readHenchGear(v.gear);
      if (gear) read.gear = gear;
      return read;
    } catch {
      return emptyVillage(newVillageId());
    }
  }

  private static loadChampion(): ChampionState {
    try {
      const raw = localStorage.getItem(CHAMPION_KEY);
      if (!raw) return emptyChampion();
      const parsed = JSON.parse(raw) as ChampionState;
      const ranks: ChampionState['ranks'] = {};
      for (const id of CHAMPION_IDS) if (Number.isFinite(parsed.ranks?.[id])) ranks[id] = parsed.ranks[id];
      const slots = Array.isArray(parsed.slots) ? [...new Set(parsed.slots.filter((id) => SLOTTED_IDS.includes(id)))].slice(0, slotCount()) : [];
      return { xp: Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : 0, ranks, slots };
    } catch {
      return emptyChampion();
    }
  }

  private static load(): ProfileData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const old = localStorage.getItem(SLICE_KEY);
        return (old && fromSliceSave(old)) || fresh();
      }
      const parsed = JSON.parse(raw) as ProfileData;
      if (parsed.version !== 2) return fresh();
      // A weapon keeps only the runes its sockets can hold (the builds pass), so an old or edited save
      // never sends a loadout the server would refuse.
      const known = (i: GearItem | null | undefined) => {
        if (!i || !CATALOGUE.has(i.id)) return null;
        if (i.runes === undefined) return i;
        const runes = i.runes.filter((r, n) => isRuneKind(r) && i.runes!.indexOf(r) === n).slice(0, socketsOf(i));
        const kept: GearItem = { ...i, runes };
        if (runes.length === 0) delete kept.runes;
        return kept;
      };
      const bag = emptyBag();
      (parsed.bag ?? []).slice(0, BAG_SIZE).forEach((i, n) => (bag[n] = known(i)));
      const worn: Worn = {};
      for (const [slot, item] of Object.entries(parsed.worn ?? {})) if (known(item)) worn[slot as BodySlot] = item;
      const mastery = parsed.mastery === undefined ? undefined : (readMastery(parsed.mastery) ?? undefined);
      const runes: Partial<Record<RuneKind, number>> = {};
      for (const k of RUNE_KINDS) {
        const n = parsed.runes?.[k];
        if (typeof n === 'number' && Number.isFinite(n) && n >= 1) runes[k] = Math.min(99, Math.floor(n));
      }
      const xp = { ...fresh().xp, ...parsed.xp };
      const weaponXp = parsed.weaponXp ?? (new Set(Object.values(xp)).size > 1 ? { ...xp } : undefined);
      const heroClass = HERO_CLASSES.includes(parsed.heroClass as HeroClass) ? parsed.heroClass : undefined;
      const out: ProfileData = { ...fresh(), ...parsed, mastery, runes, bag, worn, weaponXp, xp: oneHeroXp(xp), talents: { ...emptyTalents(), ...parsed.talents } };
      if (heroClass) {
        out.heroClass = heroClass;
        // An edited save wearing what its class may not is put right here, so the server never refuses it.
        settleWorn(out, heroClass);
        // A piece with no room to come off into leaves the class unpicked, so the class screen opens and settles it with the stash.
        if (Object.values(out.worn).some((i) => i && !canWear(heroClass, i.id))) delete out.heroClass;
      } else delete out.heroClass;
      // Cards an edited save could not have learned are dropped here, so the server never refuses the loadout.
      const cards = Array.isArray(parsed.cards) ? parsed.cards.filter((id): id is string => typeof id === 'string') : [];
      const kept = out.heroClass ? keepableCards(out.heroClass, heroLevel(out), cards) : [];
      if (kept.length > 0) out.cards = kept;
      else delete out.cards;
      settleSlots(out);
      return out;
    } catch {
      return fresh();
    }
  }

  save(): void {
    try {
      localStorage.setItem(this.keys.data, JSON.stringify(this.data));
      localStorage.setItem(this.keys.champion, JSON.stringify(this.champion));
      localStorage.setItem(this.keys.village, JSON.stringify(this.village));
    } catch {
      // Storage can be unavailable (private windows); progress just won't persist.
    }
  }

  reset(): void {
    this.data = fresh();
    this.champion = emptyChampion();
    this.village = emptyVillage(newVillageId());
    this.save();
  }

  /** The style the weapon in hand fights with. */
  get style(): Style {
    return wornStyle(this.data.worn);
  }

  /**
   * Keep a found item in the bag; worn at once if its slot is empty. False if the bag was full (it is
   * left behind). A find picked up on a floor is `carried` (D3): wearable now, lost on a wipe until banked.
   */
  addItem(found: Item | GearItem, carried = false): boolean {
    const item: GearItem = { ...(isGearItem(found) ? found : fromSliceItem(found)), uid: newUid() };
    if (carried) (this.data.carried ??= []).push(item.uid);
    const slot = entryOf(item).slot;
    let kept = true;
    if (!this.data.worn[slot] && slot !== 'weapon') this.data.worn[slot] = item;
    else kept = this.gearRoom() > 0 && placeInBag(this.data.bag, item, this.pocketSize());
    this.save();
    return kept;
  }

  /**
   * What this wearer has on: the player's own body, or (Michael, 4 Dec) what their henchman of a kit
   * wears, kept in the village save by kit so it is there again when that henchman is.
   */
  wornOf(who: Wearer = 'me'): Worn {
    if (who === 'me') return this.data.worn;
    const gear = (this.village.gear ??= {});
    return (gear[who] ??= {});
  }

  /** What a henchman wears, to send: a copy, without an empty set left behind in the save. */
  henchWorn(kit: Style): Worn {
    return structuredClone(this.village.gear?.[kit] ?? {});
  }

  /**
   * Whether this wearer may put the item on: the player what their class may wear (anything before the
   * class screen has picked one), a henchman only its kit's weapons (strict classes).
   */
  mayWear(who: Wearer, item: GearItem): boolean {
    if (who !== 'me') return wearableBy(who, item);
    return !this.data.heroClass || canWear(this.data.heroClass, item.id);
  }

  /** The class the class screen opens on: the hero's own, or an old save's pick from its highest weapon (`classFromSave`). */
  suggestedClass(): HeroClass {
    return this.data.heroClass ?? classFromSave(this.data.weaponXp ?? this.data.xp, this.data.worn);
  }

  /** Whether the class screen still has to open: a hero with no class yet. */
  needsClass(): boolean {
    return !this.data.heroClass;
  }

  /**
   * Take a class (the class screen): what it may not wear comes off into the bag (Marta's stash when
   * the bag is full), and a hero left with nothing in hand takes the class's best weapon from the bag,
   * or the class's plain starter weapon. The hero's level is unchanged.
   */
  chooseClass(cls: HeroClass): void {
    // Another class's cards are not this one's; the shared list's stay.
    if (this.data.heroClass !== cls && this.data.cards) this.data.cards = keepableCards(cls, heroLevel(this.data), this.data.cards);
    this.data.heroClass = cls;
    settleWorn(this.data, cls, this.stash());
    settleSlots(this.data);
    this.save();
  }

  /** Slots 1 and 2 as the hero has them: what was put there, or the class's two. */
  get slots(): readonly [string, string] | null {
    const cls = this.data.heroClass;
    return cls ? (this.data.slotted ?? defaultSlots(cls)) : null;
  }

  /**
   * Put an ability the hero knows on slot 1 or 2 (the Abilities tab); one already on the other slot
   * changes places with what was here. False when it is not one this hero knows.
   */
  slotAbility(slot: 0 | 1, id: string): boolean {
    const cls = this.data.heroClass;
    const now = this.slots;
    if (!cls || !now) return false;
    const next: [string, string] = [now[0], now[1]];
    if (next[1 - slot] === id) next[1 - slot] = next[slot];
    next[slot] = id;
    if (slotsProblem(cls, this.cards, next)) return false;
    const plain = defaultSlots(cls);
    if (next[0] === plain[0] && next[1] === plain[1]) delete this.data.slotted;
    else this.data.slotted = next;
    this.save();
    return true;
  }

  /** The attunement worn, or none. */
  get attunement(): string | undefined {
    return this.data.attunement;
  }

  /** Wear an attunement learned, or none (`undefined`). False when it is not one learned. */
  attune(id: string | undefined): boolean {
    if (id !== undefined && attunementProblem(this.cards, id)) return false;
    if (id === undefined) delete this.data.attunement;
    else this.data.attunement = id;
    this.save();
    return true;
  }

  /** The cards learned, oldest first. */
  get cards(): readonly string[] {
    return this.data.cards ?? [];
  }

  /** Learn a card from a choice: false when this hero could not have it now (another class's, past their level, a need unmet). */
  learnCard(id: string): boolean {
    const cls = this.data.heroClass;
    const next = [...(this.data.cards ?? []), id];
    if (!cls || cardsProblem(cls, heroLevel(this.data), next)) return false;
    this.data.cards = next;
    this.save();
    return true;
  }

  /** Wear the item in this bag space; what was worn there goes into its place. False when the wearer may not. */
  wear(space: number, who: Wearer = 'me'): boolean {
    const item = this.data.bag[space];
    if (!item || !this.mayWear(who, item)) return false;
    const worn = this.wornOf(who);
    const slot = entryOf(item).slot;
    this.data.bag[space] = worn[slot] ?? null;
    worn[slot] = item;
    this.save();
    return true;
  }

  /**
   * Take off a worn piece into the bag (not if the bag is full). The player's weapon stays: a hero
   * always has one in hand. A henchman's may come off: it fights with the Tavern's plain kit.
   */
  takeOff(slot: BodySlot, who: Wearer = 'me'): boolean {
    const worn = this.wornOf(who);
    const item = worn[slot];
    if (!item || (slot === 'weapon' && who === 'me') || this.gearRoom() <= 0 || !placeInBag(this.data.bag, item, this.pocketSize())) return false;
    delete worn[slot];
    this.save();
    return true;
  }

  /**
   * Put a worn piece into a chosen bag space (the hero screen's pick up and put down): into an empty
   * space, or swapped with a piece for the same slot there. False if neither; the weapon only swaps.
   */
  takeOffTo(slot: BodySlot, space: number, who: Wearer = 'me'): boolean {
    const body = this.wornOf(who);
    const worn = body[slot];
    const there = this.data.bag[space];
    if (!worn || space < 0 || space >= this.data.bag.length) return false;
    if (there) {
      if (entryOf(there).slot !== slot) return false;
      return this.wear(space, who);
    }
    if ((slot === 'weapon' && who === 'me') || !this.roomAt(space)) return false;
    this.data.bag[space] = worn;
    delete body[slot];
    this.save();
    return true;
  }

  /** The bag's safe pocket (D5): its first spaces, by this browser's own Storehouse. */
  pocketSize(): number {
    return pocketSpaces(this.village.tiers.storehouse);
  }

  /** Marta's stash (P9), as many spaces as the Storehouse holds; items past a lower size stay. */
  stash(): (GearItem | null)[] {
    const s = (this.village.stash ??= []);
    while (s.length < stashSpaces(this.village.tiers.storehouse)) s.push(null);
    return s;
  }

  private spaceOf(at: Space): (GearItem | null)[] {
    return at.area === 'bag' ? this.data.bag : this.stash();
  }

  itemIn(at: Space): GearItem | null {
    return this.spaceOf(at)[at.i] ?? null;
  }

  /** Put what is in one space into another, swapping with whatever is there (P9's pick up and put down). */
  swap(a: Space, b: Space): void {
    const from = this.spaceOf(a);
    const to = this.spaceOf(b);
    const held = from[a.i] ?? null;
    // From the stash into an empty bag space (or the other way) changes what the bag holds.
    if (held && a.area === 'stash' && b.area === 'bag' && !to[b.i] && !this.roomAt(b.i)) return;
    if (!held && b.area === 'stash' && a.area === 'bag' && to[b.i] && !this.roomAt(a.i)) return;
    from[a.i] = to[b.i] ?? null;
    to[b.i] = held;
    this.save();
  }

  /** Send an item straight to the other side (P9's quick move): the first free space there. False if none. */
  quickMove(at: Space): boolean {
    const item = this.itemIn(at);
    if (!item) return false;
    const to = at.area === 'bag' ? this.stash() : this.data.bag;
    const free = at.area === 'bag' ? to.indexOf(null) : to.findIndex((s, n) => n >= this.pocketSize() && !s);
    if (free < 0 || (at.area === 'stash' && this.gearRoom() <= 0)) return false;
    to[free] = item;
    this.spaceOf(at)[at.i] = null;
    this.save();
    return true;
  }

  /** The runes in the pouch (the builds pass), in the order the catalogue names them. */
  runePouch(): [RuneKind, number][] {
    return RUNE_KINDS.flatMap((k): [RuneKind, number][] => ((this.data.runes?.[k] ?? 0) > 0 ? [[k, this.data.runes![k]!]] : []));
  }

  /**
   * E or Y on a weapon (the builds pass): set the first rune from the pouch that fits it (its style's,
   * not already in it) into its next free socket; when none can go in, take all its runes out into the
   * pouch. The item changes where it lies, bag, body or stash. Words for the hero screen.
   */
  turnRune(item: GearItem): string {
    const sockets = socketsOf(item);
    if (sockets === 0) return entryOf(item).slot === 'weapon' ? 'No sockets: a rare weapon has two, a common one of steel or better one.' : 'Only weapons take runes.';
    if (this.isCarried(item)) return 'Bank it first: a carried find is lost with its runes if the party wipes.';
    const pouch = (this.data.runes ??= {});
    const held = item.runes ?? [];
    const style = entryOf(item).shape.style;
    const fit = held.length < sockets ? RUNE_KINDS.find((k) => (pouch[k] ?? 0) > 0 && RUNES[k].style === style && !held.includes(k)) : undefined;
    if (fit) {
      item.runes = socketRune(item, fit, held.length)!.runes;
      if (--pouch[fit]! <= 0) delete pouch[fit];
      this.save();
      return `Set ${RUNES[fit].name}.`;
    }
    if (held.length === 0) return 'No rune in your pouch fits it.';
    let left: GearItem = item;
    while (left.runes?.length) {
      const out = unsocketRune(left, left.runes.length - 1);
      pouch[out.rune!] = (pouch[out.rune!] ?? 0) + 1;
      left = out.item;
    }
    delete item.runes;
    this.save();
    return `Took out ${held.map((r) => RUNES[r].name).join(' and ')}: in your pouch.`;
  }

  /** Whether this item is a carried find (D3), not yet banked. */
  isCarried(item: GearItem | null | undefined): boolean {
    return !!item && (this.data.carried ?? []).includes(item.uid);
  }

  /** Empty bag spaces past the pocket that lumber and stone do not fill: room for another find. */
  gearRoom(): number {
    return this.emptyPastPocket() - materialSpaces(this.materials());
  }

  /** Whether an item may go into this empty bag space: the pocket always, past it only with room. */
  private roomAt(space: number): boolean {
    return space < this.pocketSize() || this.gearRoom() > 0;
  }

  private emptyPastPocket(): number {
    return this.data.bag.filter((s, n) => n >= this.pocketSize() && !s).length;
  }

  /** Lumber and stone in the bag. */
  materials(): Materials {
    return { lumber: this.data.mats?.lumber ?? 0, stone: this.data.mats?.stone ?? 0 };
  }

  /**
   * The bag spaces lumber and stone fill (Michael, 31 Oct, A), for the hero screen: the last empty
   * spaces past the pocket, each with its kind and count.
   */
  materialStacks(): Map<number, { kind: 'lumber' | 'stone'; n: number }> {
    const out = new Map<number, { kind: 'lumber' | 'stone'; n: number }>();
    const stack = tuning.loop.bagStack;
    const piles: { kind: 'lumber' | 'stone'; n: number }[] = [];
    for (const kind of ['lumber', 'stone'] as const) {
      for (let left = this.materials()[kind]; left > 0; left -= stack) piles.push({ kind, n: Math.min(stack, left) });
    }
    for (let i = this.data.bag.length - 1; i >= this.pocketSize() && piles.length > 0; i--) if (!this.data.bag[i]) out.set(i, piles.shift()!);
    return out;
  }

  /** The server handed this browser lumber or stone it had room for. What will not fit is left out. */
  addMaterial(kind: 'lumber' | 'stone', n: number): number {
    const m = this.materials();
    const room = bagRoomOf(this.emptyPastPocket(), m);
    let took = 0;
    while (took < n && roomFor(room, kind)) took++;
    m[kind] += took;
    this.data.mats = m;
    this.save();
    return took;
  }

  /** Whether one more unit of lumber or stone fits in the bag (for the HUD's "bag full"; the server decides the pickup). */
  hasRoomFor(kind: 'lumber' | 'stone'): boolean {
    return roomFor(bagRoomOf(this.emptyPastPocket(), this.materials()), kind);
  }

  /** A stack put down on the floor (Michael's A on materials in the bag): it leaves the bag, for room. */
  dropMaterial(kind: 'lumber' | 'stone', n: number): void {
    const m = this.materials();
    m[kind] = Math.max(0, m[kind] - n);
    this.data.mats = m;
    this.save();
  }

  /** The run banked or the bag was lost: the lumber and stone leave the bag. Returns what was there. */
  takeMaterials(): Materials {
    const m = this.materials();
    delete this.data.mats;
    this.save();
    return m;
  }

  /** The floor banked (D3): what was carried is the player's for good. */
  bankCarried(): void {
    this.data.carried = [];
    this.save();
  }

  /**
   * A wipe takes every carried find (D3), worn or in the pocket too: wearing one is never a way round
   * the risk (Michael, 28 Oct). A hero left with nothing in hand takes the best weapon left in the bag,
   * or a plain one of their kind. Returns how many went.
   */
  loseCarried(): number {
    const gone = new Set(this.data.carried ?? []);
    if (gone.size === 0) return 0;
    let lost = 0;
    this.data.bag = this.data.bag.map((i) => (i && gone.has(i.uid) ? (lost++, null) : i));
    for (const [slot, item] of Object.entries(this.data.worn) as [BodySlot, GearItem][]) {
      if (!gone.has(item.uid)) continue;
      delete this.data.worn[slot];
      lost++;
    }
    // A carried find put on a henchman goes the same way: dressing them is no way round the risk either.
    for (const worn of Object.values(this.village.gear ?? {})) {
      for (const [slot, item] of Object.entries(worn) as [BodySlot, GearItem][]) {
        if (!gone.has(item.uid)) continue;
        delete worn[slot];
        lost++;
      }
    }
    if (!this.data.worn.weapon) {
      const spare = this.data.bag.findIndex((i) => i && entryOf(i).slot === 'weapon');
      if (spare >= 0) this.wear(spare);
      else this.data.worn.weapon = { ...starterGear().worn.weapon!, uid: newUid() };
    }
    this.data.carried = [];
    this.save();
    return lost;
  }

  /**
   * What a wipe is about to take and leave (menus 9's death card), read before `loseCarried` and `loseBag`:
   * lost, every carried find wherever it is and the bag past its pocket; kept, the pocket's own.
   */
  fallPreview(): { lost: GearItem[]; kept: GearItem[] } {
    const carried = new Set(this.data.carried ?? []);
    const lost: GearItem[] = [];
    const kept: GearItem[] = [];
    this.data.bag.forEach((i, n) => {
      if (!i) return;
      if (carried.has(i.uid) || n >= this.pocketSize()) lost.push(i);
      else kept.push(i);
    });
    for (const item of Object.values(this.data.worn)) if (item && carried.has(item.uid)) lost.push(item);
    for (const worn of Object.values(this.village.gear ?? {})) for (const item of Object.values(worn)) if (item && carried.has(item.uid)) lost.push(item);
    return { lost, kept };
  }

  /** A wipe takes the bag (D5): everything past the safe pocket. Returns how many items went. */
  loseBag(): number {
    let lost = 0;
    for (let i = this.pocketSize(); i < this.data.bag.length; i++) {
      if (!this.data.bag[i]) continue;
      this.data.bag[i] = null;
      lost++;
    }
    this.save();
    return lost;
  }

  /** Take an item out of the bag by its uid (P5: sold to Aldous). False if it is not there. */
  removeByUid(uid: string): boolean {
    const at = this.data.bag.findIndex((i) => i?.uid === uid);
    if (at < 0) return false;
    this.data.bag[at] = null;
    this.save();
    return true;
  }

  /** Take what is in a bag space out of the bag: the hero screen's Drop lays it on the floor (D13). */
  drop(space: number): void {
    this.data.bag[space] = null;
    this.save();
  }

  /**
   * Take the best weapon of a style from the bag into the hand (1, 2, 3 and the wheel): the
   * highest tier, a rare before a common. False if none is carried or it is already in hand.
   */
  readyWeapon(style: Style): boolean {
    if (this.style === style) return false;
    let best = -1;
    let score = -1;
    this.data.bag.forEach((item, i) => {
      if (!item) return;
      const e = entryOf(item);
      if (e.shape.style !== style || !this.mayWear('me', item)) return;
      const s = e.tier * 2 + (item.rarity === 'rare' ? 1 : 0);
      if (s > score) {
        score = s;
        best = i;
      }
    });
    if (best < 0) return false;
    this.wear(best);
    return true;
  }

  /**
   * X (Michael, 15 Nov, A): take the next kind of weapon in the bag into the hand, through the
   * styles in turn (sword, bow, staff) and each style's families in the catalogue's order, the best
   * of that kind (as `readyWeapon` picks). The kind in hand is skipped, so X always changes the
   * weapon when the bag holds another kind. The id of the weapon now in hand, or null if none.
   */
  nextWeapon(): string | null {
    const order = (['sword', 'bow', 'staff'] as Style[]).flatMap((s) => SHAPES.filter((sh) => sh.slot === 'weapon' && sh.style === s).map((sh) => sh.id));
    const best = new Map<string, number>();
    const score = (i: number) => {
      const item = this.data.bag[i]!;
      return entryOf(item).tier * 2 + (item.rarity === 'rare' ? 1 : 0);
    };
    this.data.bag.forEach((item, i) => {
      if (!item) return;
      const e = entryOf(item);
      if (e.slot !== 'weapon' || !this.mayWear('me', item)) return;
      const was = best.get(e.shape.id);
      if (was === undefined || score(i) > score(was)) best.set(e.shape.id, i);
    });
    const hand = this.data.worn.weapon;
    const from = hand ? order.indexOf(entryOf(hand).shape.id) : -1;
    for (let k = 1; k <= order.length; k++) {
      const shape = order[(from + k + order.length) % order.length];
      const at = best.get(shape);
      if (at === undefined || (hand && entryOf(hand).shape.id === shape)) continue;
      this.wear(at);
      return this.data.worn.weapon!.id;
    }
    return null;
  }

  /** Styles a weapon is carried for, in hand or in the bag. */
  carriedStyles(): Style[] {
    const styles = new Set<Style>([this.style]);
    for (const item of this.data.bag) {
      const style = item && entryOf(item).shape.style;
      if (style) styles.add(style);
    }
    return (['sword', 'bow', 'staff'] as Style[]).filter((s) => styles.has(s));
  }

  /** Unspent talent points for a style. */
  pointsLeft(style: Style): number {
    return pointsEarned(this.data.xp[style]) - pointsSpent(this.data.talents[style]);
  }

  /** Spend (+1) or refund (-1) a rank. */
  changeRank(style: Style, id: TalentId, delta: 1 | -1): void {
    const ranks = this.data.talents[style];
    const rank = ranks[id] ?? 0;
    if (delta > 0 && (rank >= maxRanks(id) || this.pointsLeft(style) <= 0 || levelFor(this.data.xp[style]) < talentLevel(id))) return;
    if (delta < 0 && rank <= 0) return;
    ranks[id] = rank + delta;
    this.save();
  }

  resetTalents(style: Style): void {
    this.data.talents[style] = {};
    this.save();
  }

  /** Unspent champion points. */
  championLeft(): number {
    return championPointsEarned(this.champion.xp) - championPointsSpent(this.champion.ranks);
  }

  /**
   * Spend (+1) or take back (-1) a champion point. Taking one back costs village.respecCoinPerPoint
   * coin (P5; decisions.md 27 Oct: free until coin came); false if there is not the coin.
   */
  changeChampion(id: ChampionId, delta: 1 | -1): boolean {
    const rank = this.champion.ranks[id] ?? 0;
    if (delta > 0 && (rank >= championMaxRanks(id) || this.championLeft() <= 0)) return false;
    if (delta < 0 && rank <= 0) return false;
    if (delta < 0 && !this.pay(tuning.village.respecCoinPerPoint)) return false;
    this.champion.ranks[id] = rank + delta;
    this.save();
    return true;
  }

  /** Take back every champion point, at the same price a point. False if there is not the coin. */
  resetChampion(): boolean {
    if (!this.pay(championPointsSpent(this.champion.ranks) * tuning.village.respecCoinPerPoint)) return false;
    this.champion.ranks = {};
    this.save();
    return true;
  }

  /** Pay coin from the save, if there is enough. */
  private pay(coin: number): boolean {
    if (this.data.coin < coin) return false;
    this.data.coin -= coin;
    return true;
  }

  /**
   * Slot an open perk into a free slot, or take it out (T6c). A slotted perk whose constellation later
   * loses the points stays slotted and does nothing until they are back, as on the server.
   */
  toggleSlot(id: SlottedId): void {
    const slots = (this.champion.slots ??= []);
    const at = slots.indexOf(id);
    if (at >= 0) slots.splice(at, 1);
    else if (slots.length < slotCount() && slottedUnlocked(this.champion.ranks, id)) slots.push(id);
    else return;
    this.save();
  }

  /** What this player brings into a fight (their own, also in co-op): levels, talents, worn gear and name. */
  loadout(): Loadout {
    const talents = structuredClone(this.data.talents);
    // Ranks past a lowered cap (tuning changes) simply don't count.
    for (const s of Object.keys(talents) as Style[]) for (const id of TALENT_IDS) if ((talents[s][id] ?? 0) > maxRanks(id)) talents[s][id] = maxRanks(id);
    const mods = wornMods(this.data.worn);
    const ranks = { ...this.champion.ranks };
    for (const id of CHAMPION_IDS) if ((ranks[id] ?? 0) > championMaxRanks(id)) ranks[id] = championMaxRanks(id);
    return {
      name: this.data.name || 'Player',
      xp: { ...this.data.xp },
      ...(this.data.heroClass ? { heroClass: this.data.heroClass } : {}),
      ...(this.data.heroClass && this.data.cards?.length ? { cards: [...this.data.cards] } : {}),
      ...(this.data.heroClass && this.data.slotted ? { slotted: [this.data.slotted[0], this.data.slotted[1]] as [string, string] } : {}),
      ...(this.data.heroClass && this.data.attunement ? { attunement: this.data.attunement } : {}),
      talents,
      mods,
      maxHp: tuning.combat.heroMaxHp + mods.maxHp,
      look: lookOf(this.data.worn),
      champion: { xp: this.champion.xp, ranks, slots: (this.champion.slots ?? []).slice(0, slotCount()) },
      ...(this.data.potions ? { potions: this.data.potions } : {}),
      ...(this.data.bluePotions ? { bluePotions: this.data.bluePotions } : {}),
      bagRoom: bagRoomOf(this.emptyPastPocket(), this.materials()),
      ...(Object.keys(this.specs()).length > 0 ? { spec: this.specs() } : {}),
      ...(Object.keys(this.elements()).length > 0 ? { elements: this.elements() } : {}),
      ...(Object.keys(this.tree()).length > 0 ? { tree: this.tree() } : {}),
      ...(this.data.mastery && Object.keys(this.data.mastery).length > 0 ? { mastery: { ...this.data.mastery } } : {}),
    };
  }

  /** The specializations this hero may bring: each its kind's, built, and earned (the server checks the same). */
  specs(): Specs {
    const out: Specs = {};
    for (const [s, id] of Object.entries(this.data.spec ?? {}) as [Style, SpecId][]) {
      if (!specProblem(this.data.xp, { [s]: id })) out[s] = id;
    }
    return out;
  }

  /** The elements this hero may bring: each for a specialization they may bring, and one it offers. */
  elements(): SpecElements {
    const specs = this.specs();
    const out: SpecElements = {};
    for (const [s, el] of Object.entries(this.data.elements ?? {}) as [Style, Element][]) {
      if (!elementProblem(specs, { [s]: el })) out[s] = el;
    }
    return out;
  }

  /** Choose a weapon kind's specialization and, where it offers a choice, its element (none: its first). */
  setSpecElement(style: Style, id: SpecId | null, element: Element | null): boolean {
    if (!this.setSpec(style, id)) return false;
    const elements = { ...(this.data.elements ?? {}) };
    if (id && element && !elementProblem({ [style]: id }, { [style]: element })) elements[style] = element;
    else delete elements[style];
    this.data.elements = elements;
    this.save();
    return true;
  }

  /** The tree picks this hero may bring: each a node of a specialization they may bring, one a row, opened by level. */
  tree(): SpecTree {
    const specs = this.specs();
    const out: SpecTree = {};
    for (const [s, ids] of Object.entries(this.data.tree ?? {}) as [Style, string[]][]) {
      const kept: string[] = [];
      for (const id of ids) if (!treeProblem(this.data.xp, specs, { [s]: [...kept, id] })) kept.push(id);
      if (kept.length > 0) out[s] = kept;
    }
    return out;
  }

  /** Pick a node in row `row` of a weapon kind's specialization tree, or clear the row. Returns whether it took. */
  setTreeNode(style: Style, row: number, node: string | null): boolean {
    const id = this.specs()[style];
    const rows = id ? specInfo(id).tree : undefined;
    if (!rows || !rows[row]) return false;
    const others = (this.tree()[style] ?? []).filter((n) => !rows[row].some((x) => x.id === n));
    const next = node ? [...others, node] : others;
    if (node && treeProblem(this.data.xp, this.specs(), { [style]: next })) return false;
    const tree = { ...(this.data.tree ?? {}) };
    if (next.length > 0) tree[style] = next;
    else delete tree[style];
    this.data.tree = tree;
    this.save();
    return true;
  }

  /** Choose a weapon kind's specialization (or none). Returns whether it took. */
  setSpec(style: Style, id: SpecId | null): boolean {
    if (id && specProblem(this.data.xp, { [style]: id })) return false;
    // Another specialization's tree is another tree: the picks go with the old one.
    if (this.data.spec?.[style] !== id && this.data.tree?.[style]) {
      const tree = { ...this.data.tree };
      delete tree[style];
      this.data.tree = tree;
    }
    const spec = { ...(this.data.spec ?? {}) };
    if (id) spec[style] = id;
    else delete spec[style];
    this.data.spec = spec;
    this.save();
    return true;
  }

  /** Pull XP earned in the sim back into the profile. */
  syncFrom(p: PlayerState): void {
    this.data.xp = { ...p.xp };
    if (p.champion) this.champion.xp = p.champion.xp;
    this.data.potions = p.potions ?? 0;
    this.data.bluePotions = p.bluePotions ?? 0;
    if (p.mastery) this.data.mastery = { ...p.mastery };
  }
}

/**
 * Slots and the attunement an edited or outgrown save could not have are put back to the class's two
 * and plain bolts, so the server never refuses the loadout (as the cards themselves are kept above).
 */
function settleSlots(d: ProfileData): void {
  const cls = d.heroClass;
  const slotted = Array.isArray(d.slotted) && d.slotted.length === 2 && d.slotted.every((id) => typeof id === 'string') ? d.slotted : undefined;
  if (!cls || !slotted || slotsProblem(cls, d.cards ?? [], slotted)) delete d.slotted;
  if (!cls || typeof d.attunement !== 'string' || attunementProblem(d.cards ?? [], d.attunement)) delete d.attunement;
}
