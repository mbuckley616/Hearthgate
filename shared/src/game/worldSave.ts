import type { HenchKit } from '../sim/classes';
import { CATALOGUE, type GearItem, type Worn } from '../sim/catalogue';
import { readHenchGear } from '../net/validate';
import { emptyVillage, MATERIALS, readVillageSave, type BuildingId, type Material, type Materials, type VillageSave } from './villageSave';

/**
 * The world save (towns 1; docs/towns.md, approved 4 Dec): what was the village save becomes town one
 * of a chain of towns. The player's browser keeps it under its own key; rooms never see it whole. A
 * village room still takes one `VillageSave` in the hello (the town being played, `villageOf`) and
 * sends back only what it does today, which `withVillage` folds in again, so the wire is unchanged.
 *
 * What is whose follows the note: tiers are each town's; the purse (lumber, stone and the four
 * materials) is the player's, so a run anywhere pays toward any town; the companions (who is hired,
 * their banked XP and gear) go where the player goes, since the Tavern's tiers count "everywhere";
 * Marta's stash is one stash behind every town's strongbox, its size still Hearthwick's Storehouse.
 */

export const WORLD_VERSION = 1;

/** The towns in the order their roads reach them; working names (towns.md, The four towns). */
export const TOWNS = ['hearthwick', 'mossford', 'cinderholt', 'rimeholm'] as const;
export type TownId = (typeof TOWNS)[number];

export { MATERIALS, type Material };
export const TOWN_MATERIAL: Record<TownId, Material> = { hearthwick: 'graveSilver', mossford: 'heartwood', cinderholt: 'emberOre', rimeholm: 'rimeCrystal' };

/** The player's purse: lumber, stone and the four materials, shared by every town. */
export type Purse = { lumber: number; stone: number } & Record<Material, number>;

/** The roads, each from a town's gate; Rimeholm's leads to the Hearthgate. */
export const ROADS = ['hearthwick-mossford', 'mossford-cinderholt', 'cinderholt-rimeholm', 'rimeholm-hearthgate'] as const;
export type RoadId = (typeof ROADS)[number];

/** A seal on the Hearthgate (towns.md): an ember when the town's last boss falls, full when its own building is tier IV. */
export type SealLight = 'ember' | 'full';

/** One town: its buildings' tiers. Today every town names the village's four; town two's own buildings are towns 5's. */
export interface TownSave {
  tiers: Record<BuildingId, number>;
}

export interface WorldSave {
  version: typeof WORLD_VERSION;
  /** Which browser's world this is; the village id the rooms already match on (`VillageSave.id`). */
  id: string;
  /** The towns opened, Hearthwick always. */
  towns: { hearthwick: TownSave } & Partial<Record<TownId, TownSave>>;
  purse: Purse;
  /** Roads walked to their end, opening the town past them (towns 4 builds them). */
  roads: RoadId[];
  /** Each town's seal, absent while dark. */
  seals: Partial<Record<TownId, SealLight>>;
  /** The kits hired and not dismissed. */
  hired?: HenchKit[];
  /** The henchmen's banked XP, by kit. */
  hench?: Partial<Record<HenchKit, number>>;
  /** What each kit's henchman wears. */
  gear?: Partial<Record<HenchKit, Worn>>;
  /** Marta's stash: only the owner's browser holds it, never sent. */
  stash?: (GearItem | null)[];
}

const MAX_STOCK = 10_000_000;

/** Gear is plain JSON; shared/ is typed against the ES library alone, which has no structuredClone. */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function emptyPurse(): Purse {
  return { lumber: 0, stone: 0, graveSilver: 0, heartwood: 0, emberOre: 0, rimeCrystal: 0 };
}

/** A new world: Hearthwick as a new village starts (Wren's portal and plots), an empty purse, nothing opened. */
export function emptyWorld(id: string): WorldSave {
  return { version: WORLD_VERSION, id, towns: { hearthwick: { tiers: { ...emptyVillage(id).tiers } } }, purse: emptyPurse(), roads: [], seals: {} };
}

/** The stash as the page has always read it: an item the catalogue no longer knows leaves its space empty. */
function readStash(v: unknown): (GearItem | null)[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.map((i) => (i && typeof i === 'object' && typeof (i as GearItem).id === 'string' && typeof (i as GearItem).uid === 'string' && CATALOGUE.has((i as GearItem).id) ? (i as GearItem) : null));
}

/**
 * A village save from before the world (P1 to towns 1), read as leniently as the page always read it,
 * as the world it becomes: its tiers Hearthwick's, its lumber and stone the purse's, its companions
 * and stash the player's. A part that fails its check is left out and the rest kept, never the whole
 * save lost for one bad field. `fallbackId` names a save too old to have an id (P1's).
 */
export function migrateVillage(raw: unknown, fallbackId: string): WorldSave {
  const v = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(MAX_STOCK, Math.max(0, Math.round(x))) : 0);
  const id = typeof v.id === 'string' && /^[\w-]{1,32}$/.test(v.id) ? v.id : fallbackId;
  // P1's save had only lumber and stone; it had every building, so a tier it leaves out is the first.
  const base = { id, lumber: n(v.lumber), stone: n(v.stone), tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 } };
  const tiers = typeof v.tiers === 'object' && v.tiers !== null ? { ...base.tiers, ...(v.tiers as object) } : base.tiers;
  const hired = v.hired !== undefined ? { hired: v.hired } : {};
  const hench = v.hench !== undefined ? { hench: v.hench } : {};
  const read: VillageSave =
    readVillageSave({ ...base, tiers, ...hench, ...hired }) ??
    readVillageSave({ ...base, tiers, ...hench }) ??
    readVillageSave({ ...base, tiers, ...hired }) ??
    readVillageSave({ ...base, tiers }) ??
    base;
  const world = emptyWorld(id);
  world.towns.hearthwick = { tiers: { ...read.tiers } };
  world.purse.lumber = read.lumber;
  world.purse.stone = read.stone;
  if (read.hired) world.hired = [...read.hired];
  if (read.hench) world.hench = { ...read.hench };
  // What the henchmen wear (Michael, 4 Dec), checked as the server checks it: a kit whose gear fails keeps none.
  const gear = readHenchGear(v.gear);
  if (gear) world.gear = gear;
  const stash = readStash(v.stash);
  if (stash) world.stash = stash;
  return world;
}

function readTown(v: unknown): TownSave | null {
  if (typeof v !== 'object' || v === null) return null;
  // The tier checks are the village save's: borrow them with a stand-in id and purse.
  const read = readVillageSave({ id: 'town', lumber: 0, stone: 0, tiers: (v as Record<string, unknown>).tiers });
  return read ? { tiers: read.tiers } : null;
}

/**
 * A world save from storage, or null when it is not one (not an object, another version, no id, no
 * Hearthwick). Past those, a part that fails its check is dropped and the rest kept, as the village
 * save always was: a bad henchman's gear or a road nobody has costs that part, never the world.
 */
export function readWorldSave(raw: unknown): WorldSave | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  if (o.version !== WORLD_VERSION) return null;
  if (typeof o.id !== 'string' || !/^[\w-]{1,32}$/.test(o.id)) return null;
  const towns = (typeof o.towns === 'object' && o.towns !== null ? o.towns : {}) as Record<string, unknown>;
  const hearthwick = readTown(towns.hearthwick);
  if (!hearthwick) return null;
  const world = emptyWorld(o.id);
  world.towns.hearthwick = hearthwick;
  for (const t of TOWNS) {
    if (t === 'hearthwick' || towns[t] === undefined) continue;
    const town = readTown(towns[t]);
    if (town) world.towns[t] = town;
  }
  const purse = (typeof o.purse === 'object' && o.purse !== null ? o.purse : {}) as Record<string, unknown>;
  for (const k of Object.keys(world.purse) as (keyof Purse)[]) {
    const x = purse[k];
    if (typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_STOCK) world.purse[k] = x;
  }
  if (Array.isArray(o.roads)) world.roads = ROADS.filter((r) => (o.roads as unknown[]).includes(r));
  if (typeof o.seals === 'object' && o.seals !== null) {
    for (const t of TOWNS) {
      const s = (o.seals as Record<string, unknown>)[t];
      if (s === 'ember' || s === 'full') world.seals[t] = s;
    }
  }
  // The companions are checked by the village save's own readers, one at a time.
  const companions = (part: Record<string, unknown>) => readVillageSave({ id: o.id, lumber: 0, stone: 0, tiers: hearthwick.tiers, ...part });
  const hired = o.hired !== undefined ? companions({ hired: o.hired })?.hired : undefined;
  if (hired) world.hired = hired;
  const hench = o.hench !== undefined ? companions({ hench: o.hench })?.hench : undefined;
  if (hench && Object.keys(hench).length > 0) world.hench = hench;
  const gear = readHenchGear(o.gear);
  if (gear) world.gear = gear;
  const stash = readStash(o.stash);
  if (stash) world.stash = stash;
  return world;
}

/**
 * The village save a room is sent for one town (the hello's, unchanged on the wire): the town's tiers,
 * the purse's lumber and stone, the companions. The stash never leaves the browser and is not in it.
 */
export function villageOf(world: WorldSave, town: TownId = 'hearthwick'): VillageSave {
  const t = world.towns[town] ?? world.towns.hearthwick;
  return {
    id: world.id,
    lumber: world.purse.lumber,
    stone: world.purse.stone,
    tiers: { ...t.tiers },
    ...(world.hench ? { hench: { ...world.hench } } : {}),
    ...(world.hired ? { hired: [...world.hired] } : {}),
    ...(world.gear ? { gear: clone(world.gear) } : {}),
    ...materialsOf(world),
  };
}

/** The purse's materials as a village save carries them (towns 2): only those held, none at all when none are. */
function materialsOf(world: WorldSave): { materials?: Materials } {
  const m: Materials = {};
  for (const k of MATERIALS) if (world.purse[k] > 0) m[k] = world.purse[k];
  return Object.keys(m).length > 0 ? { materials: m } : {};
}

/**
 * The world with one town's village save folded back in (what its room sent, what the page changed):
 * the tiers the town's, lumber and stone the purse's, the companions the player's. Everything else
 * (other towns, the materials, roads, seals, the stash) is the world's as it was.
 */
export function withVillage(world: WorldSave, v: VillageSave, town: TownId = 'hearthwick'): WorldSave {
  const out: WorldSave = { ...world, towns: { ...world.towns, [town]: { tiers: { ...v.tiers } } }, purse: { ...world.purse, lumber: v.lumber, stone: v.stone } };
  delete out.hired;
  delete out.hench;
  delete out.gear;
  if (v.hired) out.hired = [...v.hired];
  if (v.hench) out.hench = { ...v.hench };
  if (v.gear) out.gear = clone(v.gear);
  // The town carries the purse's materials whole (towns 2): what it leaves out is none.
  for (const k of MATERIALS) out.purse[k] = v.materials?.[k] ?? 0;
  return out;
}
