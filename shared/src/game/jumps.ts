import { tuning, type Style } from '../config/tuning';
import { roadTo, type TownId } from './towns';
import type { FloorSpec } from '../level/generate';
import type { Loadout } from '../sim/coop';
import { CATALOGUE, lookOf, wornMods, type BodySlot, type GearItem, type Worn } from '../sim/catalogue';
import { xpForLevel } from '../sim/gear';
import { classFromSave, type HeroClass } from '../sim/classes';
import { HIRES, type HenchmanCard } from '../sim/henchman';
import type { HenchKit } from '../sim/classes';
import type { RunPlan } from './runPlan';
import type { VillageSave } from './villageSave';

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
  /** The cards it has learned and what is on slots 1 and 2 (the cards item); none and the class's two when absent. */
  cards?: string[];
  slotted?: [string, string];
}

export interface JumpPoint {
  id: string;
  /** What it is, in a few words (the banner and the list). */
  name: string;
  /** The one question the look is for (the banner). */
  question: string;
  /** The run, as a floor room's create options read it (`readRunPlan`), and which floor of it; a village jump has neither. */
  run: Partial<RunPlan>;
  floor: number;
  /** A village jump: the village it stands in (its tiers, stock and who is hired), at its gate. */
  village?: { tiers: VillageSave['tiers']; lumber: number; stone: number; hired: HenchKit[]; henchLevel: number; town?: TownId };
  /** The story dungeons its hero has cleared (the browser's story progress, as `Profile.storyCleared`); none when absent. */
  cleared?: string[];
  /** Where the party stands on that floor (`FloorSpec.start`); the entrance when absent. */
  start?: FloorSpec['start'];
  /** A room with height on that floor (`FloorSpec.heights`, dungeon scale 5): only a jump makes one until rooms with height ship. */
  heights?: FloorSpec['heights'];
  /** The share of its health the floor's boss wakes with (`FloorSpec.bossHp`): a jump onto a later phase. Full when absent. */
  bossHp?: number;
  /** A stretch of road instead of the run's dungeon floor (`FloorSpec.road`, towns 3); since towns 4 a road jump's run names its road too. */
  road?: true;
  hero: JumpHero;
  /** The card screen opens on this jump (the cards item); every other jump is a set moment it would cover. */
  cardChoice?: boolean;
  /** The company: henchmen by kit and level, at the hero's side from the start. */
  henchmen: { style: HenchKit; level: number }[];
  /**
   * A few seconds of scripted play for the clip (docs/jump-ins.md, the desktop runner), played by the
   * page with `&demo` on the link: buttons a player could press, never anything the room would not take
   * from a player, so it is a player's input and decides nothing.
   */
  demo: DemoStep[];
}

/** One step of a demo: for `s` seconds, the stick (x right, y forward, from where the camera faces) and the buttons held. */
export interface DemoStep {
  s: number;
  move?: [number, number];
  attack?: boolean;
  block?: boolean;
  /** Pressed once as the step starts. */
  dodge?: boolean;
  /**
   * The stick toward where the hero stood as the demo began (`DEMO_HOME_M` counts as there), in place
   * of `move`: a light string steps forward, and a fixed step back undid only some of it, so the ember
   * lake's knight crept into the lava (the critic, 20 Dec).
   */
  home?: true;
  /**
   * From this step to the last the demo repeats until `DEMO_SECONDS`: the clip is 45 to 60 s, and a
   * hero left standing after a few scripted seconds is killed in it (the desktop runner, 19 Dec).
   */
  loop?: true;
  /**
   * The step lasts until the floor's fight has begun (`demoClock`): it ends as the fight starts, and
   * holds past `s` (up to `DEMO_WAIT_MAX_S`) while it has not. A fixed 2 s walk onto the ember lake's
   * causeway ended 0.3 m short of the room in a real page, so the clip's fight was a coin on the
   * first lunge (the critic, 21 Dec). Only the first such step counts. Where the hero stands as it
   * ends is the `home` steps' spot from then on: the demo's start lay behind the doorway, and a walk
   * home from the room stuck on the wall beside it while each string's lunge took the knight further
   * out, into the lava by 45 s.
   */
  untilFight?: true;
}

/** How long an `untilFight` step holds past its length at most, in seconds: then the demo goes on regardless. */
export const DEMO_WAIT_MAX_S = 8;

/** What `demoClock` keeps between frames: the seconds an `untilFight` step moved the demo's time by. */
export interface DemoWait {
  held: number;
  done?: boolean;
}

/**
 * The demo's own time from `elapsed` world seconds since it began: the same as `elapsed` but for
 * what an `untilFight` step cut or held (kept in `wait`). `fightOn` is whether the floor's fight has
 * begun. The page and `jumpDemos.test.ts` clock a demo the same way.
 */
export function demoClock(steps: readonly DemoStep[], elapsed: number, wait: DemoWait, fightOn: boolean): number {
  const i = steps.findIndex((d) => d.untilFight);
  if (i < 0 || wait.done) return elapsed - wait.held;
  const end = steps.slice(0, i + 1).reduce((a, d) => a + d.s, 0);
  const t = elapsed - wait.held;
  if (fightOn) {
    // Cut the step short: the walk stops where the fight began, the same on every page.
    if (t >= end - steps[i].s && t < end) wait.held = elapsed - end;
    wait.done = true;
    return elapsed - wait.held;
  }
  // Hold just inside the step's end until the fight starts or the wait runs out.
  const last = end - 1e-3;
  if (t >= last) {
    const want = elapsed - last;
    if (want <= DEMO_WAIT_MAX_S) {
      wait.held = want;
      return last;
    }
    wait.held = DEMO_WAIT_MAX_S;
    wait.done = true;
  }
  return elapsed - wait.held;
}

/** Whether a floor's fight has begun, for `demoClock`: a room's doors shut now or before. */
export function demoFightOn(floor: { room: number; fights: number } | undefined): boolean {
  return !!floor && (floor.room >= 0 || floor.fights > 0);
}

/** How near the loop's first spot a `home` step lets go of the stick, in metres. */
export const DEMO_HOME_M = 0.4;

/**
 * The stick (x right, y forward of a camera's `f` and `r`) that walks from `at` toward `home`, or
 * none once within `DEMO_HOME_M`: the page and the test turn it the same way.
 */
export function demoHomeStick(at: { x: number; z: number }, home: { x: number; z: number }, f: { x: number; z: number }, r: { x: number; z: number }): [number, number] {
  const dx = home.x - at.x, dz = home.z - at.z;
  const d = Math.hypot(dx, dz);
  if (d < DEMO_HOME_M) return [0, 0];
  return [(dx * r.x + dz * r.z) / d, (dx * f.x + dz * f.z) / d];
}

/** How long a demo plays at most: a clip's length (docs/jump-ins.md, 45 to 60 s). Real input takes over after. */
export const DEMO_SECONDS = 60;

/**
 * Where a demo is `t` seconds in: the step, the seconds into it, and `n`, which counts steps begun
 * (a looped step's second lap is a new one, so its press comes again); null once it is over.
 */
export function demoStepAt(steps: readonly DemoStep[], t: number): { step: DemoStep; at: number; n: number } | null {
  if (t >= DEMO_SECONDS) return null;
  const total = steps.reduce((a, d) => a + d.s, 0);
  const from = steps.findIndex((d) => d.loop);
  let at = t;
  let n = 0;
  if (at >= total) {
    if (from < 0) return null;
    const head = steps.slice(0, from).reduce((a, d) => a + d.s, 0);
    const lap = total - head;
    const laps = Math.floor((at - head) / lap);
    at = at - head - laps * lap + head;
    n = laps * (steps.length - from);
  }
  let i = 0;
  for (; i < steps.length && at >= steps[i].s; i++) at -= steps[i].s;
  if (i >= steps.length) return null;
  return { step: steps[i], at, n: n + i };
}

/** Walk in, then fight, dodging either way and blocking, for the whole clip: the dodges cancel, so the hero holds its ground. */
const WALK_IN_AND_FIGHT: DemoStep[] = [
  { s: 1 },
  { s: 2.5, move: [0, 1] },
  { s: 1.5, attack: true, loop: true },
  { s: 0.4, move: [1, 0], dodge: true },
  { s: 1.5, attack: true },
  { s: 1, block: true },
  { s: 1.5, attack: true },
  { s: 0.4, move: [-1, 0], dodge: true },
  { s: 0.6, block: true },
];

const KNIGHT = (level: number, metal: string): JumpHero => ({
  style: 'sword',
  level,
  worn: { weapon: `${metal}-sword`, head: `${metal}-fullHelm`, body: `${metal}-platebody`, legs: `${metal}-platelegs`, shield: `${metal}-kiteshield`, feet: `${metal}-boots` },
  potions: 3,
});

const MOSSGATE = { seed: 5101, floors: 2, size: 'small', difficulty: 1, story: 'mossgate', type: 'hauntedCrypt' } as const;
const SALTMARSH = { seed: 5202, floors: 3, size: 'medium', difficulty: 1, story: 'saltmarsh', type: 'goblinWarrens' } as const;
const EMBERHALL = { seed: 5303, floors: 3, size: 'medium', difficulty: 2, modifier: 'haunted', story: 'emberhall', type: 'hauntedCrypt' } as const;
const HOLLOW_CROWN = { seed: 5404, floors: 5, size: 'large', difficulty: 2, story: 'hollow-crown', type: 'hauntedCrypt' } as const;
const crypt = (seed: number, floors = 3) => ({ seed, floors, size: 'medium', difficulty: 1, type: 'hauntedCrypt' }) as const;
const warrens = (seed: number) => ({ seed, floors: 3, size: 'medium', difficulty: 1, type: 'goblinWarrens' }) as const;
const PARTY = (level: number): JumpPoint['henchmen'] => [
  { style: 'sword', level },
  { style: 'bow', level },
  { style: 'staff', level },
];

/**
 * Fight on the ember lake's shore, the lake ahead of the camera, and let the enemies come across:
 * the causeway is 4 m wide and the stone band past it 4 m deep, so a knight fighting on either was
 * knocked or lunged into the lava (the critic, 13 and 20 Dec); the shore is 6 m of stone wall to wall.
 * No sidestep, and after each string back to where the fight began.
 */
const SHORE_AND_FIGHT: DemoStep[] = [
  { s: 1 },
  // Onto the causeway's mouth until the room's fight starts (about 1 m past its doorway), and back.
  { s: 3, move: [0, 1], untilFight: true },
  // Home steps of 2 s: a string's recovery runs about a second into the step after it, and 1.2 s
  // homes left too little walk to undo two lunges, so each lap crept the knight out (Session 538).
  { s: 2, home: true, loop: true },
  { s: 1.5, attack: true },
  { s: 2, home: true },
  { s: 1, block: true },
  { s: 1.5, attack: true },
  { s: 2, home: true },
  { s: 1, block: true },
];

/**
 * Walk in, then fight with the company and back to where the clip began after each string: a knight
 * fighting `WALK_IN_AND_FIGHT` in a crowded Ruins room lunged and dodged 20 m away from its henchmen
 * and went down alone in a real page (the critic, 20 Dec; Session 536).
 */
const WALK_IN_AND_HOLD: DemoStep[] = [
  { s: 1 },
  { s: 2.5, move: [0, 1] },
  { s: 1.5, attack: true, loop: true },
  { s: 2, home: true },
  { s: 1, block: true },
  { s: 1.5, attack: true },
  { s: 2, home: true },
  { s: 0.6, block: true },
];

/** Walk in and look round: for a room with no fight in it. */
const WALK_IN_AND_LOOK: DemoStep[] = [{ s: 1 }, { s: 3, move: [0, 1] }, { s: 2, move: [0.6, 0.4] }, { s: 2, move: [-0.6, 0.4] }, { s: 1 }];

/**
 * Every jump point, by id: the first twelve of docs/jump-ins.md (less the village's two, which wait
 * on the village room taking a jump) and the backfill's bosses. Each party is at the level its
 * dungeon expects (Wren's `levels`), in metal of that tier.
 */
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
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'grubnose',
    name: "Grubnose's hall",
    question: 'Is Grubnose a fight you want to have again: readable, fair, and worth the loot pile?',
    run: { ...SALTMARSH, level: 8 },
    floor: 3,
    start: 'exit',
    hero: KNIGHT(8, 'iron'),
    henchmen: [{ style: 'bow', level: 8 }, { style: 'staff', level: 8 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'briar-heart',
    name: "The Briar Heart's hall",
    question: 'Does the Briar Heart read as a tree you fight from where you stand: the lash to block, the bark opening, the ring to jump, the pods to step out of?',
    // Towns 6: the Ruins' boss, phase 1 so far (lash, bark, Root ring, seed volley); its stones, adds and
    // uprooting come next. A random Ruins run's hall ends on it until towns 7's story dungeon does.
    run: { seed: 1001, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 8 },
    floor: 3,
    start: 'exit',
    hero: KNIGHT(8, 'iron'),
    henchmen: [{ style: 'bow', level: 8 }, { style: 'staff', level: 8 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'briar-stones',
    name: "The Briar Heart's stones wake",
    question: 'At 60% the stones wake and a Stone-singer mends the Heart and holds its bark shut: does the singer read as the one to shoot first?',
    // Towns 6: the Heart's phase 2 (Session 518), the hall of `briar-heart` with the Heart woken at 61%,
    // so its first blow brings the roar and the Stone-singer at once.
    run: { seed: 1001, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 8 },
    floor: 3,
    start: 'exit',
    bossHp: 0.61,
    hero: KNIGHT(8, 'iron'),
    henchmen: [{ style: 'bow', level: 8 }, { style: 'staff', level: 8 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'briar-uprooted',
    name: 'The Briar Heart uprooted',
    question: 'Uprooted, the Heart walks at you, stamps when you are close and rims its last lash: does a jump over the stomp and a roll from the rimmed lash read in time?',
    // Towns 6: the Heart's phase 3 (Sessions 523, 524), `briar-heart`'s hall with the Heart woken at 29%,
    // so it goes through the stones' roar and tears free without a blow; the Stone-singer it raised flees.
    run: { seed: 1001, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 8 },
    floor: 3,
    start: 'exit',
    bossHp: 0.29,
    hero: KNIGHT(8, 'iron'),
    henchmen: [{ style: 'bow', level: 8 }, { style: 'staff', level: 8 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'warden',
    name: "The Warden's hall",
    question: "Does the Warden's fight still read well beside the newer bosses?",
    run: { ...crypt(1007, 1), level: 6 },
    floor: 1,
    start: 'exit',
    hero: KNIGHT(6, 'iron'),
    henchmen: [{ style: 'bow', level: 6 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'mason',
    name: "The Ossuary Mason's hall",
    question: "Can you read the Mason's shockwave and its Wardstones without being told?",
    run: { ...EMBERHALL, level: 12 },
    floor: 3,
    start: 'exit',
    hero: KNIGHT(12, 'steel'),
    henchmen: [{ style: 'bow', level: 12 }, { style: 'staff', level: 12 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'hollow-king',
    name: "The Hollow King's throne",
    question: 'Does the Hollow King feel like the end of a five-floor dungeon?',
    run: { ...HOLLOW_CROWN, level: 16 },
    floor: 5,
    start: 'exit',
    hero: KNIGHT(16, 'black'),
    henchmen: PARTY(16),
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'village-new',
    name: 'A new village',
    question: 'Arriving fresh, is it clear where to go and what to do first?',
    run: {},
    floor: 0,
    village: { tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 }, lumber: 0, stone: 0, hired: [], henchLevel: 1 },
    hero: { style: 'sword', level: 1, worn: { weapon: 'bronze-sword' }, potions: 0 },
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'card-choice',
    name: 'Learning a card',
    question: 'At level 4 with two choices waiting, is it plain what each card does and how to take one?',
    run: {},
    floor: 0,
    village: { tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 }, lumber: 0, stone: 0, hired: [], henchLevel: 1 },
    hero: { style: 'sword', level: 4, worn: { weapon: 'bronze-sword' }, potions: 0 },
    cardChoice: true,
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'village-built',
    name: 'A built village',
    question: 'With every building raised and three hires beside you, does the village feel like home?',
    run: {},
    floor: 0,
    village: { tiers: { shrine: 4, store: 4, storehouse: 4, tavern: 4 }, lumber: 400, stone: 400, hired: ['sword', 'bow', 'staff'], henchLevel: 10 },
    hero: KNIGHT(10, 'steel'),
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'party-four',
    name: 'The four heroes',
    question: 'Standing side by side, do the knight, ranger, sorceress and rogue each read at a glance?',
    run: {},
    floor: 0,
    // The rogue is the hero (daggers and no armour draw her); the Tavern's three are the other looks.
    village: { tiers: { shrine: 4, store: 4, storehouse: 4, tavern: 4 }, lumber: 0, stone: 0, hired: ['sword', 'bow', 'staff'], henchLevel: 10 },
    hero: { style: 'sword', level: 10, worn: { weapon: 'steel-daggers' }, potions: 0 },
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'crypt-first-room',
    name: 'The Crypt, first fight',
    question: 'Does the first fight of a run read clearly and feel fair at level 1?',
    run: { seed: 4242, floors: 3, size: 'small', difficulty: 1, type: 'hauntedCrypt', level: 1 },
    floor: 1,
    hero: { style: 'sword', level: 1, worn: { weapon: 'bronze-sword' }, potions: 1 },
    henchmen: [],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'crypt-crowd',
    name: 'A crowded Crypt room',
    question: 'With three henchmen and a full room, can you still tell what is happening, and does it stay smooth?',
    run: { ...crypt(1011), level: 8 },
    floor: 1,
    start: 'big',
    hero: KNIGHT(8, 'iron'),
    henchmen: PARTY(8),
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'rogue-henchman',
    name: 'Sable, the Rogue for hire',
    question: 'Does Sable fight like a Rogue: daggers close in, a step behind a target, a fan of knives, a dodge when a blow comes?',
    run: { ...crypt(1011), level: 8 },
    floor: 1,
    start: 'big',
    hero: KNIGHT(8, 'iron'),
    henchmen: [{ style: 'rogue', level: 8 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'knight-cards',
    name: "The Knight's cards",
    question: 'With Shield Rush on 1 and Consecrate on 2, does turning a crowd onto you and standing in the holy ring feel like the Knight?',
    run: { ...crypt(1011), level: 20 },
    floor: 1,
    start: 'big',
    hero: {
      ...KNIGHT(20, 'steel'),
      cards: ['knight.shield-rush', 'knight.consecrate', 'knight.bulwark', 'knight.mercy', 'knight.wide-rush'],
      slotted: ['knight.shield-rush', 'knight.consecrate'],
    },
    henchmen: [],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'sorceress-cards',
    name: "The Sorceress's cards",
    question: 'With Thorn Ring on 1 and Wild Growth on 2, does rooting a crowd and standing in your own grove feel like the Sorceress?',
    run: { ...crypt(1011), level: 40 },
    floor: 1,
    start: 'big',
    hero: {
      style: 'staff',
      level: 40,
      worn: { weapon: 'yew-staff', head: 'silk-hat', body: 'silk-robeTop', legs: 'silk-robeSkirt' },
      potions: 3,
      cards: ['sorceress.thorn-ring', 'sorceress.wild-growth', 'sorceress.bloom', 'sorceress.strangling-thorns', 'sorceress.curse-ring', 'sorceress.leech'],
      slotted: ['sorceress.thorn-ring', 'sorceress.wild-growth'],
    },
    henchmen: [],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'ranger-cards',
    name: "The Ranger's cards",
    question: 'With Storm Volley on 1 and Snare Trap on 2, every arrow marking and charged shots drawn quickly (Quick Draw), does fighting a crowd from range feel like the Ranger?',
    run: { ...crypt(1011), level: 40 },
    floor: 1,
    start: 'big',
    hero: {
      style: 'bow',
      level: 40,
      worn: { weapon: 'yew-shortbow', head: 'hardleather-coif', body: 'hardleather-jerkin' },
      potions: 3,
      cards: ['ranger.storm-volley', 'ranger.snare-trap', 'ranger.marked', 'ranger.thornshot', 'ranger.iron-jaws', 'ranger.forked-lightning', 'ranger.quick-draw'],
      slotted: ['ranger.storm-volley', 'ranger.snare-trap'],
    },
    henchmen: [],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'rogue-cards',
    name: "The Rogue's cards",
    question: 'With Smoke Bomb on 2, From the Shadows and Venom Blades, does slipping through a crowd and striking from behind feel like the Rogue?',
    run: { ...crypt(1011), level: 40 },
    floor: 1,
    start: 'big',
    hero: {
      style: 'sword',
      level: 40,
      worn: { weapon: 'steel-daggers', head: 'hardleather-coif', body: 'hardleather-jerkin' },
      potions: 3,
      cards: ['rogue.from-the-shadows', 'rogue.smoke-bomb', 'rogue.venom-blades', 'rogue.long-shadow', 'rogue.thick-smoke', 'rogue.deep-cut'],
      slotted: ['shadowstep', 'rogue.smoke-bomb'],
    },
    henchmen: [],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'crypt-residents',
    name: "The Crypt's new residents",
    question: 'Can you tell the ghoul, the cultist and the rat swarm from the skeletons, and from each other, mid-fight?',
    // Floor 3 of this run's biggest room draws all three (the unit test fights it to be sure).
    run: { ...crypt(1115), level: 6 },
    floor: 3,
    start: 'big',
    hero: KNIGHT(10, 'steel'),
    henchmen: PARTY(10),
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'rest-room',
    name: 'The rest room',
    question: 'Is it clear which ring goes deeper and which goes home, and what each costs?',
    run: { ...crypt(1013), level: 3 },
    floor: 1,
    start: 'exit',
    hero: KNIGHT(3, 'bronze'),
    henchmen: [{ style: 'bow', level: 3 }],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'nave',
    name: 'The Crypt nave',
    question: 'Does the fight coming out of the glowing portcullis feel like a set piece?',
    run: { ...crypt(1003), level: 6 },
    floor: 1,
    start: 'nave',
    hero: KNIGHT(6, 'iron'),
    henchmen: [{ style: 'bow', level: 6 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'warrens-cave',
    name: 'A Warrens cave',
    question: 'Does the cave read as a cave, and do you ever catch on its rock?',
    run: { ...warrens(1001), level: 5 },
    floor: 1,
    start: 'cave',
    hero: KNIGHT(5, 'iron'),
    henchmen: [{ style: 'bow', level: 5 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'druid-ruins',
    name: 'The Druid Ruins, a crowded room',
    question: 'Do the Thornlings read as knots of vines, green against the stone, and as quick, light fodder?',
    // The Ruins have no runs of their own until their roster stands (towns 6); a jump may make one (FloorRules).
    // Until their dressing comes their rooms are the Crypt's; Thornlings stand wherever a Skeleton Warrior would.
    run: { seed: 1011, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 5 },
    floor: 1,
    start: 'big',
    // A staff beside the bow, holding near them: with the bow alone and `WALK_IN_AND_FIGHT` a real page's
    // clip had the knight lunge 18 m off and go down at 31 s (the critic, 20 Dec; Session 537).
    hero: KNIGHT(5, 'iron'),
    henchmen: [
      { style: 'bow', level: 5 },
      { style: 'staff', level: 5 },
    ],
    demo: WALK_IN_AND_HOLD,
  },
  {
    id: 'druid-root',
    name: 'The Druid Ruins, the root',
    question: "Does the Rooted Cultist's vine circle read before it lands, and does a jump feel like the way out of the root?",
    // The critic's 14 Dec find: druid-ruins's room draws no cultist on any load. Floor 2 of this run's big room
    // draws one, with a Thorn Warden, a Barkshield, a Spitter and four Thornlings, and no Bone Priest standing in
    // (the unit test fights it and sees a hero rooted).
    run: { seed: 1015, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 5 },
    floor: 2,
    start: 'big',
    // A level-8 steel knight with a staff beside the bow, holding near them: at 5 in iron with the bow alone
    // a real page's clip had the knight down by 19 s and the party lost by 46 to 61 s (the critic, 20 Dec;
    // Session 536). At 10 the cultist fell before its circle caught anyone, and the clip is for the root.
    hero: KNIGHT(8, 'steel'),
    henchmen: [
      { style: 'bow', level: 8 },
      { style: 'staff', level: 8 },
    ],
    demo: WALK_IN_AND_HOLD,
  },
  {
    id: 'grove-speaker',
    name: 'The Druid Ruins, the Grove Speaker',
    question: 'Is the Grove Speaker found by its antler crown before it mends, and does its green circle on a wounded ally say "reach me first"?',
    // Towns 6, Michael's A on Mend (14 Dec): floor 2 of this run's big room fields a Grove Speaker behind a
    // Mossback Treant, a Thorn Warden, four Spitters and Thornlings; the bow henchman's wounds draw a mend
    // within ten seconds (the unit test fights it and sees one).
    run: { seed: 1008, floors: 3, size: 'medium', difficulty: 1, type: 'druidRuins', level: 5 },
    floor: 2,
    start: 'big',
    hero: KNIGHT(5, 'iron'),
    henchmen: [{ style: 'bow', level: 5 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'chasm-hall',
    name: 'The chasm hall',
    question: 'Is it clear where the bridges are, and does fighting across the drop work?',
    run: { ...warrens(1002), level: 5 },
    floor: 1,
    start: 'chasm',
    hero: KNIGHT(5, 'iron'),
    henchmen: [{ style: 'bow', level: 5 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'ember-lake',
    name: 'The ember lake',
    question: 'Are the island hops readable, and does the lava read as lava?',
    // The Forge-Depths has no runs of its own yet; a jump may make one (FloorRules).
    run: { seed: 1001, floors: 3, size: 'medium', difficulty: 1, type: 'forgeDepths', level: 8 },
    floor: 1,
    start: 'lake',
    // A level-10 steel knight with a staff beside the bow: at 8 in iron with the bow alone the knight
    // went down in the fight a little over 20 s in, and a real page's clip lost the party by 30 s (the critic, 20 Dec).
    hero: KNIGHT(10, 'steel'),
    henchmen: [
      { style: 'bow', level: 10 },
      { style: 'staff', level: 10 },
    ],
    demo: SHORE_AND_FIGHT,
  },
  {
    id: 'height-gallery',
    name: 'A room with height',
    question: 'Do the gallery, its stair and the pit read, and does a fall feel fair?',
    // Dungeon scale 5's test room (`level/heights.ts`): rooms with height ship in item 6, so only this jump makes one.
    run: { ...crypt(1051), level: 5 },
    floor: 1,
    start: 'heights',
    heights: 'gallery',
    hero: KNIGHT(5, 'iron'),
    henchmen: [{ style: 'sword', level: 5 }, { style: 'bow', level: 5 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'gallery-hall',
    name: 'The gallery hall',
    question: 'Does the gallery make the hall feel bigger, and do enemies come up the stair and along it to you?',
    // Dungeon scale 6: a Crypt floor whose seed takes the gallery hall (`wantsGallery`), no spec asking for it.
    run: { ...crypt(1035), level: 6 },
    floor: 1,
    start: 'heights',
    hero: KNIGHT(6, 'iron'),
    henchmen: PARTY(6),
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'split-hall',
    name: 'The split hall',
    question: 'Does the raised half and its great stair make the hall a place to hold, and do enemies come up the stair to you?',
    // Dungeon scale 6's split hall (`placeSplit`): behind `FloorSpec.heights: 'split'` until it takes a share of floors.
    run: { ...crypt(1001), level: 6 },
    floor: 1,
    start: 'heights',
    heights: 'split',
    hero: KNIGHT(6, 'iron'),
    henchmen: PARTY(6),
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'double-jump',
    name: 'The Double Jump',
    question: 'Press Jump again in the air: does the second jump feel like a lift, about twice the height, with a puff of dust under it?',
    // Dungeon scale 7: a level-6 Knight who learned the Double Jump card, in the gallery hall to hop about its stair.
    run: { ...crypt(1035), level: 6 },
    floor: 1,
    start: 'heights',
    hero: { ...KNIGHT(6, 'iron'), cards: ['shared.double-jump'] },
    henchmen: [{ style: 'bow', level: 6 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'glide',
    name: 'The Glide',
    question: 'Run off the gallery holding Jump: does the glide carry you across the hall, and does it end when the stamina bar does?',
    // Dungeon scale 8: a level-15 Knight with the Double Jump and Glide cards in the gallery hall, to glide off its top.
    run: { ...crypt(1035), level: 15 },
    floor: 1,
    start: 'heights',
    hero: { ...KNIGHT(15, 'steel'), cards: ['shared.double-jump', 'shared.glide'] },
    henchmen: [{ style: 'bow', level: 15 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'road-stretch',
    name: 'A stretch of road',
    question: 'Does the road read as one way on, and does each ambush close it until the fight ends?',
    // Towns 3's road kit: the first of two stretches, the town gate to the camp. Drawn with the dungeon's
    // walls and enemies until the outdoor look and the road's own roster come.
    run: { ...crypt(1077, 2), level: 4, road: 'hearthwick-mossford' },
    floor: 1,
    road: true,
    hero: KNIGHT(4, 'iron'),
    henchmen: [{ style: 'bow', level: 4 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'road-camp',
    name: 'The roadside camp',
    question: 'Does the camp between stretches read as a rest by a fire, with the way on and the way home?',
    // The first stretch's far end (towns 3): the rest room on a road, its fire on the ground and both rings.
    run: { ...crypt(1077, 2), level: 4, road: 'hearthwick-mossford' },
    floor: 1,
    road: true,
    start: 'exit',
    hero: KNIGHT(4, 'iron'),
    henchmen: [{ style: 'bow', level: 4 }],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'road-gatehouse',
    name: 'The gatehouse',
    question: 'Does the gatehouse feel like the road\'s last, tougher fight, and its end?',
    // The road's last stretch ends at the new town's gatehouse (towns 3), its band `dungeon.gatehouseBudget`.
    run: { ...crypt(1077, 2), level: 4, road: 'hearthwick-mossford' },
    floor: 2,
    road: true,
    start: 'exit',
    hero: KNIGHT(4, 'iron'),
    henchmen: [{ style: 'bow', level: 4 }],
    demo: WALK_IN_AND_FIGHT,
  },
  {
    id: 'mossford',
    name: 'Arriving in Mossford',
    question: 'Arriving past the gatehouse, does Mossford read as a second town, and does the gate-warden take you home and back at once?',
    // Towns 4: the town past the first road, half-ruined (Michael's A, 4 Dec: the shrine at I, the rest plots), its
    // own square since towns 5 (Session 480: Shrine, Store, the Alchemist's ruin, a strongbox); the gate-warden's road map lists Hearthwick.
    run: {},
    floor: 0,
    village: { tiers: { shrine: 1, store: 0, storehouse: 0, tavern: 0 }, lumber: 60, stone: 40, hired: ['bow'], henchLevel: 6, town: 'mossford' },
    // The road it walked waited on the Hollow Crown, so Hearthwick's seal is an ember on the skyline here too (towns 8).
    cleared: ['old-cellar', 'mossgate', 'saltmarsh', 'emberhall', 'hollow-crown'],
    hero: KNIGHT(6, 'iron'),
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
  },
  {
    id: 'hearthgate',
    name: 'The Hearthgate',
    question: 'Look north-west over the shrine at dusk: do the four seals read on the castle gate, with Hearthwick\'s an ember now the Hollow Crown has fallen?',
    // Towns 8: Hearthwick after the Hollow Crown, its Tavern at III, so its seal is an ember and the other three dark;
    // at IV it would be full gold. The skyline is a village's, so this stands in the square.
    run: {},
    floor: 0,
    village: { tiers: { shrine: 3, store: 3, storehouse: 3, tavern: 3 }, lumber: 200, stone: 200, hired: ['bow', 'staff'], henchLevel: 8 },
    cleared: ['old-cellar', 'mossgate', 'saltmarsh', 'emberhall', 'hollow-crown'],
    hero: KNIGHT(10, 'steel'),
    henchmen: [],
    demo: WALK_IN_AND_LOOK,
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

/** The jump hero's class, as an old save's is picked: from what it wears and its weapon's level. */
export function jumpClass(j: JumpPoint): HeroClass {
  return classFromSave(jumpXp(j), jumpWorn(j));
}

/** The loadout the room gives the jump's hero, whatever the browser's hello carried (rule 1). */
export function jumpLoadout(j: JumpPoint, name: string): Loadout {
  const worn = jumpWorn(j);
  const mods = wornMods(worn);
  return {
    name: name || 'Player',
    xp: jumpXp(j),
    mods,
    maxHp: tuning.combat.heroMaxHp + mods.maxHp,
    look: lookOf(worn),
    heroClass: jumpClass(j),
    potions: Math.min(tuning.loop.potionMax, j.hero.potions),
    ...(j.hero.cards ? { cards: [...j.hero.cards] } : {}),
    ...(j.hero.slotted ? { slotted: [...j.hero.slotted] as [string, string] } : {}),
  };
}

/** The jump's company as the cards a room welcomes. */
export function jumpHenchmen(j: JumpPoint): HenchmanCard[] {
  return j.henchmen.map((h) => ({ name: HIRES[h.style].name, style: h.style, xp: xpForLevel(h.level) }));
}

/** A village jump's save, the same in the room and in the page's throwaway profile; null for a floor jump. */
export function jumpVillage(j: JumpPoint): VillageSave | null {
  const v = j.village;
  if (!v) return null;
  const xp = xpForLevel(v.henchLevel);
  const hench: Partial<Record<HenchKit, number>> = {};
  for (const k of v.hired) hench[k] = xp;
  const tiers = { ...v.tiers };
  for (const b of Object.keys(tiers) as (keyof typeof tiers)[]) tiers[b] = Math.min(tuning.village.maxTier, tiers[b] ?? 0);
  // A town past a road (towns 4) has had its road walked.
  const road = v.town ? roadTo(v.town) : null;
  // Its companions answer to Hearthwick's Tavern, a tier that hires the jump's own.
  const town = v.town && v.town !== 'hearthwick' ? { town: v.town, tavern: Math.min(tuning.village.maxTier, v.hired.length + 1), ...(road ? { roads: [road] } : {}) } : {};
  return { id: `jump-${j.id}`, lumber: v.lumber, stone: v.stone, tiers, ...(v.hired.length ? { hired: [...v.hired], hench } : {}), ...town };
}

/** A floor room's create options for the jump (the run, which floor, where to stand), from its id alone. */
export function jumpFloorOptions(j: JumpPoint): Record<string, unknown> {
  return { ...j.run, floor: j.floor };
}
