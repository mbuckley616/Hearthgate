/**
 * The towns and the roads between them (docs/towns.md, approved 4 Dec): names only, so the village
 * save, the world save, the run plan and the room rules can all say which town or road without
 * importing each other. Working names, in the order their roads reach them.
 */

export const TOWNS = ['hearthwick', 'mossford', 'cinderholt', 'rimeholm'] as const;
export type TownId = (typeof TOWNS)[number];

export const isTown = (v: unknown): v is TownId => typeof v === 'string' && (TOWNS as readonly string[]).includes(v);

/** Each town as a sign says it. */
export const TOWN_NAMES: Record<TownId, string> = { hearthwick: 'Hearthwick', mossford: 'Mossford', cinderholt: 'Cinderholt', rimeholm: 'Rimeholm' };

/** The roads, each from a town's gate; Rimeholm's leads to the Hearthgate. */
export const ROADS = ['hearthwick-mossford', 'mossford-cinderholt', 'cinderholt-rimeholm', 'rimeholm-hearthgate'] as const;
export type RoadId = (typeof ROADS)[number];

export const isRoad = (v: unknown): v is RoadId => typeof v === 'string' && (ROADS as readonly string[]).includes(v);

/**
 * Where each road runs and what its gate wants (towns.md, "The road onward"): the town it leaves, the
 * town at its gatehouse, the stretches it has (two on the first road, three after), and the shrine
 * tier the town it leaves must stand at. The last road, to the Hearthgate, is a later note's and has
 * no town at its end, so no road here leads to it yet.
 */
export interface RoadDef {
  from: TownId;
  to: TownId;
  stretches: number;
  shrine: number;
  /** The story dungeon whose fall opens the gate (the town's last boss). */
  lastBoss: string;
}

export const ROAD_DEFS: Partial<Record<RoadId, RoadDef>> = {
  'hearthwick-mossford': { from: 'hearthwick', to: 'mossford', stretches: 2, shrine: 2, lastBoss: 'hollow-crown' },
};

/** The road out of a town's gate, if one is built. */
export function roadFrom(town: TownId): RoadId | null {
  for (const r of ROADS) if (ROAD_DEFS[r]?.from === town) return r;
  return null;
}

/** The road whose gatehouse is this town's, if one is built. */
export function roadTo(town: TownId): RoadId | null {
  for (const r of ROADS) if (ROAD_DEFS[r]?.to === town) return r;
  return null;
}

/** The towns a set of walked roads has opened, Hearthwick always first. */
export function townsOpened(roads: readonly RoadId[]): TownId[] {
  return TOWNS.filter((t) => t === 'hearthwick' || roads.some((r) => ROAD_DEFS[r]?.to === t));
}
