import { tuning } from '@hearthgate/shared/config/tuning';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import type { LevelKind } from '@hearthgate/shared/net/protocol';

/**
 * Which mood the scene is lit in: the slice's violet dungeon (tuning.look) or the village's golden
 * afternoon (tuning.villageLook over it, T3). Everything that used to read tuning.look for light,
 * fog, grade or bloom reads activeLook() instead, every frame, so the panel still tunes it live.
 */
let mood: LevelKind = 'arena';
/** The dungeon whose look a floor is lit in (`tuning.dungeonLook`'s prefix), or null for the slice's. */
let dungeon: string | null = null;

/** The mood, and on a floor the dungeon it belongs to (its spec), so each dungeon is lit its own way. */
export function setLookMood(kind: LevelKind, spec?: FloorSpec | null): void {
  mood = kind;
  dungeon = spec ? dungeonLookKey(spec) : null;
}

/** A story dungeon's look by its id in camel case, else its type's, if `tuning.dungeonLook` has one. */
export function dungeonLookKey(spec: Pick<FloorSpec, 'story' | 'type'>): string | null {
  const has = (k: string) => `${k}FloorColor` in tuning.dungeonLook;
  const story = spec.story?.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
  if (story && has(story)) return story;
  const type = spec.type ?? 'hauntedCrypt';
  return has(type) ? type : null;
}

export interface DungeonLook {
  floorColor: number;
  wallColor: number;
  fogColor: number;
  fogDensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  moonColor: number;
  torchColor: number;
  backgroundColor: number;
}

const FIELDS = ['floorColor', 'wallColor', 'fogColor', 'fogDensity', 'hemiSkyColor', 'hemiGroundColor', 'moonColor', 'torchColor', 'backgroundColor'] as const;

/** One of a dungeon's look values without building the whole look (for a view's per-frame update). */
export function dungeonValue(key: string | null, field: keyof DungeonLook, fallback: number): number {
  if (!key || !tuning.dungeonLook.enabled) return fallback;
  const v = (tuning.dungeonLook as unknown as Record<string, number>)[key + field[0].toUpperCase() + field.slice(1)];
  return typeof v === 'number' ? v : fallback;
}

/** A dungeon's look from `tuning.dungeonLook`, or null when it has none or the switch is off. */
export function dungeonLook(key: string | null = dungeon): DungeonLook | null {
  if (!key || !tuning.dungeonLook.enabled) return null;
  const all = tuning.dungeonLook as unknown as Record<string, number>;
  const out = {} as DungeonLook;
  for (const f of FIELDS) {
    const v = all[key + f[0].toUpperCase() + f.slice(1)];
    if (typeof v !== 'number') return null;
    out[f] = v;
  }
  return out;
}

export function lookMood(): LevelKind {
  return mood;
}

type Look = typeof tuning.look & Partial<typeof tuning.villageLook>;

/** tuning.look, with the village's values over it while in the village, or the floor's dungeon's on a floor. */
export function activeLook(): Look {
  if (mood === 'village') return { ...tuning.look, ...tuning.villageLook };
  const d = mood === 'floor' ? dungeonLook() : null;
  if (!d) return tuning.look;
  const { floorColor: _f, wallColor: _w, ...light } = d;
  return { ...tuning.look, ...light };
}
