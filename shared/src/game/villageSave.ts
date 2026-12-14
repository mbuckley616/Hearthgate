import { tuning } from '../config/tuning';
import { beltMaxAt, potencyAt } from '../sim/alchemy';
import { HENCH_KITS, isHenchKit, type HenchKit } from '../sim/classes';
import type { Building } from '../level/village';
import type { GearItem, Worn } from '../sim/catalogue';
import { DIFFICULTIES, maxDifficulty } from './portalChoice';
import { isRoad, isTown, ROADS, type RoadId, type TownId } from './towns';

/**
 * The host's village (P2; Michael, 28 Oct: in the browser until Phase 3). The host's browser keeps it
 * under its own key beside the hero and sends it in its hello when it joins a village room; the room
 * checks it, holds it, adds what the run banks, and sends it back to every player there. Only the
 * browser whose save it is (`id`) keeps what comes back, so a visitor's own village never changes.
 */

export type BuildingId = Building['id'];

/** Each town's material (towns.md): grave silver, heartwood, ember ore, rime crystal. */
export const MATERIALS = ['graveSilver', 'heartwood', 'emberOre', 'rimeCrystal'] as const;
export type Material = (typeof MATERIALS)[number];
export type Materials = Partial<Record<Material, number>>;
/** Hearthwick's four: every save names their tiers. */
export const BUILDINGS = ['shrine', 'store', 'storehouse', 'tavern'] as const satisfies readonly BuildingId[];
export type CoreBuildingId = (typeof BUILDINGS)[number];
/**
 * A town's own building past Hearthwick's four (towns.md, "The four towns"): Mossford's Alchemist
 * (towns 5). A save names its tier once it stands; absent is a plot.
 */
export const TOWN_BUILDINGS = ['alchemist'] as const satisfies readonly BuildingId[];
export type TownBuildingId = (typeof TOWN_BUILDINGS)[number];
/** Every building a save may name. */
export const ALL_BUILDINGS: readonly BuildingId[] = [...BUILDINGS, ...TOWN_BUILDINGS];
/** Which town's own building each is: it is built only there. */
export const BUILDING_TOWN: Record<TownBuildingId, TownId> = { alchemist: 'mossford' };
/** A town's tiers: Hearthwick's four always, a town's own building once it is raised. */
export type Tiers = Record<CoreBuildingId, number> & Partial<Record<TownBuildingId, number>>;
/** A building's tier in a save, a town's own building a plot (0) until raised. */
export const tierOf = (tiers: Tiers, b: BuildingId): number => tiers[b] ?? 0;
/** Whether this building can be raised in this town: Hearthwick's four anywhere today, a town's own building only there. */
export const buildsHere = (b: BuildingId, town: TownId | undefined): boolean =>
  !(TOWN_BUILDINGS as readonly string[]).includes(b) || BUILDING_TOWN[b as TownBuildingId] === (town ?? 'hearthwick');

export interface VillageSave {
  /** Which browser's village this is: made once when the save is, never shown to anyone else. */
  id: string;
  lumber: number;
  stone: number;
  /**
   * Each starting building's tier, 1 to village.maxTier (P4 spends lumber, stone and coin on them);
   * 0 is an empty plot (Michael, 31 Oct, A), which the shrine never is.
   */
  tiers: Tiers;
  /**
   * The Tavern's henchmen's XP, by kit (P12; one name a kit, HIRES): banked with a floor as finds are,
   * so a hire comes back at the level it banked. Absent until one has banked.
   */
  hench?: Partial<Record<HenchKit, number>>;
  /**
   * The kits the owner has hired at the Tavern and not dismissed (3 Dec playtest: "I am constantly having
   * to re-hire companions"). A fresh village room welcomes them back at their banked XP for no coin.
   */
  hired?: HenchKit[];
  /**
   * What each kit's henchman wears (Michael, 4 Dec: "allow you to place your items on your henchmen"),
   * put on from the owner's bag on the hero screen. Kept in the owner's browser; the room reads it
   * from the hello (validate.ts, readHenchGear) only to dress the hires a fresh room welcomes back,
   * and never sends it to anyone. Never lost on a wipe, as a player's worn gear is not.
   */
  gear?: Partial<Record<HenchKit, Worn>>;
  /**
   * The purse's four materials (towns 2), the world's (towns 1), sent with the town so a room can add
   * what a run banks and a tier III or IV build can pay for them. Absent is none of any.
   */
  materials?: Materials;
  /** Which town this is (towns 4): Hearthwick when absent, as every save before roads. */
  town?: TownId;
  /**
   * The roads the owner has walked to their gatehouse (towns 4), the world's, sent with every town so
   * its room knows which towns the gate's road map may travel to and whether tier III and IV ask
   * other towns' materials yet (Michael, 7 Dec, B). Absent is none.
   */
  roads?: RoadId[];
  /**
   * Hearthwick's Tavern tier, sent with another town's save (towns 4): its companions' count, cap and
   * quickness count everywhere (towns.md, "The four towns"), so a party in Mossford, whose own Tavern is
   * a plot, keeps the hires it came with.
   */
  tavern?: number;
}

/** The Tavern tier a village's companions answer to: Hearthwick's, wherever the party is (towns 4). */
export const companionTier = (save: Pick<VillageSave, 'tiers' | 'tavern'>): number => save.tavern ?? save.tiers.tavern;

/** What every player in the village is sent: the save without its owner's id, and the store's shelves today (P5). */
export type VillageView = Omit<VillageSave, 'id'> & { stock?: GearItem[] };

/**
 * A new village (Michael, 31 Oct, A): Wren's portal and, with village.startWithPlots, empty plots for
 * the other three, each raised by its first build.
 */
export function emptyVillage(id: string): VillageSave {
  const t = tuning.village.startWithPlots ? 0 : 1;
  return { id, lumber: 0, stone: 0, tiers: { shrine: 1, store: t, storehouse: t, tavern: t } };
}

/** The lowest tier a building may stand at: the shrine is always built, the others may be a plot. */
export const minTier = (b: BuildingId) => (b === 'shrine' ? 1 : 0);

/** The buildings still an empty plot. */
export const plotsOf = (tiers: Tiers): CoreBuildingId[] => BUILDINGS.filter((b) => tiers[b] < 1);

const MAX_STOCK = 10_000_000;

/**
 * A village save from a hello, or null: an id, whole lumber and stone within bounds, and every tier
 * one there is. Until P4 sets prices no tier can be checked against what it cost.
 */
export function readVillageSave(v: unknown): VillageSave | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[\w-]{1,32}$/.test(o.id)) return null;
  const count = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_STOCK ? x : null);
  const lumber = count(o.lumber);
  const stone = count(o.stone);
  if (lumber === null || stone === null) return null;
  if (typeof o.tiers !== 'object' || o.tiers === null) return null;
  const given = o.tiers as Record<string, unknown>;
  if (Object.keys(given).some((k) => !ALL_BUILDINGS.includes(k as BuildingId))) return null;
  // A save from before the plots names every tier; one that leaves a building out had it built.
  const tiers: Tiers = { shrine: 1, store: 1, storehouse: 1, tavern: 1 };
  for (const b of TOWN_BUILDINGS) {
    const t = given[b];
    if (t === undefined) continue;
    if (typeof t !== 'number' || !Number.isInteger(t) || t < 0 || t > tuning.village.maxTier) return null;
    if (t > 0) tiers[b] = t;
  }
  for (const b of BUILDINGS) {
    const t = given[b];
    if (t === undefined) continue;
    if (typeof t !== 'number' || !Number.isInteger(t) || t < minTier(b) || t > tuning.village.maxTier) return null;
    tiers[b] = t;
  }
  const hench = readHench(o.hench);
  if (hench === null) return null;
  const hired = readHired(o.hired);
  if (hired === null) return null;
  const materials = readMaterials(o.materials);
  if (materials === null) return null;
  if (o.town !== undefined && !isTown(o.town)) return null;
  const town = o.town !== undefined && o.town !== 'hearthwick' ? { town: o.town as TownId } : {};
  if (o.roads !== undefined && (!Array.isArray(o.roads) || !o.roads.every(isRoad))) return null;
  if (o.tavern !== undefined && (typeof o.tavern !== 'number' || !Number.isInteger(o.tavern) || o.tavern < 0 || o.tavern > tuning.village.maxTier)) return null;
  const tavern = typeof o.tavern === 'number' && town.town ? { tavern: o.tavern } : {};
  const roads = Array.isArray(o.roads) && o.roads.length > 0 ? { roads: ROADS.filter((r) => (o.roads as unknown[]).includes(r)) } : {};
  return { id: o.id, lumber, stone, tiers, ...(hench ? { hench } : {}), ...(hired ? { hired } : {}), ...(materials ? { materials } : {}), ...town, ...roads, ...tavern };
}

/** Materials from a save: whole, within bounds, by a material there is; undefined when absent, null when wrong. */
function readMaterials(v: unknown): Materials | undefined | null {
  if (v === undefined) return undefined;
  if (typeof v !== 'object' || v === null) return null;
  const out: Materials = {};
  for (const [k, x] of Object.entries(v)) {
    if (!(MATERIALS as readonly string[]).includes(k) || typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > MAX_STOCK) return null;
    if (x > 0) out[k as Material] = x;
  }
  return out;
}

/** How much of a material the save holds. */
export const materialOf = (save: { materials?: Materials }, m: Material): number => save.materials?.[m] ?? 0;

/** The kits hired, from a save: each a kit there is, once; undefined when absent, null when wrong. */
function readHired(v: unknown): HenchKit[] | undefined | null {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length > HENCH_KITS.length) return null;
  if (v.some((k, i) => !isHenchKit(k) || v.indexOf(k) !== i)) return null;
  return [...(v as HenchKit[])];
}

/** Henchmen's XP from a save: whole, within bounds, by a kit there is; undefined when absent, null when wrong. */
function readHench(v: unknown): Partial<Record<HenchKit, number>> | undefined | null {
  if (v === undefined) return undefined;
  if (typeof v !== 'object' || v === null) return null;
  const out: Partial<Record<HenchKit, number>> = {};
  for (const [k, x] of Object.entries(v)) {
    if (!isHenchKit(k) || typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > MAX_STOCK * 100) return null;
    out[k] = Math.floor(x);
  }
  return out;
}

export function villageView(save: VillageSave): VillageView {
  return {
    lumber: save.lumber,
    stone: save.stone,
    tiers: { ...save.tiers },
    ...(save.hench ? { hench: { ...save.hench } } : {}),
    ...(save.hired ? { hired: [...save.hired] } : {}),
    ...(save.materials ? { materials: { ...save.materials } } : {}),
    // Which town and which roads (towns 4): the keepers' prices and the gate's road map read them.
    ...(save.town ? { town: save.town } : {}),
    ...(save.roads ? { roads: [...save.roads] } : {}),
    ...(save.tavern !== undefined ? { tavern: save.tavern } : {}),
  };
}

/** The highest level the Tavern's henchmen reach at this tier (P12). */
export function henchmanCap(tavernTier: number): number {
  const max = tuning.progression.maxLevel;
  return tavernTier >= tuning.village.maxTier ? max : Math.min(max, Math.max(0, tavernTier) * tuning.village.henchmanCapPerTier);
}

/**
 * A floor banked with henchmen in the party (P12): each kit keeps the most XP it has banked. Their XP
 * is capped in the fight already, so what comes here is never past the Tavern's cap.
 */
export function bankHenchmen(save: VillageSave, hench: readonly { style: HenchKit; xp: number }[]): boolean {
  let changed = false;
  for (const h of hench) {
    const xp = Math.floor(h.xp);
    if (xp <= (save.hench?.[h.style] ?? 0)) continue;
    save.hench = { ...save.hench, [h.style]: xp };
    changed = true;
  }
  return changed;
}

export interface Cost {
  lumber: number;
  stone: number;
  coin: number;
  /** Other towns' materials a tier III or IV asks (towns 2), absent when none. */
  materials?: Materials;
}

/** Each material's name as a villager says it. */
export const MATERIAL_NAMES: Record<Material, string> = { graveSilver: 'grave silver', heartwood: 'heartwood', emberOre: 'ember ore', rimeCrystal: 'rime crystal' };

/**
 * What a town's tier III and IV also ask (docs/towns.md, approved 4 Dec): one other town's material,
 * then two, so the best upgrades are always paid partly in old dungeons, and a road's shrine tier
 * never needs a material from past it.
 */
export const TIER_MATERIALS: Record<'hearthwick' | 'mossford' | 'cinderholt' | 'rimeholm', { 3: Material[]; 4: Material[] }> = {
  hearthwick: { 3: ['heartwood'], 4: ['heartwood', 'rimeCrystal'] },
  mossford: { 3: ['graveSilver'], 4: ['emberOre', 'rimeCrystal'] },
  cinderholt: { 3: ['heartwood'], 4: ['graveSilver', 'heartwood'] },
  rimeholm: { 3: ['emberOre'], 4: ['graveSilver', 'emberOre'] },
};

/**
 * Whether tier III and IV ask other towns' materials (towns 2) in this village: from the day the road to
 * Mossford is walked (Michael, 7 Dec, B: "on when the road to Mossford opens"), or always with the
 * panel's `village.materialPrices`, kept as the switch to try it early.
 */
export function materialPricesOn(view: Pick<VillageSave, 'roads'>): boolean {
  return tuning.village.materialPrices || !!view.roads?.includes('hearthwick-mossford');
}

/** What raising a building to `tier` costs (P4): tier 2's price, upgradeGrowth more each tier after, and from III other towns' materials (towns 2). */
export function upgradeCost(tier: number, town: keyof typeof TIER_MATERIALS = 'hearthwick', materials = tuning.village.materialPrices): Cost {
  const v = tuning.village;
  // A plot's first build (Michael, 31 Oct, A) costs a little lumber and stone.
  if (tier <= 1) return { lumber: v.plotLumber, stone: v.plotStone, coin: v.plotCoin };
  const k = Math.pow(v.upgradeGrowth, Math.max(0, tier - 2));
  const cost: Cost = { lumber: Math.round(v.upgradeLumber * k), stone: Math.round(v.upgradeStone * k), coin: Math.round(v.upgradeCoin * k) };
  if (materials && (tier === 3 || tier === 4)) {
    const each = tier === 3 ? v.materialTierIII : v.materialTierIV;
    if (each > 0) cost.materials = Object.fromEntries(TIER_MATERIALS[town][tier].map((m) => [m, each]));
  }
  return cost;
}

/** What raising a building in this village to `tier` costs: its town's materials, once its owner has walked the road (towns 4). */
export function villageUpgradeCost(view: Pick<VillageSave, 'town' | 'roads'>, tier: number): Cost {
  return upgradeCost(tier, view.town ?? 'hearthwick', materialPricesOn(view));
}

/** Why the owner cannot raise this building now, or null: the top tier, or too little of something. */
export function upgradeProblem(view: VillageView, building: BuildingId, coin: number): string | null {
  if (!buildsHere(building, view.town)) return 'not built in this town';
  const tier = tierOf(view.tiers, building);
  if (tier >= tuning.village.maxTier) return 'at its highest tier';
  const c = villageUpgradeCost(view, tier + 1);
  if (view.lumber < c.lumber) return `${c.lumber - view.lumber} more lumber`;
  if (view.stone < c.stone) return `${c.stone - view.stone} more stone`;
  for (const m of MATERIALS) {
    const need = c.materials?.[m] ?? 0;
    if (materialOf(view, m) < need) return `${need - materialOf(view, m)} more ${MATERIAL_NAMES[m]}`;
  }
  if (coin < c.coin) return `${c.coin - coin} more coin`;
  return null;
}

/** Raise a building a tier, paying its lumber, stone and materials (the coin is the owner's, in their save). */
export function applyUpgrade(save: VillageSave, building: BuildingId): Cost {
  const c = villageUpgradeCost(save, tierOf(save.tiers, building) + 1);
  save.lumber -= c.lumber;
  save.stone -= c.stone;
  if (c.materials) {
    const left: Materials = {};
    for (const m of MATERIALS) {
      const n = materialOf(save, m) - (c.materials[m] ?? 0);
      if (n > 0) left[m] = n;
    }
    save.materials = left;
  }
  save.tiers[building] = tierOf(save.tiers, building) + 1;
  return c;
}

/** The highest portal tier the shrine opens (P7): one above its own. */
export const shrinePortalTier = (tier: number) => tier + 1;
/** Henchmen the tavern hires: none at tier I, then one a tier to three (G2; Michael, 2 Nov); tier 4 makes them quicker. */
export const tavernHenchmen = (tier: number) => Math.max(0, Math.min(3, tier - 1));
/** Items the store stocks a day (P5). */
export const storeStock = (tier: number) => (tier < 1 ? 0 : tuning.village.stockBase + (tier - 1) * tuning.village.stockPerTier);
/** Spaces in the storehouse's stash (P9). */
export const stashSpaces = (tier: number) => (tier < 1 ? 0 : tuning.village.stashBase + (tier - 1) * tuning.village.stashPerTier);
/**
 * The bag's safe pocket (D5): its first spaces, never lost on a wipe. A Storehouse still a plot keeps
 * the first tier's, so a new hero's first wipe never takes the bow and staff they started with.
 */
export const pocketSpaces = (tier: number) => Math.min(28, tuning.village.pocketBase + (Math.max(1, tier) - 1) * tuning.village.pocketPerTier);

/**
 * How a building looks at a tier (Michael, 1 Nov, A): each its own trade from the first build, and one
 * step at villageLook.stepTier. Only the views read it; the shrine keeps its stone at every tier.
 */
export interface BuildingLook {
  /** Walls of dressed stone rather than timber and plaster (the Storehouse's strongroom). */
  stone: boolean;
  /** A stone ground floor under the timber (the Tavern's). */
  stoneBase: boolean;
  /** Dormers on the roof: rooms upstairs (the Store's and the Tavern's second storey). */
  dormers: boolean;
  /** Chimneys on the ridge. */
  chimneys: number;
}

export function buildingLook(building: BuildingId, tier: number): BuildingLook {
  const up = tier >= tuning.villageLook.stepTier;
  switch (building) {
    case 'shrine':
      return { stone: true, stoneBase: false, dormers: false, chimneys: 0 };
    case 'storehouse':
      return { stone: up, stoneBase: false, dormers: false, chimneys: 0 };
    case 'store':
      return { stone: false, stoneBase: false, dormers: up, chimneys: up ? 1 : 0 };
    case 'tavern':
      return { stone: false, stoneBase: up, dormers: up, chimneys: up ? 2 : 1 };
    case 'alchemist':
      return { stone: up, stoneBase: !up, dormers: false, chimneys: 1 };
  }
}

/** What a building does at a tier, in a villager's words. */
export function tierGives(building: BuildingId, tier: number): string {
  if (tier < 1) return 'an empty plot, waiting to be built';
  switch (building) {
    case 'shrine':
      return `portals as hard as ${DIFFICULTIES[maxDifficulty(tier)].name}`;
    case 'store':
      return `${storeStock(tier)} items on the shelves each day`;
    case 'storehouse':
      return `${stashSpaces(tier)} spaces to keep things in, and a pocket of ${pocketSpaces(tier)} no wipe can take`;
    case 'tavern': {
      const n = tavernHenchmen(tier);
      const cap = `, up to level ${henchmanCap(tier)}`;
      if (n === 0) return 'a fire and a bed; henchmen for hire from tier II';
      return tier >= 4 ? `three henchmen, quicker on their feet${cap}` : `${n} ${n === 1 ? 'henchman' : 'henchmen'} for hire${cap}`;
    }
    case 'alchemist': {
      const strength = Math.round((potencyAt(tier) - 1) * 100);
      return `potions ${strength}% stronger and a belt of ${beltMaxAt(tier)} of each, wherever you go`;
    }
  }
}
