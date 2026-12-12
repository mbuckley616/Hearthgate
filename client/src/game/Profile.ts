import { tuning, type Style } from '@hearthgate/shared/config/tuning';
import {
  BAG_SIZE,
  CATALOGUE,
  SHAPES,
  entryOf,
  fromSliceItem,
  isGearItem,
  starterGear,
  lookOf,
  wornMods,
  wornStyle,
  wearableBy,
  type BodySlot,
  type GearItem,
  type Worn,
} from '@hearthgate/shared/sim/catalogue';
import { heroLevel, oneHeroXp, type Item } from '@hearthgate/shared/sim/gear';
import { attunementProblem, cardsProblem, defaultSlots, keepableCards, slotsProblem } from '@hearthgate/shared/sim/cards';
import { HERO_CLASSES, canWear, classFromSave, type HenchKit, type HeroClass } from '@hearthgate/shared/sim/classes';
import type { Loadout } from '@hearthgate/shared/sim/coop';
import { bagRoomOf, materialSpaces, roomFor, type Materials } from '@hearthgate/shared/sim/bagRoom';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import { jumpClass, jumpVillage, jumpWorn, jumpXp, type JumpPoint } from '@hearthgate/shared/game/jumps';
import { BUILDING_TOWN, emptyVillage, pocketSpaces, stashSpaces, tierOf, type VillageSave } from '@hearthgate/shared/game/villageSave';
import { emptyWorld, migrateVillage, openRoad, openTowns, readWorldSave, villageOf, withVillage, type WorldSave } from '@hearthgate/shared/game/worldSave';
import type { RoadId, TownId } from '@hearthgate/shared/game/towns';
import { sealLights } from '@hearthgate/shared/game/seals';
import { championPointsEarned } from '@hearthgate/shared/sim/champion';

const STORAGE_KEY = 'hearthgate.profile.v2';
/** The slice's save, read once and carried into the bag and body (T5b). */
const SLICE_KEY = 'combat-slice.profile.v1';
/**
 * Champion points' own key while they lasted (T6b). Gone with the removal item: an old one is read once,
 * its earned points paid back as coin to the hero, and removed, so the refund is paid only once.
 */
const CHAMPION_KEY = 'hearthgate.champion.v1';
/**
 * The village save before the world (P1 to towns 1). Read once, when no world is saved yet, and never
 * written or removed, so a browser that goes back to an older build still finds its village.
 */
const VILLAGE_KEY = 'hearthgate.village.v1';
/** The world save (towns 1): the towns, the purse, the roads and seals, the companions and the stash. */
const WORLD_KEY = 'hearthgate.world.v1';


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
}

/** An old save's weapon with its runes taken out (the removal item: runes are gone, the weapon stays). */
function unruned(item: GearItem): GearItem {
  if (!('runes' in item)) return item;
  const out = { ...item } as GearItem & { runes?: unknown };
  delete out.runes;
  return out;
}

function emptyBag(): (GearItem | null)[] {
  return Array.from({ length: BAG_SIZE }, () => null);
}

function fresh(): ProfileData {
  const start = starterGear();
  const bag = emptyBag();
  start.bag.forEach((item, i) => (bag[i] = item));
  return { version: 2, xp: { sword: 0, bow: 0, staff: 0 }, bag, worn: start.worn, runs: 0, wins: 0, coin: 0, name: '' };
}

/** A village's id: only its own browser knows it, so only that browser keeps what its room sends back. */
function newVillageId(): string {
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
}

function newUid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** A slice save (v1: four slots and a list of finds) as a bag and a body; its levels, runs and name carry over. */
function fromSliceSave(raw: string): ProfileData | null {
  try {
    const v1 = JSON.parse(raw) as { version: number; xp: Record<Style, number>; inventory: Item[]; equipped: Record<string, string>; runs: number; wins: number; name: string };
    if (v1.version !== 1) return null;
    const out = fresh();
    out.weaponXp = { ...out.xp, ...v1.xp };
    out.xp = oneHeroXp(out.weaponXp);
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
export type Wearer = 'me' | HenchKit;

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
  /** This browser's own village (P2): sent in the hello when joining one, and what its room sends back. */
  village: OwnVillage;

  /**
   * Set when another tab holds the save (one tab at a time, `tabLock.ts`): this tab stops writing, so the
   * tab playing is the only one that saves and nothing it saves is overwritten by a stale copy.
   */
  readOnly = false;

  /**
   * The world save (towns 1) the village is town one of. `village` is the working copy of the town
   * being played, which the rooms and screens read and change as they always have; `save` folds it
   * back into the world before writing, so the rest of the world (other towns, materials, roads,
   * seals) is kept as it was.
   */
  private world: WorldSave;

  /** Where it saves: the player's own keys, or a jump's throwaway ones (docs/jump-ins.md rule 2). */
  private readonly keys = { data: STORAGE_KEY, world: WORLD_KEY };

  /**
   * A jump (docs/jump-ins.md) plays on a throwaway hero and village built from its table, saved under
   * keys of its own: the player's real save is read for their name only and never written.
   */
  constructor(jump?: JumpPoint) {
    if (!jump) {
      this.data = Profile.load();
      Profile.refundChampion(this.data);
      this.world = Profile.loadWorld();
      this.village = Profile.townOf(this.world, this.world.at);
      return;
    }
    this.keys = { data: `hearthgate.jump.profile`, world: `hearthgate.jump.world` };
    this.data = { ...fresh(), name: Profile.load().name, xp: oneHeroXp(jumpXp(jump)), worn: jumpWorn(jump), bag: emptyBag(), potions: jump.hero.potions, heroClass: jumpClass(jump), ...(jump.hero.cards ? { cards: [...jump.hero.cards] } : {}), ...(jump.hero.slotted ? { slotted: [...jump.hero.slotted] as [string, string] } : {}), ...(jump.cleared ? { storyCleared: [...jump.cleared] } : {}) };
    this.village = jumpVillage(jump) ?? emptyVillage(`jump-${jump.id}`);
    this.world = withVillage(emptyWorld(this.village.id), this.village);
    // A jump into a town past a road (towns 4) has walked it, so the road map leads home and back.
    if (this.village.roads) this.world = { ...this.world, roads: [...this.village.roads], ...(this.village.town ? { at: this.village.town } : {}) };
  }

  /** The town being played (towns 4: the one last played, Hearthwick at first), with Marta's stash, as the page works on it. */
  private static townOf(world: WorldSave, town: TownId = 'hearthwick'): OwnVillage {
    const v: OwnVillage = villageOf(world, town);
    if (world.stash) v.stash = world.stash;
    return v;
  }

  /**
   * The world save, or the old village save migrated into one as Hearthwick (towns 1), or a new world:
   * Wren's portal and empty plots (Michael, 31 Oct, A).
   */
  private static loadWorld(): WorldSave {
    try {
      const raw = localStorage.getItem(WORLD_KEY);
      const old = localStorage.getItem(VILLAGE_KEY);
      const world = (raw === null ? null : readWorldSave(JSON.parse(raw))) ?? (old === null ? emptyWorld(newVillageId()) : migrateVillage(JSON.parse(old), newVillageId()));
      // Runes are gone (the removal): a stashed weapon comes out of its sockets bare.
      if (world.stash) world.stash = world.stash.map((i) => (i ? unruned(i) : null));
      return world;
    } catch {
      return emptyWorld(newVillageId());
    }
  }

  /**
   * Champion points are gone (the removal item; the progression note: "points already earned are refunded
   * as coin"). An old save's points, spent or not, are paid as coin onto the hero once, and the key goes.
   * The hero is written first, so a page closed in between pays at most once and never loses the coin.
   */
  private static refundChampion(data: ProfileData): void {
    try {
      const raw = localStorage.getItem(CHAMPION_KEY);
      if (raw === null) return;
      let xp = 0;
      try {
        const parsed = JSON.parse(raw) as { xp?: unknown } | null;
        if (parsed && typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)) xp = Math.max(0, parsed.xp);
      } catch {
        // A damaged key pays nothing and still goes.
      }
      data.coin += championPointsEarned(xp) * tuning.village.championRefundCoinPerPoint;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      localStorage.removeItem(CHAMPION_KEY);
    } catch {
      // Storage can be unavailable (private windows): nothing to refund from.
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
      const known = (i: GearItem | null | undefined) => (i && CATALOGUE.has(i.id) ? unruned(i) : null);
      const bag = emptyBag();
      (parsed.bag ?? []).slice(0, BAG_SIZE).forEach((i, n) => (bag[n] = known(i)));
      const worn: Worn = {};
      for (const [slot, item] of Object.entries(parsed.worn ?? {})) {
        const kept = known(item);
        if (kept) worn[slot as BodySlot] = kept;
      }
      const xp = { ...fresh().xp, ...parsed.xp };
      const weaponXp = parsed.weaponXp ?? (new Set(Object.values(xp)).size > 1 ? { ...xp } : undefined);
      const heroClass = HERO_CLASSES.includes(parsed.heroClass as HeroClass) ? parsed.heroClass : undefined;
      const out: ProfileData = { ...fresh(), ...parsed, bag, worn, weaponXp, xp: oneHeroXp(xp) };
      // Combo mastery is gone (the progression cut's removal): an old save's counts are dropped, not kept.
      delete (out as { mastery?: unknown }).mastery;
      // So are runes: the pouch goes, and a weapon comes out of its sockets bare (see `unruned`).
      delete (out as { runes?: unknown }).runes;
      // And the talent board: its ranks are dropped, nothing refunded (the progression note refunds only champion points).
      delete (out as { talents?: unknown }).talents;
      // And the specializations with their elements and trees, nothing refunded (they were free to pick).
      for (const key of ['spec', 'elements', 'tree'] as const) delete (out as { [k in typeof key]?: unknown })[key];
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
    if (this.readOnly) return;
    try {
      localStorage.setItem(this.keys.data, JSON.stringify(this.data));
      this.fold();
      localStorage.setItem(this.keys.world, JSON.stringify(this.world));
    } catch {
      // Storage can be unavailable (private windows); progress just won't persist.
    }
  }

  /** The towns this world has opened (towns 4), Hearthwick first: the road map's. */
  get towns(): TownId[] {
    return openTowns(this.world);
  }

  /** The roads walked (towns 4). */
  get roads(): RoadId[] {
    return [...this.world.roads];
  }

  /** The Hearthgate's seals as this player's progress lights them (towns 8): the working town's tiers count. */
  get seals(): ReturnType<typeof sealLights> {
    const { stash: _stash, ...town } = this.village;
    return sealLights(withVillage(this.world, town), this.data.storyCleared ?? []);
  }

  /**
   * Play another town (towns 4): the one being played is folded back into the world, then the other's
   * save is the working copy, and the world remembers it for a reload. A town this world has not opened
   * (a friend's Mossford) leaves the page on the town it was in: its save is not the room's anyway.
   */
  goTo(town: TownId): void {
    if (!this.world.towns[town]) return;
    this.fold();
    const stash = this.village.stash;
    this.village = { ...villageOf(this.world, town), ...(stash ? { stash } : {}) };
    if (town === 'hearthwick') delete this.world.at;
    else this.world.at = town;
    this.save();
  }

  /** A road walked to its gatehouse in this world (towns 4): opened, the town past it with it, saved at once. */
  walkRoad(road: RoadId): void {
    this.fold();
    this.world = openRoad(this.world, road);
    this.village = { ...this.village, roads: [...this.world.roads] };
    this.save();
  }

  /** The working copy of the town folded into the world, as `save` does before writing. */
  private fold(): void {
    const { stash, ...town } = this.village;
    this.world = { ...withVillage(this.world, town), ...(stash ? { stash } : {}) };
  }

  reset(): void {
    this.data = fresh();
    this.world = emptyWorld(newVillageId());
    this.village = Profile.townOf(this.world);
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
  henchWorn(kit: HenchKit): Worn {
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

  /** What this player brings into a fight (their own, also in co-op): levels, worn gear and name. */
  loadout(): Loadout {
    const mods = wornMods(this.data.worn);
    return {
      name: this.data.name || 'Player',
      xp: { ...this.data.xp },
      ...(this.data.heroClass ? { heroClass: this.data.heroClass } : {}),
      ...(this.data.heroClass && this.data.cards?.length ? { cards: [...this.data.cards] } : {}),
      ...(this.data.heroClass && this.data.slotted ? { slotted: [this.data.slotted[0], this.data.slotted[1]] as [string, string] } : {}),
      ...(this.data.heroClass && this.data.attunement ? { attunement: this.data.attunement } : {}),
      mods,
      maxHp: tuning.combat.heroMaxHp + mods.maxHp,
      look: lookOf(this.data.worn),
      ...(this.data.potions ? { potions: this.data.potions } : {}),
      ...(this.data.bluePotions ? { bluePotions: this.data.bluePotions } : {}),
      ...(this.alchemy() ? { alchemy: this.alchemy() } : {}),
      bagRoom: bagRoomOf(this.emptyPastPocket(), this.materials()),
    };
  }

  /**
   * Mossford's Alchemist tier in this world (towns 5), which lengthens the belt and strengthens potions
   * wherever the hero goes: the town being played if it is Mossford (its tiers are fresher than the
   * world's copy), else the world's.
   */
  alchemy(): number {
    const town = BUILDING_TOWN.alchemist;
    const tiers = (this.village.town ?? 'hearthwick') === town ? this.village.tiers : this.world.towns[town]?.tiers;
    return tiers ? tierOf(tiers, 'alchemist') : 0;
  }

  /** Pull XP earned in the sim back into the profile. */
  syncFrom(p: PlayerState): void {
    this.data.xp = { ...p.xp };
    this.data.potions = p.potions ?? 0;
    this.data.bluePotions = p.bluePotions ?? 0;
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
