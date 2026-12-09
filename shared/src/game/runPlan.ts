import { tuning } from '../config/tuning';
import { floorSeed, MAX_PIECES, MIN_PIECES, type FloorSpec } from '../level/generate';
import { checkHandDungeon, handFloor, readDungeon, type HandDungeon } from '../level/handmade';
import { levelFor } from '../sim/gear';
import { DIFFICULTIES, MODIFIER_IDS, SIZES, STORY, SIZE_IDS, MAX_FLOORS, type ModifierId, type PortalChoice, type SizeId } from './portalChoice';
import type { PlayerState } from '../sim/types';
import { DUNGEON_TYPES, isDungeonType, type DungeonType } from '../level/dungeonTypes';
import { isRoad, ROAD_DEFS, type RoadId } from './towns';

/**
 * A dungeon run (T4, decisions.md 27 Oct): 3 to 5 floors, each 10 to 50 pieces, growing with the
 * dungeon's tier, the floor and the party's level. The server plans it when the village's ring is
 * taken and carries the plan from floor to floor; each floor's spec comes from it.
 */
export interface RunPlan {
  /** The run's seed; each floor's seed comes from it (floorSeed). */
  seed: number;
  tier: number;
  floors: number;
  /** The party's level: each hero's best style, averaged. */
  level: number;
  /** A fixed size for every floor (10 to 50), or 0 to grow with the run (debug and the gate's floors). */
  pieces: number;
  /** A hand-built dungeon (T4b), or none: then the run is exactly its floors. */
  hand?: HandDungeon;
  /** Chosen at Keeper Wren (P7): how hard, how big, and which story dungeon if it is one. */
  difficulty?: number;
  size?: SizeId;
  story?: string;
  /** The run's twist (P8). */
  modifier?: ModifierId;
  /** The dungeon type (E1a): the Haunted Crypt when absent, as every run before it was. */
  type?: DungeonType;
  /**
   * A road out of a town's gate (towns 4): the run's floors are its stretches, built from the road kit
   * (`FloorSpec.road`), the last ending at the gatehouse of the town it leads to.
   */
  road?: RoadId;
}

/** The party's level for sizing floors: each hero's best style level, averaged over the party. */
export function partyLevel(players: readonly PlayerState[]): number {
  if (players.length === 0) return 1;
  const best = players.map((p) => Math.max(levelFor(p.xp.sword), levelFor(p.xp.bow), levelFor(p.xp.staff)));
  return best.reduce((a, b) => a + b, 0) / best.length;
}

/** A run for this party. `seed` is the server's own pick unless tuning pins one (dungeon.seed). */
export function planRun(players: readonly PlayerState[], seed: number, hand: HandDungeon | null = null): RunPlan {
  const d = tuning.dungeon;
  const tier = Math.max(1, Math.min(3, Math.round(d.tier)));
  const plan: RunPlan = {
    seed: d.seed > 0 ? Math.round(d.seed) : seed >>> 0,
    tier,
    floors: Math.max(3, Math.min(5, 2 + tier)),
    level: partyLevel(players),
    pieces: d.pieces > 0 ? clampPieces(d.pieces) : 0,
  };
  return hand ? withHand(plan, hand) : plan;
}

/** The run Keeper Wren's menu chose (P7): a story dungeon as written, or a random one as shaped. */
export function planChoice(players: readonly PlayerState[], seed: number, choice: PortalChoice): RunPlan {
  const base = planRun(players, seed);
  if (choice.kind === 'random')
    return { ...base, floors: choice.floors, size: choice.size, difficulty: choice.difficulty, pieces: 0, ...(choice.type ? { type: choice.type } : {}), ...(choice.modifier ? { modifier: choice.modifier } : {}) };
  const story = STORY.find((s) => s.id === choice.id)!;
  const r = story.run;
  const modifier = r.modifier ? { modifier: r.modifier } : {};
  if ('hand' in r) return { ...withHand(base, r.hand), difficulty: r.difficulty, story: story.id, type: story.type, ...modifier };
  return { ...base, seed: r.seed, floors: r.floors, size: r.size, difficulty: r.difficulty, story: story.id, type: story.type, pieces: 0, ...modifier };
}

/**
 * The run along a road (towns 4, docs/towns.md "The road"): its stretches as floors, a medium size and
 * the first difficulty, the party's level as a dungeon's. A road's seed is the room's pick each walk, so
 * walking it again is a new road between the same towns.
 */
export function planRoad(players: readonly PlayerState[], seed: number, road: RoadId): RunPlan {
  const def = ROAD_DEFS[road]!;
  // The panel's pinned seed and pieces count here as for a dungeon (debug, and the tests' short roads).
  const d = tuning.dungeon;
  return { seed: d.seed > 0 ? Math.round(d.seed) : seed >>> 0, tier: 1, floors: def.stretches, level: partyLevel(players), pieces: d.pieces > 0 ? clampPieces(d.pieces) : 0, size: 'medium', difficulty: 1, road };
}

/** A run through a hand-built dungeon: its floors, no more (Michael, 27 Oct). */
function withHand(plan: RunPlan, hand: HandDungeon): RunPlan {
  return { ...plan, hand, floors: hand.floors.length };
}

/** Floor `floor` (1-based) of a run. */
export function floorSpecFor(plan: RunPlan, floor: number): FloorSpec {
  const extra = {
    ...(plan.difficulty !== undefined ? { difficulty: plan.difficulty } : {}),
    ...(plan.story ? { story: plan.story } : {}),
    ...(plan.modifier ? { modifier: plan.modifier } : {}),
    ...(plan.type ? { type: plan.type } : {}),
    ...(plan.road ? { road: true as const } : {}),
  };
  if (plan.hand) {
    const hand = handFloor(plan.hand, Math.min(floor, plan.hand.floors.length));
    return { seed: 0, pieces: hand.pieces.length, floor, floors: plan.hand.floors.length, hand, ...extra };
  }
  const d = tuning.dungeon;
  const grown = plan.size
    ? SIZES[plan.size].pieces + (floor - 1) * SIZES[plan.size].perFloor
    : d.basePieces + (floor - 1) * d.piecesPerFloor + (plan.tier - 1) * d.piecesPerTier + Math.max(0, plan.level - 1) * d.piecesPerLevel;
  return { seed: floorSeed(plan.seed, floor), pieces: plan.pieces > 0 ? plan.pieces : clampPieces(grown), floor, floors: plan.floors, ...extra };
}

function clampPieces(n: number): number {
  return Math.max(MIN_PIECES, Math.min(MAX_PIECES, Math.round(n)));
}

/** A plan from a room's create options (the server's own, or a dev URL's), each number checked. */
export function readRunPlan(options: Record<string, unknown>): RunPlan {
  const num = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback;
  const tier = num(options.tier, 1, 3, Math.round(tuning.dungeon.tier));
  // A hand-built floor from a create option is checked like one from a message; one that fails is ignored.
  const hand = options.hand === undefined ? null : readDungeon(options.hand);
  const plan: RunPlan = {
    seed: num(options.seed, 0, 0xffffffff, 1),
    tier,
    floors: num(options.floors, 1, MAX_FLOORS, 2 + tier),
    level: typeof options.level === 'number' && Number.isFinite(options.level) ? Math.max(1, Math.min(50, options.level)) : 1,
    pieces: options.pieces === undefined || options.pieces === 0 ? 0 : num(options.pieces, MIN_PIECES, MAX_PIECES, 0),
  };
  if (options.difficulty !== undefined) plan.difficulty = num(options.difficulty, 0, DIFFICULTIES.length - 1, 1);
  if (SIZE_IDS.includes(options.size as SizeId)) plan.size = options.size as SizeId;
  if (typeof options.story === 'string' && STORY.some((s) => s.id === options.story)) plan.story = options.story;
  if (MODIFIER_IDS.includes(options.modifier as ModifierId)) plan.modifier = options.modifier as ModifierId;
  // Only a type a run can be made of: a locked one from a create option is ignored, as a bad seed is.
  if (isDungeonType(options.type) && DUNGEON_TYPES[options.type].open) plan.type = options.type;
  // A road is always its stretches, never a hand-built dungeon (a road's create options are the room's own or a carry's).
  if (isRoad(options.road) && ROAD_DEFS[options.road]) return { ...plan, road: options.road, floors: ROAD_DEFS[options.road]!.stretches };
  return hand && checkHandDungeon(hand).playable ? withHand(plan, hand) : plan;
}
