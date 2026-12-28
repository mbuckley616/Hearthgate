import { tuning, type EnemyKind, type Style } from '../config/tuning';
import { DEFAULT_DUNGEON_TYPE, type DungeonType } from '../level/dungeonTypes';
import type { DamageType } from './types';

/**
 * Enemy roles (E1a; Michael, 29 Oct, decisions.md "E1, the enemy design pass"; the design doc's Enemy
 * roles): one behaviour a role, built once, and every enemy kind a dressing of one: its look (the
 * views, by kind), its numbers (`tuning[kind]`, with panel ranges) and, from E1b on, the state it
 * applies. So a dungeon type's roster is data: which kinds it has and what each is called there.
 * `boss` is not one of the eight: each boss keeps a brain of its own.
 */
export type EnemyRole = 'fodder' | 'shield' | 'charger' | 'archer' | 'caster' | 'leader' | 'heavy' | 'elite' | 'boss';

/**
 * The telegraph colour language, the same in every dungeon: red a strike, orange heavy or
 * unblockable, yellow a projectile or a charge, violet magic or a state.
 */
export type TelegraphColour = 'strike' | 'heavy' | 'projectile' | 'magic';

export const ROLES: Record<EnemyRole, { name: string; tell: TelegraphColour }> = {
  fodder: { name: 'Fodder', tell: 'strike' },
  shield: { name: 'Shield', tell: 'strike' },
  charger: { name: 'Charger', tell: 'projectile' },
  archer: { name: 'Archer', tell: 'projectile' },
  caster: { name: 'Caster', tell: 'magic' },
  leader: { name: 'Leader', tell: 'magic' },
  heavy: { name: 'Heavy', tell: 'heavy' },
  elite: { name: 'Elite', tell: 'heavy' },
  boss: { name: 'Boss', tell: 'strike' },
};

/** Each kind's role. The ids stay the slice's (the arena and old saves use them); only the dressing is the Crypt's. */
export const KIND_ROLE: Record<EnemyKind, EnemyRole> = {
  grunt: 'fodder',
  archer: 'archer',
  brute: 'heavy',
  warden: 'boss',
  shieldbearer: 'shield',
  hound: 'charger',
  priest: 'leader',
  knight: 'elite',
  wraith: 'caster',
  king: 'boss',
  gravehand: 'boss',
  ironRing: 'charger',
  silverRing: 'caster',
  boneRing: 'fodder',
  mason: 'boss',
  // Scenery with health (M1): never strikes or moves; heavy, so no Priest raises it and its brain is its own.
  wardstone: 'heavy',
  // The Mason's adds (M2): a plated Shieldbearer and a Wraith that rebuilds stones.
  mortarGuard: 'shield',
  chanter: 'caster',
  // The King's (K1): a Wraith that brings his crown back.
  crownbearer: 'caster',
  // The Warden's (W1): a Bone Priest for its hall, warded.
  cantor: 'leader',
  // And a Skeleton Archer that the blade staggers in one blow.
  skirmisher: 'archer',
  // The Goblin Warrens' (E1i): a Skeleton Warrior's brain, a goblin's numbers.
  cutter: 'fodder',
  slinger: 'archer',
  potlid: 'shield',
  warPig: 'charger',
  shaman: 'caster',
  ogre: 'heavy',
  packLeader: 'leader',
  chieftain: 'elite',
  // The Warrens' boss (G1b): Chief Grubnose on his War Pig.
  grubnose: 'boss',
  // His horn's adds (G2b): a Slinger and a Pot-lid, by weakness.
  nestSlinger: 'archer',
  potlidCrew: 'shield',
  // His loot pile: a heavy that only stands, as a Wardstone does.
  lootPile: 'heavy',
  // The Crypt's first resident that is not bones (Michael, 4 Dec, B): the Skeleton Warrior's brain, its own numbers.
  ghoul: 'fodder',
  // And the Crypt's second (Michael, 4 Dec, B): the Skeleton Archer's brain, a hex bolt for an arrow.
  cultist: 'archer',
  // And its third: the Crypt Hound's brain, a swarm of rats for a dog.
  rats: 'charger',
  // The road's (towns 3): a wolf on the Crypt Hound's brain.
  wolf: 'charger',
  // And a bandit on the Skeleton Warrior's.
  bandit: 'fodder',
  // The Druid Ruins' (towns 6): a Thornling, a knot of vines on the Skeleton Warrior's brain.
  thornling: 'fodder',
  // And a Briar Spitter on the Skeleton Archer's, lobbing a seed pod as the Goblin Slinger lobs its stone.
  briarSpitter: 'archer',
  // And a Barkshield on the Shieldbearer's, a sapling warrior behind a slab of bark.
  barkshield: 'shield',
  // And a Tusked Boar on the Hound's, committing early and running far.
  tuskedBoar: 'charger',
  // And a Rooted Cultist on the Wraith's, its circle rooting instead of chilling.
  rootedCultist: 'caster',
  // And a Mossback Treant on the Brute's, a slow low slam.
  mossbackTreant: 'heavy',
  // And a Thorn Warden on the Barrow Knight's, behind a shield of bark and thorn.
  thornWarden: 'elite',
  // And a Grove Speaker leads it, a brain of its own (it mends; it raises nothing).
  groveSpeaker: 'leader',
  // The Briar Heart's Stone-singer (towns 6, phase 2): a Crownbearer's caster, warded.
  stoneSinger: 'caster',
  // And its Bark Elder (phase 2): a Barkshield grown old on the Shieldbearer's brain, armoured.
  barkElder: 'shield',
  // And its Thornling knot (phase 2): quicker Thornlings on the Skeleton Warrior's brain, the blade's job.
  knotling: 'fodder',
  // The Ruins' boss (towns 6, Michael's A, 14 Dec): the Briar Heart, rooted at its hall's centre.
  briarHeart: 'boss',
  // And a bandit archer on the Skeleton Archer's.
  banditArcher: 'archer',
  // And a bandit shieldman on the Shieldbearer's.
  banditGuard: 'shield',
  // And a bandit captain on the Barrow Knight's.
  banditCaptain: 'elite',
  // And a hedge witch on the Wraith's.
  hedgeWitch: 'caster',
  // And a hornblower leads it, a brain of its own (it rallies; it raises nothing).
  hornblower: 'leader',
};

/** An elite's numbers on the Knight's brain: a road's bandit captain's (towns 3), a Thorn Warden's (towns 6), else the Barrow Knight's. */
export function eliteNumbers(e: { kind: EnemyKind }): typeof tuning.knight {
  return e.kind === 'banditCaptain' ? tuning.banditCaptain : e.kind === 'thornWarden' ? tuning.thornWarden : tuning.knight;
}

export const roleOf = (kind: EnemyKind): EnemyRole => KIND_ROLE[kind];

/**
 * The colour an enemy's telegraph draws in, from what it is winding up: a boss's sweep is a strike,
 * its slams heavy; an enemy armoured after a stagger (G1) is heavy whatever it swings, since nothing
 * will stop the blow.
 */
export function telegraphColour(e: { kind: EnemyKind; attack: string; armour?: number }): TelegraphColour {
  if (e.armour) return 'heavy';
  const role = roleOf(e.kind);
  // The Hollow King (G4b): his sword string a strike, his thrown crown yellow.
  if (e.kind === 'king') return e.attack === 'circles' ? 'magic' : e.attack === 'crown' || e.attack === 'crownSweep' ? 'projectile' : 'strike';
  // The Gravehand (H1): its sweep a strike (blockable), its palm slam heavy, its flick yellow.
  if (e.kind === 'gravehand') return e.attack === 'flick' ? 'projectile' : e.attack === 'slam' || e.attack === 'grab' || e.attack === 'knuckles' ? 'heavy' : 'strike';
  // The Ossuary Mason (M1): its maul string a strike (blockable), its hod's landing heavy.
  // Chief Grubnose (G1b): the Pig's charge a red line (a guard stops it), the Chief's sling yellow,
  // his looted string on foot (G2b) a strike.
  // Remounted (G3b), the third charge of a run has the orange rim: no guard stops it.
  if (e.kind === 'grubnose') return e.attack === 'sling' ? 'projectile' : e.attack === 'rush3' ? 'heavy' : 'strike';
  if (e.kind === 'mason') return e.attack === 'hod' ? 'heavy' : e.attack === 'grout' ? 'magic' : 'strike';
  // The Briar Heart (towns 6): its Thorn lash a strike, blockable, no rim; uprooted, the string's last
  // lash has the orange rim (`lashRim`), and its Root stomp is a red circle.
  if (e.kind === 'briarHeart') return e.attack === 'roots' ? 'magic' : e.attack === 'seeds' ? 'projectile' : e.attack === 'lashRim' ? 'heavy' : 'strike';
  if (role === 'boss') return e.attack === 'sweep' ? 'strike' : 'heavy';
  return ROLES[role].tell;
}

/**
 * Is the blow an enemy is winding up low (M1), along the ground, so a jump clears it? The same blows
 * `shove` tags with `HeroHit.low`: a heavy's slam, the Warden's sweep and slams, the Gravehand's
 * knuckles and sweep, and the Mason's enraged shockwave (its string's last step drawn as a circle).
 * The views draw the jump icon on these (menus 8); the sim never reads it.
 */
export function lowTelegraph(e: { kind: EnemyKind; attack: string; ai: string; tele: { shape: string } }): boolean {
  if (e.tele.shape === 'none') return false;
  if (e.kind === 'warden') return e.ai === 'sweepWindup' || e.ai === 'slamWindup';
  if (e.kind === 'gravehand') return e.attack === 'knuckles' || e.attack === 'sweep';
  if (e.kind === 'mason') return e.attack === 'string' && e.tele.shape === 'circle';
  if (e.kind === 'briarHeart') return e.attack === 'roots' || e.attack === 'stomp';
  if (e.kind === 'wardstone' || e.kind === 'lootPile') return false;
  return roleOf(e.kind) === 'heavy' && e.ai === 'slamWindup';
}

/**
 * The damage type of the blow an enemy is winding up (B3's types, read before the hit lands), the same
 * as the `HeroHit.type` it will carry: `damageTypes.test.ts` lands each one.
 */
export function attackType(e: { kind: EnemyKind; attack: string }): DamageType {
  switch (e.kind) {
    case 'grunt':
    case 'hound':
    case 'rats':
    case 'wolf':
    case 'bandit':
    case 'thornling':
    case 'knotling':
    case 'cutter':
    case 'ghoul':
      return 'edge';
    case 'archer':
    case 'skirmisher':
    case 'banditArcher':
    case 'tuskedBoar':
      return 'pierce';
    case 'brute':
    case 'ogre':
    case 'mossbackTreant':
    case 'chieftain':
    case 'shieldbearer':
    case 'knight':
    case 'banditCaptain':
    case 'thornWarden':
      return 'blunt';
    case 'warden':
      return e.attack === 'sweep' ? 'edge' : 'blunt';
    case 'king':
      return e.attack === 'circles' ? 'magic' : e.attack === 'crown' ? 'pierce' : 'edge';
    case 'gravehand':
      return e.attack === 'flick' ? 'pierce' : e.attack === 'grab' ? 'edge' : 'blunt';
    case 'ironRing':
      return 'blunt';
    case 'silverRing':
      return 'magic';
    case 'boneRing':
      return 'edge';
    case 'grubnose':
      return e.attack === 'sling' ? 'pierce' : e.attack === 'string' ? 'edge' : 'blunt';
    case 'mason':
      return e.attack === 'grout' ? 'magic' : 'blunt';
    case 'briarHeart':
      return e.attack === 'roots' ? 'magic' : e.attack === 'seeds' ? 'pierce' : e.attack === 'stomp' ? 'blunt' : 'edge';
    case 'wardstone':
    case 'lootPile':
    case 'mortarGuard':
    case 'slinger':
    case 'nestSlinger':
    case 'briarSpitter':
    case 'potlid':
    case 'potlidCrew':
    case 'banditGuard':
    case 'barkshield':
    case 'barkElder':
    case 'warPig':
      return 'blunt';
    case 'chanter':
    case 'crownbearer':
    case 'stoneSinger':
    case 'cultist':
      return 'magic';
    case 'priest':
    case 'hornblower':
    case 'groveSpeaker':
    case 'packLeader':
    case 'cantor':
    case 'wraith':
    case 'shaman':
    case 'hedgeWitch':
    case 'rootedCultist':
      return 'magic';
  }
}

/** What a telegraph shows: a hue, the type it was read from (when it was), and the unblockable rim. */
export interface Tell {
  colour: TelegraphColour;
  type?: DamageType;
  rim: boolean;
}

/**
 * B4 (Michael's A on the boss document, 16 Nov; `docs/bosses.md` 1.5): with damage types on, the hue
 * says the type (melee red, ranged yellow, magic violet) and orange leaves the fill for a rim that
 * says "do not block this: dodge or jump", on what was orange before (slams, heavies, an armoured
 * enemy's blow) and the King's crown sweep. With them off it is E1a's colour, no rim.
 */
export function telegraphTell(e: { kind: EnemyKind; attack: string; armour?: number }): Tell {
  const before = telegraphColour(e);
  const type = attackType(e);
  const colour: TelegraphColour = type === 'pierce' ? 'projectile' : type === 'magic' ? 'magic' : 'strike';
  return { colour, type, rim: before === 'heavy' || (e.kind === 'king' && e.attack === 'crownSweep') };
}

/**
 * An add's weakness (B5; `docs/bosses.md` 1.3): armoured takes a share of melee and ranged and all of
 * magic, so the mage's; warded turns a spell aside and takes arrows harder, so the archer's. A rule of
 * the kind, as its dressing is. The Gravehand's Iron and Silver Rings (H2) are the first; the Ossuary
 * Mason's Mortar Guards and Bone Chanters (M2) come next. Mutable so a test can lend a kind a weakness.
 */
export type AddWeakness = 'armoured' | 'warded';

export const ADD_WEAKNESS: Partial<Record<EnemyKind, AddWeakness>> = { ironRing: 'armoured', silverRing: 'warded', mortarGuard: 'armoured', chanter: 'warded', crownbearer: 'warded', cantor: 'warded', stoneSinger: 'warded', barkElder: 'armoured', nestSlinger: 'warded', potlidCrew: 'armoured' };

const WEAK_STYLE: Record<AddWeakness, Style> = { armoured: 'staff', warded: 'bow' };

/** The style a kind's adds are weak to, if any. */
export function weakTo(kind: EnemyKind): Style | undefined {
  const w = ADD_WEAKNESS[kind];
  return w ? WEAK_STYLE[w] : undefined;
}

/** What a kind is called in a dungeon type, one and many. */
export interface Dressing {
  name: string;
  plural: string;
}

/** The Crypt's names, every kind: a type's roster starts from it and renames its own. */
const CRYPT_NAMES: Record<EnemyKind, Dressing> = {
  grunt: { name: 'Skeleton Warrior', plural: 'Skeleton Warriors' },
  archer: { name: 'Skeleton Archer', plural: 'Skeleton Archers' },
  brute: { name: 'Bone Brute', plural: 'Bone Brutes' },
  warden: { name: 'The Warden', plural: 'The Warden' },
  shieldbearer: { name: 'Skeleton Shieldbearer', plural: 'Skeleton Shieldbearers' },
  hound: { name: 'Crypt Hound', plural: 'Crypt Hounds' },
  priest: { name: 'Bone Priest', plural: 'Bone Priests' },
  knight: { name: 'Barrow Knight', plural: 'Barrow Knights' },
  wraith: { name: 'Wraith', plural: 'Wraiths' },
  king: { name: 'The Hollow King', plural: 'The Hollow King' },
  gravehand: { name: 'The Gravehand', plural: 'The Gravehand' },
  ironRing: { name: 'Iron Ring', plural: 'Iron Rings' },
  silverRing: { name: 'Silver Ring', plural: 'Silver Rings' },
  boneRing: { name: 'Bone Ring', plural: 'Bone Rings' },
  mason: { name: 'The Ossuary Mason', plural: 'The Ossuary Mason' },
  wardstone: { name: 'Wardstone', plural: 'Wardstones' },
  mortarGuard: { name: 'Mortar Guard', plural: 'Mortar Guards' },
  chanter: { name: 'Bone Chanter', plural: 'Bone Chanters' },
  crownbearer: { name: 'Crownbearer', plural: 'Crownbearers' },
  cantor: { name: 'Grave Cantor', plural: 'Grave Cantors' },
  skirmisher: { name: 'Barrow Skirmisher', plural: 'Barrow Skirmishers' },
  cutter: { name: 'Goblin Cutter', plural: 'Goblin Cutters' },
  slinger: { name: 'Goblin Slinger', plural: 'Goblin Slingers' },
  potlid: { name: 'Pot-lid Goblin', plural: 'Pot-lid Goblins' },
  warPig: { name: 'War Pig', plural: 'War Pigs' },
  shaman: { name: 'Goblin Shaman', plural: 'Goblin Shamans' },
  ogre: { name: 'Cave Ogre', plural: 'Cave Ogres' },
  packLeader: { name: 'Pack Leader', plural: 'Pack Leaders' },
  chieftain: { name: 'Goblin Chieftain', plural: 'Goblin Chieftains' },
  grubnose: { name: 'Chief Grubnose', plural: 'Chief Grubnose' },
  nestSlinger: { name: 'Nest Slinger', plural: 'Nest Slingers' },
  potlidCrew: { name: 'Pot-lid Crew', plural: 'Pot-lid Crew' },
  lootPile: { name: 'Loot Pile', plural: 'Loot Piles' },
  ghoul: { name: 'Crypt Ghoul', plural: 'Crypt Ghouls' },
  cultist: { name: 'Crypt Cultist', plural: 'Crypt Cultists' },
  rats: { name: 'Grave-rat Swarm', plural: 'Grave-rat Swarms' },
  wolf: { name: 'Grey Wolf', plural: 'Grey Wolves' },
  bandit: { name: 'Road Bandit', plural: 'Road Bandits' },
  banditArcher: { name: 'Bandit Archer', plural: 'Bandit Archers' },
  banditGuard: { name: 'Bandit Shieldman', plural: 'Bandit Shieldmen' },
  banditCaptain: { name: 'Bandit Captain', plural: 'Bandit Captains' },
  hedgeWitch: { name: 'Hedge Witch', plural: 'Hedge Witches' },
  hornblower: { name: 'Bandit Hornblower', plural: 'Bandit Hornblowers' },
  thornling: { name: 'Thornling', plural: 'Thornlings' },
  briarSpitter: { name: 'Briar Spitter', plural: 'Briar Spitters' },
  barkshield: { name: 'Barkshield', plural: 'Barkshields' },
  tuskedBoar: { name: 'Tusked Boar', plural: 'Tusked Boars' },
  rootedCultist: { name: 'Rooted Cultist', plural: 'Rooted Cultists' },
  mossbackTreant: { name: 'Mossback Treant', plural: 'Mossback Treants' },
  thornWarden: { name: 'Thorn Warden', plural: 'Thorn Wardens' },
  groveSpeaker: { name: 'Grove Speaker', plural: 'Grove Speakers' },
  stoneSinger: { name: 'Stone-singer', plural: 'Stone-singers' },
  barkElder: { name: 'Bark Elder', plural: 'Bark Elders' },
  knotling: { name: 'Thornling', plural: 'Thornling knot' },
  briarHeart: { name: 'The Briar Heart', plural: 'The Briar Heart' },
};

/**
 * Rosters by dungeon type. The Crypt's is today's four, renamed (E1a: no change to the fight); a type
 * without its own roster borrows the Crypt's until it has one. The Warrens' kinds (E1i) are kinds of
 * their own, named here, and take a Crypt kind's place in a Warrens room (`ROOM_KINDS`).
 */
export const ROSTERS: Partial<Record<DungeonType, Record<EnemyKind, Dressing>>> = {
  hauntedCrypt: CRYPT_NAMES,
};

/**
 * The kind a generated room's group spawns in place of a Crypt kind, by dungeon type (E1i): the
 * composer (`roomMix.ts`) still spends its budget on the Crypt's kinds, with the same draws from the
 * seeded stream, and a type swaps in its own dressing of each role it has built. So a Crypt room is
 * the room it always was, and a Warrens room keeps its shape as goblins replace skeletons.
 */
export const ROOM_KINDS: Partial<Record<DungeonType, Partial<Record<EnemyKind, EnemyKind>>>> = {
  goblinWarrens: { grunt: 'cutter', archer: 'slinger', shieldbearer: 'potlid', hound: 'warPig', wraith: 'shaman', brute: 'ogre', priest: 'packLeader', knight: 'chieftain' },
  // The Druid Ruins (towns 6, Michael's A on its twist, 14 Dec): every role its own.
  druidRuins: { grunt: 'thornling', archer: 'briarSpitter', shieldbearer: 'barkshield', hound: 'tuskedBoar', wraith: 'rootedCultist', brute: 'mossbackTreant', knight: 'thornWarden', priest: 'groveSpeaker' },
};

/** The Warrens' goblins and their pig (E1i): not bones, so no Bone Priest raises one. */
export const GOBLINS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['cutter', 'slinger', 'potlid', 'warPig', 'shaman', 'ogre', 'packLeader', 'chieftain', 'nestSlinger', 'potlidCrew']);

/** The Druid Ruins' growing things and their folk (towns 6): not bones, so no Bone Priest raises one. */
export const RUIN_FOLK: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['thornling', 'briarSpitter', 'barkshield', 'tuskedBoar', 'rootedCultist', 'mossbackTreant', 'thornWarden', 'groveSpeaker', 'stoneSinger', 'barkElder', 'knotling']);

/**
 * The road's band (towns 3: "Wolves, an ogre, bandits"): an ambush clearing's composer kinds swapped
 * for the road's as a Warrens room swaps in goblins, from the same draws, so a seed's clearing keeps
 * its shape. A kind with no road dressing yet stays the composer's (the bandits come next).
 */
export const ROAD_KINDS: Partial<Record<EnemyKind, EnemyKind>> = { grunt: 'bandit', archer: 'banditArcher', shieldbearer: 'banditGuard', knight: 'banditCaptain', wraith: 'hedgeWitch', priest: 'hornblower', hound: 'wolf', brute: 'ogre' };

/** The road's band: what a hornblower's rally reaches (towns 3). */
export const ROAD_BAND: ReadonlySet<EnemyKind> = new Set<EnemyKind>(Object.values(ROAD_KINDS));

/** What a room of `type` spawns for the composer's `kind` (on a road, the road's dressing first). */
export function roomKindIn(kind: EnemyKind, type: DungeonType = DEFAULT_DUNGEON_TYPE, road = false): EnemyKind {
  if (road) return ROAD_KINDS[kind] ?? kind;
  return ROOM_KINDS[type]?.[kind] ?? kind;
}

/**
 * The Crypt's residents that are not bones (Michael, 4 Dec, B on "More varied enemies"): each takes a
 * share of one Crypt kind's places in a generated room, counted through the room's group in order (the
 * nth of that kind is the resident when the running share crosses a whole number), so it costs no
 * draw from the seeded stream and a seed's room keeps its shape and spots. `share` 0 is the old room.
 */
export const CRYPT_RESIDENTS: Partial<Record<EnemyKind, { kind: EnemyKind; share: () => number }>> = {
  grunt: { kind: 'ghoul', share: () => tuning.ghoul.share },
  archer: { kind: 'cultist', share: () => tuning.cultist.share },
  hound: { kind: 'rats', share: () => tuning.rats.share },
};

/** The Crypt's residents that are not bones, and the road's beasts: no Bone Priest raises one. */
export const NOT_BONES: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['ghoul', 'cultist', 'rats', 'wolf', 'bandit', 'banditArcher', 'banditGuard', 'banditCaptain', 'hedgeWitch', 'hornblower']);

/** The kind the `nth` (from 0) of a room's `kind` spawns as in a `type` room, residents counted in. */
export function roomKindAt(kind: EnemyKind, nth: number, type: DungeonType = DEFAULT_DUNGEON_TYPE, road = false): EnemyKind {
  if (road) return roomKindIn(kind, type, true);
  if (type === 'hauntedCrypt') {
    const r = CRYPT_RESIDENTS[kind];
    if (r) {
      const share = Math.max(0, Math.min(1, r.share()));
      if (Math.floor((nth + 1) * share + 1e-9) > Math.floor(nth * share + 1e-9)) return r.kind;
    }
  }
  return roomKindIn(kind, type);
}

export function dressing(kind: EnemyKind, type: DungeonType = DEFAULT_DUNGEON_TYPE): Dressing {
  return (ROSTERS[type] ?? ROSTERS[DEFAULT_DUNGEON_TYPE]!)[kind];
}

/**
 * Mini-bosses' names (G4) by dungeon type: a named elite takes one from the floor's seeded stream. A
 * type without its own list borrows the Crypt's, as with rosters.
 */
export const MINIBOSS_NAMES: Partial<Record<DungeonType, readonly string[]>> = {
  hauntedCrypt: ['Sir Aldous the Hollow', 'Lady Merrow of the Barrows', 'The Ashen Steward', 'Old Grevil, Bone-Crowned', 'Captain Hesk', 'The Pale Reeve'],
  // The Ruins' named Thorn Wardens (towns 6): as many as the Crypt's, so a seed draws the same place.
  druidRuins: ['Old Hollowheart', 'The Briar Knight', 'Mother Thistle', 'Gnarlwood the Elder', 'Sir Bramblecoat', 'The Green Reeve'],
};

/** A road's mini-boss is a bandit captain with a road name; as many as the Crypt's, so a seed draws the same place in the list. */
export const ROAD_MINIBOSS_NAMES: readonly string[] = ['Red Corwin', 'Black Annis of the Ditch', 'Tolly Two-Knives', 'Captain Vesk', 'Mad Orla', 'Hob the Tollman'];

export function minibossNames(type: DungeonType = DEFAULT_DUNGEON_TYPE, road = false): readonly string[] {
  if (road) return ROAD_MINIBOSS_NAMES;
  return MINIBOSS_NAMES[type] ?? MINIBOSS_NAMES[DEFAULT_DUNGEON_TYPE]!;
}
