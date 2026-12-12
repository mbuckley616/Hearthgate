import type { BuildingId } from './villageSave';
import { tierOf } from './villageSave';
import { ROAD_DEFS, roadFrom, TOWNS, type TownId } from './towns';
import type { SealLight, WorldSave } from './worldSave';

/**
 * The Hearthgate's four seals (towns 8; docs/towns.md, "The Hearthgate"): a seal lights in two steps,
 * an ember when its town's last boss falls, full in the town's colour when its own building stands at
 * tier IV. Both are the player's own progress (the boss as the browser's story progress, the tiers as
 * the world save's), so the light is worked out from the save wherever it is shown, never sent.
 */

/** Each town's own building (towns.md, "The four towns"): the Forge and the Enchanter come with their towns. */
export const TOWN_OWN_BUILDING: Record<TownId, BuildingId | null> = { hearthwick: 'tavern', mossford: 'alchemist', cinderholt: null, rimeholm: null };

/** The tier at which a town's own building lights its seal full. */
export const SEAL_FULL_TIER = 4;

/** Each seal's light in town colours, the ember the same for all (the skyline and the menus draw these). */
export const SEAL_COLOUR: Record<TownId, number> = { hearthwick: 0xffc24a, mossford: 0x6fe08a, cinderholt: 0xff6a2a, rimeholm: 0x8fd8ff };
export const SEAL_EMBER = 0xb8441c;

/** The story dungeon whose fall is a town's last boss: the one its onward road waits on; none until that road is built. */
export function lastBossOf(town: TownId): string | null {
  const road = roadFrom(town);
  return road ? (ROAD_DEFS[road]?.lastBoss ?? null) : null;
}

/**
 * Every seal's light from the world and the story dungeons cleared. A seal never goes dark again: one the
 * save already holds lit keeps at least that light. Full needs the ember first, as the note's two steps say.
 */
export function sealLights(world: WorldSave, storyCleared: readonly string[]): Record<TownId, SealLight | null> {
  const out = {} as Record<TownId, SealLight | null>;
  for (const town of TOWNS) {
    const boss = lastBossOf(town);
    const ember = boss !== null && storyCleared.includes(boss);
    const own = TOWN_OWN_BUILDING[town];
    const tiers = world.towns[town]?.tiers;
    const full = ember && own !== null && tiers !== undefined && tierOf(tiers, own) >= SEAL_FULL_TIER;
    const held = world.seals[town] ?? null;
    out[town] = full || held === 'full' ? 'full' : ember || held === 'ember' ? 'ember' : null;
  }
  return out;
}
