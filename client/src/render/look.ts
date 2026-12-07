import { tuning } from '@hearthgate/shared/config/tuning';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import type { LevelKind } from '@hearthgate/shared/net/protocol';

/**
 * Which mood the scene is lit in: the slice's violet dungeon (tuning.look) or the village's day
 * (tuning.villageLook over it, T3; turning afternoon to dusk to night since the look note's item 1). Everything that used to read tuning.look for light,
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
export function dungeonLookKey(spec: Pick<FloorSpec, 'story' | 'type' | 'road'>): string | null {
  const has = (k: string) => `${k}FloorColor` in tuning.dungeonLook;
  // A road is outdoors (towns 3): its own ground and rock under the village's sky.
  if (spec.road) return 'road';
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
export function dungeonValue(key: string | null, field: keyof DungeonLook | 'barkColor' | 'leafColor' | 'cartColor' | 'trackColor', fallback: number): number {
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

/** The light the village's day blends, keyed as the afternoon's own fields; dusk's and night's are `dusk*` and `night*`. */
const DAY_FIELDS = [
  'exposure',
  'fogColor',
  'fogDensity',
  'skyTopColor',
  'skyHorizonColor',
  'hemiSkyColor',
  'hemiGroundColor',
  'hemiIntensity',
  'moonColor',
  'moonIntensity',
  'sunHeightDeg',
  'sunBearingDeg',
  'rimColor',
  'rimIntensity',
  'shadowTint',
  'highlightTint',
  'bloomThreshold',
  'windowGlow',
] as const;
type DayField = (typeof DAY_FIELDS)[number];
const COLOURS: ReadonlySet<DayField> = new Set(['fogColor', 'skyTopColor', 'skyHorizonColor', 'hemiSkyColor', 'hemiGroundColor', 'moonColor', 'rimColor', 'shadowTint', 'highlightTint']);

/**
 * Through a day, as [point in the day, time of day]: the afternoon, its turn to dusk, dusk, the dark
 * coming on, night, and dawn back to the afternoon. The turns are a tenth of the day each, so a
 * 40-minute day turns over four minutes, slow enough never to be seen moving.
 */
const DAY: readonly [number, number][] = [
  [0, 0],
  [0.3, 0],
  [0.4, 0.5],
  [0.55, 0.5],
  [0.65, 1],
  [0.9, 1],
  [1, 0],
];

/** The time of day (0 afternoon, 0.5 dusk, 1 night) at a point in the day's cycle, 0 to 1. */
export function dayAt(c: number): number {
  for (let i = 1; i < DAY.length; i++) {
    const [c1, t1] = DAY[i];
    if (c <= c1) {
      const [c0, t0] = DAY[i - 1];
      return t0 + ((t1 - t0) * (c - c0)) / Math.max(1e-9, c1 - c0);
    }
  }
  return DAY[DAY.length - 1][1];
}

/**
 * Where the village's day stands now: the panel's hold, else the wall clock (the day's own: no sim
 * reads it, and every browser on the same clock sees the same sky), else the afternoon.
 */
export function villageDayTime(nowMs: number = Date.now()): number {
  const v = tuning.villageLook;
  if (v.dayHold >= 0) return Math.min(1, v.dayHold);
  if (!v.dayCycle) return 0;
  const c = (((nowMs / 60000 / Math.max(0.1, v.dayMinutes)) % 1) + 1) % 1;
  return dayAt(c);
}

const mixHex = (a: number, b: number, f: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * f);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** The village's light at a time of day: the afternoon's to dusk's over the first half, dusk's to night's over the second. */
export function villageLight(t: number): Record<DayField, number> {
  const all = tuning.villageLook as unknown as Record<string, number>;
  const cap = (f: string) => f[0].toUpperCase() + f.slice(1);
  const [from, to, f] = t <= 0.5 ? ['', 'dusk', t * 2] : ['dusk', 'night', (t - 0.5) * 2];
  const out = {} as Record<DayField, number>;
  for (const k of DAY_FIELDS) {
    const a = from ? all[from + cap(k)] : all[k];
    const b = all[to + cap(k)];
    out[k] = COLOURS.has(k) ? mixHex(a, b, f) : a + (b - a) * f;
  }
  return out;
}

/** On a stretch of road (towns 3): under the open sky, lit as the village is. */
export function outdoors(): boolean {
  return mood === 'floor' && dungeon === 'road';
}

/** tuning.look, with the village's values over it while in the village or on the road, or the floor's dungeon's on a floor. */
export function activeLook(): Look {
  if (mood === 'village' || outdoors()) return { ...tuning.look, ...tuning.villageLook, ...villageLight(villageDayTime()) };
  const d = mood === 'floor' ? dungeonLook() : null;
  if (!d) return tuning.look;
  const { floorColor: _f, wallColor: _w, ...light } = d;
  return { ...tuning.look, ...light };
}

/** Lava's tint over its texture (look 1): orange, red falling off faster than green, as before. */
const LAVA_TINT = [1, 0.78, 0.7] as const;
/** The texture's brightest vein, `#ffd860`, in linear light: what the bloom would see first. */
export const LAVA_VEIN_LINEAR = [1, 0.686, 0.117] as const;

/** Lava's colour multiplier at a time (s): `look.lavaGlow`, breathing by `lavaPulse`. */
export function lavaColour(time: number): [number, number, number] {
  const g = tuning.look.lavaGlow + Math.sin(time * 1.7) * tuning.look.lavaPulse;
  return [g * LAVA_TINT[0], g * LAVA_TINT[1], g * LAVA_TINT[2]];
}

/** The brightest any lava gets, as luminance (Rec. 709), to keep under the bloom's threshold. */
export function lavaPeakLuminance(): number {
  const g = tuning.look.lavaGlow + tuning.look.lavaPulse;
  const [r, gr, b] = LAVA_VEIN_LINEAR.map((v, i) => v * g * LAVA_TINT[i]);
  return 0.2126 * r + 0.7152 * gr + 0.0722 * b;
}

/** The dungeon's stone bases for the floor, walls and pillars: violet-grey (look 1), or the old warm brown. */
export function stoneBases(): { floor: [number, number, number]; wall: [number, number, number]; pillar: [number, number, number]; grout: string } {
  return tuning.look.violetStone
    ? { floor: [92, 83, 94], wall: [86, 78, 90], pillar: [104, 95, 106], grout: '#1a1620' }
    : { floor: [92, 84, 78], wall: [86, 80, 82], pillar: [104, 96, 90], grout: '#1c1816' };
}
