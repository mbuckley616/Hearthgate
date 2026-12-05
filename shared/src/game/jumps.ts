import { tuning, type Style } from '../config/tuning';
import type { FloorSpec } from '../level/generate';
import type { Loadout } from '../sim/coop';
import { CATALOGUE, lookOf, wornMods, type BodySlot, type GearItem, type Worn } from '../sim/catalogue';
import { xpForLevel } from '../sim/gear';
import type { HenchmanCard } from '../sim/henchman';
import { emptyTalents } from '../sim/talents';
import type { RunPlan } from './runPlan';

/*
 * Jump-ins (docs/jump-ins.md; Michael, 5 Dec): a named setup that puts a player in one moment of the
 * game from a link, `?jump=<id>`. The browser sends only the id as a create option; the room builds
 * the floor, the hero's loadout and the company from this table, so the browser decides nothing
 * (rule 1). Each floor is a fixed seed, so every look, and every clip, starts the same.
 */

/** The hero a jump stands in: its weapon style and level, what it wears (catalogue ids by slot), its belt. */
export interface JumpHero {
  style: Style;
  level: number;
  worn: Partial<Record<BodySlot, string>>;
  potions: number;
}

export interface JumpPoint {
  id: string;
  /** What it is, in a few words (the banner and the list). */
  name: string;
  /** The one question the look is for (the banner). */
  question: string;
  /** The run, as a floor room's create options read it (`readRunPlan`), and which floor of it. */
  run: Partial<RunPlan>;
  floor: number;
  /** Where the party stands on that floor (`FloorSpec.start`); the entrance when absent. */
  start?: FloorSpec['start'];
  hero: JumpHero;
  /** The company: henchmen by kit and level, at the hero's side from the start. */
  henchmen: { style: Style; level: number }[];
}

const KNIGHT = (level: number, metal: string): JumpHero => ({
  style: 'sword',
  level,
  worn: { weapon: `${metal}-sword`, head: `${metal}-fullHelm`, body: `${metal}-platebody`, legs: `${metal}-platelegs`, shield: `${metal}-kiteshield`, feet: `${metal}-boots` },
  potions: 3,
});

const MOSSGATE = { seed: 5101, floors: 2, size: 'small', difficulty: 1, story: 'mossgate', type: 'hauntedCrypt' } as const;

/** Every jump point, by id. One entry a moment; the next session adds the rest of the first twelve. */
export const JUMPS: readonly JumpPoint[] = [
  {
    id: 'gravehand',
    name: "The Gravehand's hall",
    question: 'Does the Gravehand give you time to read and dodge each attack?',
    run: { ...MOSSGATE, level: 5 },
    floor: 2,
    start: 'exit',
    hero: KNIGHT(5, 'iron'),
    henchmen: [{ style: 'bow', level: 5 }],
  },
  {
    id: 'crypt-first-room',
    name: 'The Crypt, first fight',
    question: 'Does the first fight of a run read clearly and feel fair at level 1?',
    run: { seed: 4242, floors: 3, size: 'small', difficulty: 1, type: 'hauntedCrypt', level: 1 },
    floor: 1,
    hero: { style: 'sword', level: 1, worn: { weapon: 'bronze-sword' }, potions: 1 },
    henchmen: [],
  },
];

export function jumpById(id: unknown): JumpPoint | undefined {
  return typeof id === 'string' ? JUMPS.find((j) => j.id === id) : undefined;
}

/** What the jump's hero wears, as items (each plain, uids of their own). */
export function jumpWorn(j: JumpPoint): Worn {
  const worn: Worn = {};
  let n = 0;
  for (const [slot, id] of Object.entries(j.hero.worn) as [BodySlot, string][]) {
    if (!CATALOGUE.has(id)) continue;
    const item: GearItem = { uid: `jump-${j.id}-${++n}`, id, rarity: 'common', perk: null, bonus: null };
    worn[slot] = item;
  }
  return worn;
}

/** The jump hero's XP: its style at its level, the others at nothing. */
export function jumpXp(j: JumpPoint): Record<Style, number> {
  return { sword: 0, bow: 0, staff: 0, [j.hero.style]: xpForLevel(j.hero.level) };
}

/** The loadout the room gives the jump's hero, whatever the browser's hello carried (rule 1). */
export function jumpLoadout(j: JumpPoint, name: string): Loadout {
  const worn = jumpWorn(j);
  const mods = wornMods(worn);
  return {
    name: name || 'Player',
    xp: jumpXp(j),
    talents: emptyTalents(),
    mods,
    maxHp: tuning.combat.heroMaxHp + mods.maxHp,
    look: lookOf(worn),
    potions: Math.min(tuning.loop.potionMax, j.hero.potions),
  };
}

/** The jump's company as the cards a room welcomes. */
export function jumpHenchmen(j: JumpPoint): HenchmanCard[] {
  const names: Record<Style, string> = { sword: 'Garrick', bow: 'Bryn', staff: 'Tamsin' };
  return j.henchmen.map((h) => ({ name: names[h.style], style: h.style, xp: xpForLevel(h.level) }));
}

/** A floor room's create options for the jump (the run, which floor, where to stand), from its id alone. */
export function jumpFloorOptions(j: JumpPoint): Record<string, unknown> {
  return { ...j.run, floor: j.floor };
}
