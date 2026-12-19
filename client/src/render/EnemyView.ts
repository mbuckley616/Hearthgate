import * as THREE from 'three';
import { enemyStats, tuning, type EnemyKind } from '@hearthgate/shared/config/tuning';
import type { EnemyState } from '@hearthgate/shared/sim/types';
import { chargeWindupMs, heavyNumbers, kingPace, shieldNumbers } from '@hearthgate/shared/sim/enemies';
import { gravehandLift } from '@hearthgate/shared/sim/gravehand';
import { brighten } from './enemyColour';
import { WEAKNESS_ICON_LIFT, WEAKNESS_ICON_SIZE, weaknessIconFor, weaknessIconTexture } from './weaknessIcon';
import { handles, mergeRigidParts, shadowFromLargeParts, skinParts } from './merge';
import { Bow, Palette, UP, buildQuiver, glowMaterial, segmentGeo } from './props';
import {
  DEG,
  clamp01,
  direction,
  easeInOut,
  easeOut,
  lerpAngle,
  lerpPose,
  pose,
  poseArms,
  poseLegs,
  type Arm,
  type Dims,
  type Leg,
  type UpperPose,
} from './rig';

/** Grunt-sized proportions (skeletons; once goblins); bigger kinds scale the whole model. */
const DIMS: Dims = {
  hipHeight: 0.78,
  chestOffset: 0.1,
  headHeight: 0.46,
  shoulder: { x: 0.2, y: 0.32 },
  upperArm: 0.27,
  forearm: 0.27,
  hipJoint: { x: 0.1, y: -0.04 },
  thigh: 0.36,
  shin: 0.34,
  ankleHeight: 0.07,
  footSpacing: 0.15,
};

/** Model scale per kind: the rig is goblin-sized, so heights match the sim's body heights. */
const SCALE: Record<EnemyKind, number> = { grunt: 1, archer: 1, brute: 1.45, warden: 1.95, shieldbearer: 1.05, hound: 1, priest: 1.05, knight: 1.2, wraith: 1.05, king: 1.6, gravehand: 1.5, ironRing: 1, silverRing: 1, boneRing: 1, mason: 2.15, wardstone: 1, mortarGuard: 1.15, chanter: 1.05, crownbearer: 1.05, cantor: 1.1, skirmisher: 0.95, cutter: 0.78, slinger: 0.78, potlid: 0.82, warPig: 1.15, shaman: 0.8, ogre: 1.6, packLeader: 0.86, chieftain: 1, grubnose: 1.7, nestSlinger: 0.78, potlidCrew: 0.82, lootPile: 1, ghoul: 0.98, cultist: 1, rats: 1, wolf: 1, bandit: 1.02, banditArcher: 1.02, banditGuard: 1.08, banditCaptain: 1.12, hedgeWitch: 1, hornblower: 1.02, thornling: 0.85, knotling: 0.85, briarSpitter: 0.9, barkshield: 1.08, barkElder: 1.3, tuskedBoar: 1.08, rootedCultist: 1.02, mossbackTreant: 1.65, thornWarden: 1.22, groveSpeaker: 1.06, stoneSinger: 1.06, briarHeart: 2.4 };

const BASE: UpperPose = {
  handYaw: -35,
  handHeight: 0.0,
  handReach: 0.32,
  bladeYaw: 10,
  bladePitch: 30,
  offYaw: 40,
  offHeight: 0.0,
  offReach: 0.3,
  twist: 0,
  lean: 18,
  crouch: 0.06,
  draw: 0,
  spin: 0,
  flip: 0,
  lift: 0,
};

/** Key poses per kind, by name. */
const POSES: Record<EnemyKind, Record<string, UpperPose>> = {
  grunt: {
    guard: BASE,
    windup: pose(BASE, { handYaw: -60, handHeight: 0.55, handReach: 0.16, bladeYaw: -150, bladePitch: 70, offYaw: 25, offHeight: 0.25, offReach: 0.38, twist: -30, lean: 2, crouch: 0.1 }),
    slash1: pose(BASE, { handYaw: 20, handHeight: -0.05, handReach: 0.42, bladeYaw: 40, bladePitch: -40, offYaw: 55, offReach: 0.2, twist: 30, lean: 26, crouch: 0.12 }),
    between: pose(BASE, { handYaw: 35, handHeight: 0.25, handReach: 0.3, bladeYaw: 110, bladePitch: 20, offYaw: 55, offHeight: 0.05, offReach: 0.22, twist: 35, lean: 14, crouch: 0.08 }),
    slash2: pose(BASE, { handYaw: -70, handHeight: 0.2, handReach: 0.45, bladeYaw: -80, bladePitch: 0, offYaw: 35, offHeight: 0.1, twist: -35, lean: 22, crouch: 0.1 }),
  },
  // Its shield held square in front (E1b); drawn back for the bash, then driven forward.
  shieldbearer: {
    guard: pose(BASE, { handYaw: -50, handHeight: 0.05, handReach: 0.22, bladeYaw: 20, bladePitch: 50, offYaw: 5, offHeight: 0.12, offReach: 0.42, twist: 10, lean: 14, crouch: 0.1 }),
    windup: pose(BASE, { handYaw: -60, handHeight: 0.1, handReach: 0.18, bladeYaw: 20, bladePitch: 50, offYaw: 35, offHeight: 0.1, offReach: 0.2, twist: -30, lean: 4, crouch: 0.14 }),
    slash1: pose(BASE, { handYaw: -40, handHeight: 0.05, handReach: 0.2, bladeYaw: 20, bladePitch: 50, offYaw: -5, offHeight: 0.12, offReach: 0.55, twist: 25, lean: 30, crouch: 0.12 }),
  },
  // The Hollow King (G4b): a long blade raised high for each cut of his string, and his crown drawn
  // back over the shoulder and flung.
  king: {
    guard: pose(BASE, { handYaw: -40, handHeight: 0.05, handReach: 0.26, bladeYaw: 30, bladePitch: 55, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 8 }),
    windup: pose(BASE, { handYaw: -70, handHeight: 0.6, handReach: 0.16, bladeYaw: -150, bladePitch: 70, offYaw: 25, offHeight: 0.25, offReach: 0.38, twist: -35, lean: 2, crouch: 0.1 }),
    slash1: pose(BASE, { handYaw: 25, handHeight: -0.05, handReach: 0.45, bladeYaw: 40, bladePitch: -40, offYaw: 55, offReach: 0.2, twist: 35, lean: 26, crouch: 0.12 }),
    throwWind: pose(BASE, { handYaw: -50, handHeight: 0.05, handReach: 0.22, bladeYaw: 30, bladePitch: 55, offYaw: 80, offHeight: 0.55, offReach: 0.15, twist: 30, lean: -4, crouch: 0.06 }),
    throw: pose(BASE, { handYaw: -50, handHeight: 0.05, handReach: 0.22, bladeYaw: 30, bladePitch: 55, offYaw: -10, offHeight: 0.25, offReach: 0.5, twist: -30, lean: 22, crouch: 0.1 }),
  },
  // The Barrow Knight (E1f) holds its shield as a Shieldbearer, set lower into the rush.
  knight: {
    guard: pose(BASE, { handYaw: -50, handHeight: 0.05, handReach: 0.22, bladeYaw: 20, bladePitch: 50, offYaw: 5, offHeight: 0.12, offReach: 0.42, twist: 10, lean: 14, crouch: 0.1 }),
    windup: pose(BASE, { handYaw: -60, handHeight: 0.1, handReach: 0.18, bladeYaw: 20, bladePitch: 50, offYaw: 35, offHeight: 0.1, offReach: 0.2, twist: -30, lean: 4, crouch: 0.14 }),
    slash1: pose(BASE, { handYaw: -40, handHeight: 0.05, handReach: 0.2, bladeYaw: 20, bladePitch: 50, offYaw: -5, offHeight: 0.12, offReach: 0.55, twist: 25, lean: 30, crouch: 0.12 }),
    rush: pose(BASE, { handYaw: -50, handHeight: 0.0, handReach: 0.2, bladeYaw: 20, bladePitch: 50, offYaw: 0, offHeight: 0.18, offReach: 0.45, twist: 5, lean: 34, crouch: 0.2 }),
  },
  // Staff in hand (E1e); both arms raised over the remains while it chants.
  priest: {
    guard: pose(BASE, { handYaw: -20, handHeight: 0.1, handReach: 0.3, bladeYaw: 0, bladePitch: 0, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 6 }),
    chant: pose(BASE, { handYaw: -15, handHeight: 0.55, handReach: 0.35, bladeYaw: 0, bladePitch: 10, offYaw: 20, offHeight: 0.5, offReach: 0.4, twist: 0, lean: -6, crouch: 0 }),
  },
  // The Warden's Grave Cantor (W1): the Priest's staff and raised hands.
  cantor: {
    guard: pose(BASE, { handYaw: -20, handHeight: 0.1, handReach: 0.3, bladeYaw: 0, bladePitch: 0, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 6 }),
    chant: pose(BASE, { handYaw: -15, handHeight: 0.55, handReach: 0.35, bladeYaw: 0, bladePitch: 10, offYaw: 20, offHeight: 0.5, offReach: 0.4, twist: 0, lean: -6, crouch: 0 }),
  },
  // Four-legged (E1c): its body is its own mesh, so the rig's arms are hidden and the poses idle.
  hound: { guard: BASE },
  warPig: { guard: BASE },
  rats: { guard: BASE },
  wolf: { guard: BASE },
  tuskedBoar: { guard: BASE },
  // Chief Grubnose on his Pig (G1b): the Pig's frame, the rider built on its back.
  grubnose: { guard: BASE },
  // The Wraith (E1d) channels with the Priest's raised hands.
  // The Gravehand's rig is hidden (H1): its hand is posed in update(), so only a guard is needed here.
  gravehand: {
    guard: pose(BASE, {}),
  },
  ironRing: { guard: pose(BASE, {}) },
  silverRing: { guard: pose(BASE, {}) },
  boneRing: { guard: pose(BASE, {}) },
  // The Ossuary Mason (M1): the Brute's maul poses, raised for each swing of the string and for the hod.
  mason: {
    guard: pose(BASE, { handYaw: -45, handHeight: 0.3, handReach: 0.2, bladeYaw: -160, bladePitch: 60, offYaw: 45, offHeight: 0.05, offReach: 0.3, lean: 16 }),
    raise: pose(BASE, { handYaw: -10, handHeight: 0.68, handReach: 0.12, bladeYaw: 180, bladePitch: 70, offYaw: 10, offHeight: 0.66, offReach: 0.14, lean: -10, crouch: 0.04 }),
    smash: pose(BASE, { handYaw: -5, handHeight: -0.1, handReach: 0.45, bladeYaw: 0, bladePitch: -55, offYaw: 15, offHeight: -0.08, offReach: 0.42, lean: 38, crouch: 0.26 }),
    hodBack: pose(BASE, { handYaw: -45, handHeight: 0.3, handReach: 0.2, bladeYaw: -160, bladePitch: 60, offYaw: 80, offHeight: 0.6, offReach: 0.12, twist: 30, lean: -6 }),
    hodThrow: pose(BASE, { handYaw: -45, handHeight: 0.3, handReach: 0.2, bladeYaw: -160, bladePitch: 60, offYaw: -10, offHeight: 0.35, offReach: 0.5, twist: -30, lean: 24 }),
  },
  wardstone: { guard: pose(BASE, {}) },
  lootPile: { guard: pose(BASE, {}) },
  // The Mason's adds (M2): a plated Shieldbearer and a Wraith's chant.
  mortarGuard: {
    guard: pose(BASE, { handYaw: -50, handHeight: 0.05, handReach: 0.22, bladeYaw: 20, bladePitch: 50, offYaw: 5, offHeight: 0.12, offReach: 0.42, twist: 10, lean: 14, crouch: 0.1 }),
    windup: pose(BASE, { handYaw: -60, handHeight: 0.1, handReach: 0.18, bladeYaw: 20, bladePitch: 50, offYaw: 35, offHeight: 0.1, offReach: 0.2, twist: -30, lean: 4, crouch: 0.14 }),
    slash1: pose(BASE, { handYaw: -40, handHeight: 0.05, handReach: 0.2, bladeYaw: 20, bladePitch: 50, offYaw: -5, offHeight: 0.12, offReach: 0.55, twist: 25, lean: 30, crouch: 0.12 }),
  },
  chanter: {
    guard: pose(BASE, { handYaw: -20, handHeight: 0.1, handReach: 0.3, bladeYaw: 0, bladePitch: 0, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 6 }),
    chant: pose(BASE, { handYaw: -15, handHeight: 0.55, handReach: 0.35, bladeYaw: 0, bladePitch: 10, offYaw: 20, offHeight: 0.5, offReach: 0.4, twist: 0, lean: -6, crouch: 0 }),
  },  // The King's (K1): a Wraith's chant, a crown held up.
  crownbearer: {
    guard: pose(BASE, { handYaw: -20, handHeight: 0.1, handReach: 0.3, bladeYaw: 0, bladePitch: 0, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 6 }),
    chant: pose(BASE, { handYaw: -15, handHeight: 0.55, handReach: 0.35, bladeYaw: 0, bladePitch: 10, offYaw: 20, offHeight: 0.5, offReach: 0.4, twist: 0, lean: -6, crouch: 0 }),
  },
  wraith: {
    guard: pose(BASE, { handYaw: -20, handHeight: 0.1, handReach: 0.3, bladeYaw: 0, bladePitch: 0, offYaw: 40, offHeight: 0, offReach: 0.25, lean: 6 }),
    chant: pose(BASE, { handYaw: -15, handHeight: 0.55, handReach: 0.35, bladeYaw: 0, bladePitch: 10, offYaw: 20, offHeight: 0.5, offReach: 0.4, twist: 0, lean: -6, crouch: 0 }),
  },
  // Bow in the left hand, string hand at the cheek when aiming.
  archer: {
    guard: pose(BASE, { handYaw: -30, handHeight: 0.05, handReach: 0.26, bladeYaw: 70, bladePitch: 65, offYaw: 55, offHeight: -0.02, offReach: 0.3, lean: 12 }),
    aim: pose(BASE, { handYaw: -24, handHeight: 0.42, handReach: 0.1, bladeYaw: 38, bladePitch: 84, offYaw: 35, offHeight: 0.36, offReach: 0.52, twist: -40, lean: 4, draw: 1 }),
    loose: pose(BASE, { handYaw: -70, handHeight: 0.44, handReach: 0.14, bladeYaw: 38, bladePitch: 84, offYaw: 35, offHeight: 0.36, offReach: 0.52, twist: -40, lean: 4, draw: 0 }),
  },
  // The Warden's Barrow Skirmisher (W1): the archer's draw.
  skirmisher: {
    guard: pose(BASE, { handYaw: -30, handHeight: 0.05, handReach: 0.26, bladeYaw: 70, bladePitch: 65, offYaw: 55, offHeight: -0.02, offReach: 0.3, lean: 12 }),
    aim: pose(BASE, { handYaw: -24, handHeight: 0.42, handReach: 0.1, bladeYaw: 38, bladePitch: 84, offYaw: 35, offHeight: 0.36, offReach: 0.52, twist: -40, lean: 4, draw: 1 }),
    loose: pose(BASE, { handYaw: -70, handHeight: 0.44, handReach: 0.14, bladeYaw: 38, bladePitch: 84, offYaw: 35, offHeight: 0.36, offReach: 0.52, twist: -40, lean: 4, draw: 0 }),
  },
  // Club over the shoulder; overhead with both hands; smashed into the floor.
  brute: {
    guard: pose(BASE, { handYaw: -45, handHeight: 0.3, handReach: 0.2, bladeYaw: -160, bladePitch: 60, offYaw: 45, offHeight: 0.05, offReach: 0.3, lean: 16 }),
    raise: pose(BASE, { handYaw: -10, handHeight: 0.68, handReach: 0.12, bladeYaw: 180, bladePitch: 70, offYaw: 10, offHeight: 0.66, offReach: 0.14, lean: -10, crouch: 0.04 }),
    smash: pose(BASE, { handYaw: -5, handHeight: -0.1, handReach: 0.45, bladeYaw: 0, bladePitch: -55, offYaw: 15, offHeight: -0.08, offReach: 0.42, lean: 38, crouch: 0.26 }),
  },
  // Greataxe held two-handed.
  warden: {
    guard: pose(BASE, { handYaw: -30, handHeight: 0.05, handReach: 0.34, bladeYaw: 20, bladePitch: 55, offYaw: -5, offHeight: 0.18, offReach: 0.3, lean: 8 }),
    sweepBack: pose(BASE, { handYaw: -100, handHeight: 0.3, handReach: 0.35, bladeYaw: -170, bladePitch: 10, offYaw: -60, offHeight: 0.3, offReach: 0.26, twist: -55, lean: 6, crouch: 0.12 }),
    sweepAcross: pose(BASE, { handYaw: 70, handHeight: 0.2, handReach: 0.45, bladeYaw: 100, bladePitch: 0, offYaw: 50, offHeight: 0.2, offReach: 0.36, twist: 60, lean: 16, crouch: 0.1 }),
    raise: pose(BASE, { handYaw: -10, handHeight: 0.72, handReach: 0.12, bladeYaw: 0, bladePitch: 120, offYaw: 10, offHeight: 0.68, offReach: 0.14, lean: -12, crouch: 0.02 }),
    smash: pose(BASE, { handYaw: -5, handHeight: -0.1, handReach: 0.48, bladeYaw: 0, bladePitch: -45, offYaw: 12, offHeight: -0.06, offReach: 0.42, lean: 36, crouch: 0.28 }),
    roar: pose(BASE, { handYaw: -100, handHeight: 0.4, handReach: 0.5, bladeYaw: -100, bladePitch: 40, offYaw: 100, offHeight: 0.4, offReach: 0.5, lean: -22, crouch: 0.1 }),
  },
  // A Goblin Cutter (E1i) swings as a Skeleton Warrior does, on a smaller body; filled in below.
  cutter: {},
  // A Goblin Slinger (E1i) winds up and lets fly as a Skeleton Archer does; filled in below.
  slinger: {},
  // A Pot-lid Goblin (E1i) holds and bashes as a Shieldbearer does; filled in below.
  potlid: {},
  // Grubnose's horn (G2b): a Slinger and a Pot-lid by weakness; filled in below.
  nestSlinger: {},
  potlidCrew: {},
  // A Goblin Shaman (E1i) channels as a Wraith does, staff held up; filled in below.
  shaman: {},
  // A Cave Ogre (E1i) raises and brings down its club as a Bone Brute does; filled in below.
  ogre: {},
  // A Mossback Treant (towns 6) raises and brings down its arms as a Bone Brute does.
  mossbackTreant: {},
  // A Goblin Pack Leader (E1i) throws its arms up to cry as a Bone Priest raises; filled in below.
  packLeader: {},
  // A Goblin Chieftain (E1i) holds and bashes as a Shieldbearer does, its lid up as it cries; filled in below.
  chieftain: {},
  // A Crypt Ghoul claws as a Skeleton Warrior swings; filled in below.
  ghoul: {},
  // A road bandit swings as a Skeleton Warrior does; filled in below.
  bandit: {},
  // And a bandit archer draws as a Skeleton Archer does.
  banditArcher: {},
  // And a bandit shieldman bashes as a Shieldbearer does.
  banditGuard: {},
  // And a bandit captain rushes and bashes as a Barrow Knight does.
  banditCaptain: {},
  // A Thorn Warden (towns 6) rushes, guards and bashes as the Knight does.
  thornWarden: {},
  // A Grove Speaker (towns 6) lifts its staff over the wounded as a Bone Priest over the remains.
  groveSpeaker: {},
  stoneSinger: {},
  // The Briar Heart (towns 6) lashes as the Mason swings its maul; set below.
  briarHeart: {},
  // A Thornling (towns 6) lashes as a Skeleton Warrior swings.
  thornling: {},
  knotling: {},
  // And a Briar Spitter aims and lobs as a Skeleton Archer draws.
  briarSpitter: {},
  // And a Barkshield braces and bashes as a Shieldbearer does.
  barkshield: {},
  barkElder: {},
  // And a hedge witch channels as a Wraith does.
  hedgeWitch: {},
  // And a Rooted Cultist channels as a Wraith does.
  rootedCultist: {},
  // And a hornblower lifts its horn as a Bone Priest lifts its staff.
  hornblower: {},
  // A Crypt Cultist aims and hurls as a Skeleton Archer looses; filled in below.
  cultist: {},
};
POSES.cutter = POSES.grunt;
POSES.ghoul = POSES.grunt;
POSES.bandit = POSES.grunt;
POSES.banditArcher = POSES.archer;
POSES.banditGuard = POSES.shieldbearer;
POSES.banditCaptain = POSES.knight;
POSES.thornWarden = POSES.knight;
POSES.groveSpeaker = POSES.priest;
POSES.stoneSinger = POSES.priest;
POSES.briarHeart = POSES.mason;
POSES.thornling = POSES.grunt;
POSES.knotling = POSES.grunt;
POSES.briarSpitter = POSES.archer;
POSES.barkshield = POSES.shieldbearer;
POSES.barkElder = POSES.shieldbearer;
POSES.hedgeWitch = POSES.wraith;
POSES.rootedCultist = POSES.wraith;
POSES.hornblower = POSES.priest;
POSES.cultist = POSES.archer;
POSES.slinger = POSES.archer;
POSES.potlid = POSES.shieldbearer;
POSES.potlidCrew = POSES.shieldbearer;
POSES.nestSlinger = POSES.archer;
POSES.shaman = POSES.wraith;
POSES.ogre = POSES.brute;
POSES.mossbackTreant = POSES.brute;
POSES.packLeader = POSES.priest;
POSES.chieftain = POSES.shieldbearer;

const STAGGER = pose(BASE, { handYaw: -25, handHeight: -0.22, handReach: 0.22, bladeYaw: 0, bladePitch: -70, offYaw: 30, offHeight: -0.22, offReach: 0.2, lean: 38, crouch: 0.18 });
const HEALTH_BAR_WIDTH = 0.7;

type Mesh = (geo: THREE.BufferGeometry, m: THREE.Material, x?: number, y?: number, z?: number) => THREE.Mesh;

/** One enemy: shared rig and animation, per-kind look and poses. */
/** An enemy's frost shell: a translucent ice block around the body, hidden until it is frozen. */
function frostShell(): THREE.Mesh {
  const ice = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.5, 1.55, 7).translate(0, 0.78, 0),
    new THREE.MeshStandardMaterial({
      color: 0xbfe8ff,
      emissive: 0x2a6a9a,
      emissiveIntensity: 0.6,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  ice.name = 'frost-shell';
  return ice;
}

let warmShell: THREE.Mesh | undefined;

/**
 * A shown frost shell for the level's warm-up (`WarmExtras`; the critic, 17 Dec): the warm-up can run before the
 * first snapshot has built the hall's enemies, and then the first freeze compiled the shell's program mid-fight.
 * One for the page, never disposed, so its program stays.
 */
export function frostShellWarm(): THREE.Mesh {
  warmShell ??= frostShell();
  warmShell.visible = true;
  return warmShell;
}

export class EnemyView {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private rig = new THREE.Group();
  private pelvis = new THREE.Group();
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private arms!: Record<'R' | 'L', Arm>;
  private legs!: Record<'R' | 'L', Leg>;
  /** Right-hand weapon (cleaver, club, axe); the archer's bow sits in the left hand instead. */
  private weapon = new THREE.Group();
  private bow: Bow | null = null;
  /** Skeleton grunts' round shield, worn on the off arm. */
  private shield: THREE.Group | null = null;
  /** A Goblin Cutter's sack (Pilfer, E1i), slung over its head while it runs with the party's coin. */
  private sack: THREE.Mesh | null = null;
  private glint: THREE.Mesh;
  private eyes: THREE.MeshBasicMaterial;
  private materials: THREE.MeshStandardMaterial[] = [];
  private stars = new THREE.Group();
  /** Chief Grubnose (G1b, G2b): his rider and the Pig's parts, so the Chief can stand down off it. */
  private rider: THREE.Group | null = null;
  private mount: THREE.Object3D[] = [];
  /**
   * The Pig lying stunned where it threw him (G2b): a copy of the mount on its side with stars over
   * it, held in the world at the spot this view first saw phase 2. The sim keeps no Pig of its own, so
   * a browser that joins mid-phase lays it where the Chief stands then.
   */
  private downPig: THREE.Group | null = null;
  private downStars = new THREE.Group();
  private fall: { x: number; z: number; yaw: number } | null = null;
  /** A mini-boss's gold crown (G4), built for every figure and shown on a named one. */
  private crown = new THREE.Group();
  private crowned = false;
  /** The Hollow King's crown in flight (G4b), drawn from the root along the line he threw it down. */
  private flying: THREE.Group | null = null;
  /** The Gravehand (H1): a bone hand of boxes in place of the rig, held at the height the sim says. */
  private hand: THREE.Group | null = null;
  /** The Gravehand's rings (H2): one torus in place of the rig, rolled or spun in update(). */
  private ring: THREE.Group | null = null;
  private handLift = 0;
  private ice: THREE.Mesh;
  private mark: THREE.Mesh;
  /** A soft dark disc under the feet in place of the figure's own shadow (`look.enemyBlobShadows`); null when off. */
  private blob: THREE.Mesh | null = null;
  private blobSize = 1;
  private hpBack: THREE.Sprite;
  private hpFill: THREE.Sprite;
  /** The style this add is weak to, over its head (menus 8), if it has a weakness. */
  readonly weakness: THREE.Sprite | null = null;

  private pose: UpperPose = { ...BASE };
  private from: UpperPose = { ...BASE };
  private lastAi = '';
  private gaitPhase = Math.random() * 10;
  private lastHitAt = -1;
  private flinch = 0;
  private flinchSide = 1;
  /** Launched corpses (K1): this death flew, so it is drawn on an arc. The sim drops the mark on landing. */
  private flew = false;
  private time = 0;

  constructor(
    readonly kind: EnemyKind,
    palette: Palette,
  ) {
    const mat = (color: number, params: THREE.MeshStandardMaterialParameters = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...params });
      this.materials.push(m);
      return m;
    };
    this.eyes = new THREE.MeshBasicMaterial({ color: kind === 'warden' ? 0xff8a2a : kind === 'wolf' ? 0xffd84a : 0xff3a2a, toneMapped: false });
    const mesh: Mesh = (geo, m, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      return o;
    };

    this.root.add(this.body);
    this.body.add(this.rig);
    this.rig.add(this.pelvis);
    this.pelvis.add(this.chest);
    this.chest.position.y = DIMS.chestOffset;
    this.chest.add(this.head);
    this.head.position.y = DIMS.headHeight;
    this.body.scale.setScalar(SCALE[kind]);

    if (kind === 'warden') this.buildWarden(mat, mesh);
    else if (kind === 'brute' || kind === 'mason' || kind === 'ogre' || kind === 'mossbackTreant' || kind === 'briarHeart') this.buildBrute(mat, mesh, kind === 'ogre');
    if (kind === 'mossbackTreant' || kind === 'briarHeart') this.dressTreant(mat, mesh);
    if (kind === 'briarHeart') this.dressHeart(mat, mesh);
    else if (kind === 'hound' || kind === 'warPig' || kind === 'grubnose' || kind === 'tuskedBoar') this.buildHound(mat, mesh);
    else if (kind === 'rats') this.buildRats(mat, mesh);
    else if (kind === 'wolf') this.buildWolf(mat, mesh);
    else this.buildSkeleton(mat, mesh, kind === 'archer' || kind === 'skirmisher' || kind === 'banditArcher', palette);
    if (kind === 'gravehand') this.buildGravehand(mat, mesh);
    if (kind === 'mason') this.dressMason(mat, mesh);
    if (kind === 'wardstone') this.buildWardstone(mat, mesh);
    if (kind === 'lootPile') this.buildLootPile(mat, mesh);
    if (kind === 'ironRing' || kind === 'silverRing' || kind === 'boneRing') this.buildRing(kind, mat, mesh);
    if (kind === 'priest' || kind === 'wraith' || kind === 'chanter' || kind === 'crownbearer' || kind === 'cantor' || kind === 'hedgeWitch' || kind === 'rootedCultist' || kind === 'groveSpeaker' || kind === 'stoneSinger') this.dressPriest(mat, mesh);
    if (kind === 'hedgeWitch') this.dressWitch(mat, mesh);
    if (kind === 'rootedCultist') this.dressRootCultist(mat, mesh);
    // A Stone-singer (towns 6, the Briar Heart's phase 2) wears the Grove Speaker's figure.
    if (kind === 'groveSpeaker' || kind === 'stoneSinger') this.dressSpeaker(mat, mesh);
    if (kind === 'hornblower') {
      this.dressBandit(mat, mesh);
      this.dressHorn(mat, mesh);
    }
    if (kind === 'cutter' || kind === 'slinger' || kind === 'nestSlinger' || kind === 'potlid' || kind === 'potlidCrew' || kind === 'shaman' || kind === 'packLeader' || kind === 'chieftain') this.dressGoblin(mat, mesh, kind === 'slinger' || kind === 'nestSlinger', kind === 'shaman');
    if (kind === 'ghoul') this.dressGhoul(mat, mesh);
    if (kind === 'thornling' || kind === 'knotling' || kind === 'briarSpitter' || kind === 'barkshield' || kind === 'thornWarden' || kind === 'barkElder') this.dressThornling(mat, mesh, kind === 'briarSpitter', kind === 'barkshield' || kind === 'thornWarden' || kind === 'barkElder');
    // A Bark Elder (towns 6): a Barkshield grown old, its bark grey with age and lichen.
    if (kind === 'barkElder') this.ageBark();
    if (kind === 'thornWarden') this.dressThornWarden(mat, mesh);
    if (kind === 'cultist') this.dressCultist(mat, mesh);
    if (kind === 'bandit' || kind === 'banditArcher' || kind === 'banditGuard' || kind === 'banditCaptain') this.dressBandit(mat, mesh, kind === 'banditGuard' || kind === 'banditCaptain', kind === 'banditCaptain');
    if (kind === 'packLeader') {
      // The Pack Leader: a cap with two curling horns and a red war-paint band, so it is the one to find in a pack.
      const horn = mat(0xd8ccb0, { roughness: 0.7 });
      this.head.add(mesh(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x4a3424, { roughness: 1 }), 0, 0.04, 0));
      for (const side of [-1, 1]) {
        const h = mesh(new THREE.ConeGeometry(0.035, 0.2, 6), horn, side * 0.14, 0.12, 0);
        h.rotation.z = -side * 0.7;
        this.head.add(h);
      }
      this.head.add(mesh(new THREE.TorusGeometry(0.13, 0.02, 6, 16).rotateX(Math.PI / 2), mat(0xa0281e, { roughness: 1 }), 0, -0.01, 0));
    }
    if (kind === 'chieftain' && this.shield) {
      // The Chieftain: a big dented pot-lid, a crown of teeth on a fur cap and a bone in its topknot,
      // so the one behind the lid is plainly the chief.
      this.shield.visible = true;
      this.shield.scale.set(1.55, 1.55, 1);
      this.shield.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = mat(0x7a7468, { metalness: 0.6, roughness: 0.45 });
      });
      this.head.add(mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.08, 12), mat(0x5a3e2a, { roughness: 1 }), 0, 0.07, 0));
      const tooth = mat(0xe8dcc0, { roughness: 0.6 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        this.head.add(mesh(new THREE.ConeGeometry(0.022, 0.09, 4), tooth, Math.cos(a) * 0.15, 0.14, Math.sin(a) * 0.15));
      }
    }
    if ((kind === 'potlid' || kind === 'potlidCrew') && this.shield) {
      // Its pot-lid: the round shield back on its arm, a little wider, dull tin with a knob for a boss.
      this.shield.visible = true;
      this.shield.scale.set(1.25, 1.25, 1);
      this.shield.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = mat(0x8a8a80, { metalness: 0.55, roughness: 0.5 });
      });
    }
    if (kind === 'skirmisher') {
      // The blade's (B5's colour for melee): a red rag knotted round the brow, light and quick.
      this.head.add(mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 16).rotateX(Math.PI / 2), mat(0xb02a22, { roughness: 1 }), 0, 0.05, 0));
    }
    if (kind === 'cantor') {
      // Warded (B5), so the archer's: a pale ward-ring stands behind its hood, the Silver Ring's colour.
      this.head.add(mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 20), new THREE.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false }), 0, 0.08, -0.14));
    }
    if (kind === 'crownbearer') {
      // A thin gold circlet over the hood: it carries the King's crown back, and reads as his.
      this.head.add(mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 16).rotateX(Math.PI / 2), mat(0xd8b25a, { metalness: 0.8, roughness: 0.3, emissive: 0x3a2a08 }), 0, 0.12, 0));
    }
    if (kind === 'wraith' || kind === 'chanter' || kind === 'crownbearer') {
      // It floats (E1d): no legs under the robe; update() holds the robe off the floor.
      for (const l of Object.values(this.legs)) for (const o of [l.thigh, l.shin, l.knee, l.foot]) o.visible = false;
    }
    if (kind === 'knight') {
      // A crown of pale fire marks the elite out (E1f): five flames round the brow.
      const fire = glowMaterial(0xcfe8ff, 0.9);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        this.head.add(mesh(new THREE.ConeGeometry(0.025, 0.12, 5), fire, Math.cos(a) * 0.11, 0.17, Math.sin(a) * 0.11));
      }
    }
    if ((kind === 'shieldbearer' || kind === 'knight' || kind === 'mortarGuard') && this.shield) {
      // A tall shield that covers it from shin to skull, and a rusted helm: read as "not from the front".
      this.shield.scale.set(1.5, 2.4, 1);
      this.head.add(mesh(new THREE.SphereGeometry(0.14, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6a5a4e, { metalness: 0.6, roughness: 0.6 }), 0, 0.03, 0));
    }

    // A mini-boss's crown (G4): a gold band with five points, above whatever the kind wears.
    const gold = mat(0xd9a93a, { metalness: 0.85, roughness: 0.3, emissive: 0x3a2400 });
    this.crown.add(mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.06, 14, 1, true), gold));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.crown.add(mesh(new THREE.ConeGeometry(0.03, 0.1, 4), gold, Math.cos(a) * 0.14, 0.07, Math.sin(a) * 0.14));
    }
    this.crown.position.y = kind === 'brute' || kind === 'ogre' || kind === 'mossbackTreant' || kind === 'briarHeart' ? 0.12 : 0.22;
    this.crown.visible = false;
    this.head.add(this.crown);
    if (kind === 'king') {
      // His own crown, thrown (G4b): the same band, drawn larger so it reads at speed.
      this.flying = this.crown.clone();
      this.flying.scale.setScalar(SCALE.king * 1.8);
      this.flying.visible = false;
      this.root.add(this.flying);
    }

    for (const a of Object.values(this.arms)) this.chest.add(a.upper, a.fore, a.elbow, a.hand);
    for (const l of Object.values(this.legs)) this.rig.add(l.thigh, l.shin, l.knee, l.foot);
    this.chest.add(this.weapon);

    // Telegraph glint on the weapon.
    this.glint = mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMaterial(kind === 'warden' ? 0xff9a3a : 0xff5a3a, 0), 0.08, 0.55, 0);
    this.weapon.add(this.glint);

    // Dizzy stars while staggered.
    for (let i = 0; i < 3; i++) {
      const star = mesh(new THREE.OctahedronGeometry(0.035), glowMaterial(0xffe27a, 0.9));
      star.position.set(Math.cos((i / 3) * Math.PI * 2) * 0.17, 0.22, Math.sin((i / 3) * Math.PI * 2) * 0.17);
      this.stars.add(star);
    }
    this.stars.visible = false;
    this.head.add(this.stars);
    if (kind === 'warPig' || kind === 'grubnose') this.dressPig(mat, mesh);
    if (kind === 'tuskedBoar') this.dressBoar(mat, mesh);
    if (kind === 'grubnose') {
      this.mount = this.body.children.filter((o) => o !== this.rig);
      this.buildDownPig(mesh);
      this.buildRider(mat, mesh);
    }
    if (kind === 'hound' || kind === 'warPig' || kind === 'grubnose' || kind === 'wolf' || kind === 'tuskedBoar') {
      // Its skull is low and in front, not on the rig's neck.
      this.body.add(this.stars);
      this.stars.position.set(0, 1.0, 0.55);
    }
    if (kind === 'rats') {
      // Over the middle of the swarm, just above its backs.
      this.body.add(this.stars);
      this.stars.position.set(0, 0.45, 0.1);
    }

    // Goblins, pigs, hounds and wraiths stand out from the stone; skeletons stay bone (Michael, 4 Dec).
    brighten(kind, this.materials);

    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    this.glint.castShadow = false;

    // Frost ring: a translucent ice block around the body.
    this.ice = frostShell();
    this.ice.visible = false;
    this.body.add(this.ice);

    // Combo mark: a ring at the feet while a cross-style setup is open on it.
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 32).rotateX(-Math.PI / 2), glowMaterial(0xffffff, 0.8));
    this.mark.position.y = 0.05;
    this.mark.visible = false;
    this.root.add(this.mark);

    // Health bar (the Warden's lives in the boss bar instead).
    this.hpBack = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x120c0c, depthTest: false, transparent: true, opacity: 0.8 }));
    this.hpFill = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xd4483a, depthTest: false }));
    this.hpBack.scale.set(HEALTH_BAR_WIDTH + 0.04, 0.07, 1);
    this.hpFill.center.set(0, 0.5);
    this.hpBack.renderOrder = this.hpFill.renderOrder = 10;
    this.root.add(this.hpBack, this.hpFill);

    // The style that hurts it (menus 8): read as it is built, as the other look switches are.
    const weak = weaknessIconFor(kind);
    if (weak) {
      this.weakness = new THREE.Sprite(new THREE.SpriteMaterial({ map: weaknessIconTexture(weak), depthTest: false, transparent: true }));
      this.weakness.scale.set(WEAKNESS_ICON_SIZE, WEAKNESS_ICON_SIZE, 1);
      this.weakness.position.y = enemyStats(kind).height + 0.3 + WEAKNESS_ICON_LIFT;
      this.weakness.renderOrder = 10;
      this.root.add(this.weakness);
    }

    // One draw a bone and material, not one a part (render/merge.ts): the crowd's cost was draw calls.
    if (tuning.look.mergeFigures) {
      mergeRigidParts(this.root, handles(this));
      // The limbs are posed every frame, so they are drawn as bones of one skinned mesh instead.
      skinParts([...Object.values(this.arms), ...Object.values(this.legs)].flatMap((l) => Object.values(l) as THREE.Mesh[]));
    }
    shadowFromLargeParts(this.root, tuning.look.shadowMinPartM);
    // The 3 Dec desktop rerun: the moon's shadow pass was a third of a crowded frame, most of it the
    // enemies. A blob is one draw a figure and none in the shadow pass; heroes keep their real shadows.
    if (tuning.look.enemyBlobShadows) {
      this.root.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = false;
      });
      this.blob = new THREE.Mesh(blobGeometry(), blobMaterial());
      this.blobSize = enemyStats(kind).radius * tuning.look.blobScale;
      this.blob.scale.setScalar(this.blobSize);
      this.blob.position.y = BLOB_LIFT;
      this.root.add(this.blob);
    }
  }

  // --- Builders ---

  private limbs(mat: (c: number) => THREE.MeshStandardMaterial, mesh: Mesh, skin: number, dark: number, foot: number, thick = 1): void {
    const s = mat(skin);
    const d = mat(dark);
    const f = mat(foot);
    const arm = (): Arm => ({
      upper: mesh(segmentGeo(0.045 * thick, 0.055 * thick, DIMS.upperArm), s),
      fore: mesh(segmentGeo(0.05 * thick, 0.045 * thick, DIMS.forearm), s),
      elbow: mesh(new THREE.SphereGeometry(0.048 * thick, 8, 6), s),
      hand: mesh(new THREE.SphereGeometry(0.05 * thick, 8, 6), d),
    });
    const leg = (): Leg => ({
      thigh: mesh(segmentGeo(0.055 * thick, 0.07 * thick, DIMS.thigh), s),
      shin: mesh(segmentGeo(0.045 * thick, 0.055 * thick, DIMS.shin), s),
      knee: mesh(new THREE.SphereGeometry(0.055 * thick, 8, 6), d),
      foot: mesh(new THREE.BoxGeometry(0.11 * thick, 0.07, 0.2 * thick).translate(0, -0.03, 0.05), f),
    });
    this.arms = { R: arm(), L: arm() };
    this.legs = { R: leg(), L: leg() };
  }

  /**
   * Grunt or archer: a skeleton warrior (M6 concept art). Grunts carry a
   * rusted sword and a round wooden shield; archers a ragged hood, quiver and
   * short bow. Red eyes burn in the sockets.
   */
  private buildSkeleton(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh, archer: boolean, palette: Palette): void {
    const bone = mat(0xd6c9a8, { roughness: 0.75 });
    const boneDark = mat(0x8f8266, { roughness: 0.8 });
    const socket = new THREE.MeshBasicMaterial({ color: 0x0a0608 });
    const rag = mat(archer ? 0x3a2448 : 0x5a2620, { roughness: 1, side: THREE.DoubleSide });
    const leather = mat(0x4a3020);

    // Hips: a pelvis bone, a belt and a torn cloth.
    const hip = mesh(new THREE.TorusGeometry(0.1, 0.035, 6, 12).rotateX(Math.PI / 2), bone, 0, -0.02, 0);
    hip.scale.set(1.2, 1, 0.8);
    const loin = mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.26, 8, 1, true), rag, 0, -0.12, 0);
    this.pelvis.add(hip, loin, mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10), leather, 0, 0.02, 0));

    // Spine, ribs, collarbones.
    this.chest.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 6), boneDark, 0, 0.18, -0.06));
    for (let i = 0; i < 4; i++) {
      const r = 0.15 - i * 0.012;
      const rib = mesh(new THREE.TorusGeometry(r, 0.016, 5, 14, Math.PI * 1.5).rotateX(Math.PI / 2), bone, 0, 0.3 - i * 0.075, -0.02);
      rib.rotation.y = Math.PI * 0.25;
      rib.scale.z = 0.8;
      this.chest.add(rib);
    }
    this.chest.add(mesh(new THREE.BoxGeometry(0.035, 0.2, 0.02), bone, 0, 0.24, 0.1));
    const collar = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 6), bone, 0, 0.34, 0.02);
    collar.rotation.z = Math.PI / 2;
    this.chest.add(collar);
    if (!archer) {
      // One rusted pauldron.
      const pauldron = mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6a5a4e, { metalness: 0.6, roughness: 0.6 }), 0.2, 0.32, 0);
      pauldron.rotation.z = -0.4;
      this.chest.add(pauldron);
    }

    // Skull with dark sockets and burning eyes, a jaw and teeth.
    const cranium = mesh(new THREE.SphereGeometry(0.12, 14, 10), bone, 0, 0.02, 0);
    cranium.scale.set(0.95, 1, 1.1);
    const face = mesh(new THREE.BoxGeometry(0.15, 0.1, 0.1), bone, 0, -0.04, 0.06);
    const jaw = mesh(new THREE.BoxGeometry(0.12, 0.04, 0.1), boneDark, 0, -0.1, 0.05);
    const teeth = mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), bone, 0, -0.075, 0.105);
    const nose = mesh(new THREE.ConeGeometry(0.015, 0.035, 3), socket, 0, -0.03, 0.112);
    nose.rotation.x = Math.PI;
    this.head.add(cranium, face, jaw, teeth, nose);
    for (const side of [-1, 1]) {
      this.head.add(mesh(new THREE.SphereGeometry(0.032, 8, 6), socket, side * 0.045, 0.0, 0.095));
      this.head.add(mesh(new THREE.SphereGeometry(0.015, 6, 4), this.eyes, side * 0.045, 0.0, 0.112));
    }

    // Thin bones with knobbly joints.
    const arm = (): Arm => ({
      upper: mesh(segmentGeo(0.022, 0.026, DIMS.upperArm), bone),
      fore: mesh(segmentGeo(0.02, 0.024, DIMS.forearm), bone),
      elbow: mesh(new THREE.SphereGeometry(0.035, 8, 6), boneDark),
      hand: mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), bone),
    });
    const leg = (): Leg => ({
      thigh: mesh(segmentGeo(0.026, 0.03, DIMS.thigh), bone),
      shin: mesh(segmentGeo(0.022, 0.026, DIMS.shin), bone),
      knee: mesh(new THREE.SphereGeometry(0.04, 8, 6), boneDark),
      foot: mesh(new THREE.BoxGeometry(0.07, 0.04, 0.17).translate(0, -0.03, 0.05), bone),
    });
    this.arms = { R: arm(), L: arm() };
    this.legs = { R: leg(), L: leg() };

    if (archer) {
      const hood = mesh(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), rag, 0, 0.02, -0.02);
      hood.scale.set(1, 1.05, 1.1);
      this.head.add(hood);
      const quiver = buildQuiver(palette);
      quiver.scale.setScalar(0.8);
      quiver.position.set(-0.04, 0.02, -0.15);
      quiver.rotation.set(-0.2, 0, 0.45);
      this.chest.add(quiver);
      this.bow = new Bow(palette);
      this.bow.group.scale.setScalar(0.75);
      this.chest.add(this.bow.group);
    } else {
      // Rusted sword.
      const rust = mat(0x8a7a6a, { metalness: 0.6, roughness: 0.55 });
      const grip = mat(0x3a2418);
      this.weapon.add(
        mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), grip, 0, 0.02, 0),
        mesh(new THREE.BoxGeometry(0.16, 0.025, 0.035), rust, 0, 0.1, 0),
        mesh(new THREE.BoxGeometry(0.05, 0.5, 0.012), rust, 0, 0.36, 0),
      );
      // Round wooden shield with an iron rim and boss, on the off arm.
      const wood = mat(0x5a3820, { roughness: 0.9 });
      const iron = mat(0x3a3430, { metalness: 0.6, roughness: 0.5 });
      const shield = new THREE.Group();
      const board = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14), wood);
      board.rotation.x = Math.PI / 2;
      const rim = mesh(new THREE.TorusGeometry(0.2, 0.015, 5, 16), iron);
      const boss = mesh(new THREE.SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), iron, 0, 0, 0.015);
      boss.rotation.x = Math.PI / 2;
      shield.add(board, rim, boss);
      this.shield = shield;
      this.chest.add(shield);
    }
  }

  /**
   * A Goblin Cutter (E1i): a Skeleton Warrior's frame in green skin, with long ears, a hooked nose and
   * a notched cleaver for its sword, no shield. Its bone and rag are recoloured where the skeleton made them.
   */
  private dressGoblin(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh, sling = false, staff = false): void {
    const skin: Record<number, number> = { 0xd6c9a8: 0x6f8a3a, 0x8f8266: 0x4e6428, 0x5a2620: 0x5a4a2a };
    for (const m of this.materials) {
      const to = skin[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    if (this.shield) this.shield.visible = false;
    const green = mat(0x6f8a3a, { roughness: 0.85 });
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.04, 0.2, 5), green, side * 0.13, 0.03, -0.01);
      ear.rotation.z = -side * 1.2;
      this.head.add(ear);
    }
    const nose = mesh(new THREE.ConeGeometry(0.025, 0.09, 5), green, 0, -0.03, 0.14);
    nose.rotation.x = Math.PI / 2 + 0.3;
    this.head.add(nose);
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    if (staff) {
      // A Goblin Shaman: a crooked stick topped with a small skull in a violet glow (magic's hue, B4),
      // and a crest of three feathers so it reads apart from the Cutters in a crowd.
      this.weapon.add(
        mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.75, 5), mat(0x4a3220, { roughness: 1 }), 0, 0.2, 0),
        mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(0xd6c9a8, { roughness: 0.8, emissive: 0x3a1858 }), 0, 0.6, 0),
      );
      const feather = mat(0x8a3a9a, { roughness: 1 });
      for (const a of [-0.35, 0, 0.35]) {
        const f = mesh(new THREE.ConeGeometry(0.025, 0.2, 4), feather, Math.sin(a) * 0.08, 0.16, -0.04);
        f.rotation.z = -a;
        this.head.add(f);
      }
      return;
    }
    if (sling) {
      // A Goblin Slinger: a cord hanging from the fist with a stone in its pouch.
      const cord = mat(0x6a5032, { roughness: 1 });
      this.weapon.add(
        mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4), cord, 0, -0.2, 0),
        mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x7a756c, { roughness: 0.9 }), 0, -0.42, 0),
      );
      return;
    }
    const iron = mat(0x5a5650, { metalness: 0.5, roughness: 0.6 });
    this.weapon.add(
      mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6), mat(0x3a2418), 0, 0.02, 0),
      mesh(new THREE.BoxGeometry(0.12, 0.34, 0.014), iron, 0.03, 0.27, 0),
    );
    const sack = mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(0x9a8458, { roughness: 1 }), 0, 0.26, -0.08);
    sack.scale.set(1, 0.85, 1.1);
    sack.visible = false;
    this.head.add(sack);
    this.sack = sack;
  }

  /**
   * A Crypt Ghoul (Michael, 4 Dec, B on "More varied enemies"): the skeleton's frame fleshed out in
   * grave-green skin, no sword or shield but three long claws on each hand, a torn grey rag and two
   * yellow eyes, so beside a Skeleton Warrior it reads as something else at a glance.
   */
  private dressGhoul(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const skin: Record<number, number> = { 0xd6c9a8: 0x8a9a6c, 0x8f8266: 0x55623e, 0x5a2620: 0x3e2a26 };
    for (const m of this.materials) {
      const to = skin[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    if (this.shield) this.shield.visible = false;
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    const claw = mat(0x2e2a22, { roughness: 0.5 });
    for (const a of [-0.3, 0, 0.3]) {
      const c = mesh(new THREE.ConeGeometry(0.014, 0.22, 4), claw, Math.sin(a) * 0.05, 0.12, 0);
      c.rotation.z = -a * 0.5;
      this.weapon.add(c);
    }
    for (const a of [-0.3, 0, 0.3]) {
      const c = mesh(new THREE.ConeGeometry(0.014, 0.18, 4), claw, Math.sin(a) * 0.05, -0.1, 0.02);
      c.rotation.x = Math.PI;
      this.arms.L.hand.add(c);
    }
    // The rag round its hips, and the eyes a dull yellow where a skeleton's sockets are dark.
    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.28, 8, 1, true), mat(0x4e4a44, { roughness: 1, side: THREE.DoubleSide }), 0, -0.1, 0));
    const eye = glowMaterial(0xe8d050, 0.9);
    for (const side of [-1, 1]) this.head.add(mesh(new THREE.SphereGeometry(0.022, 6, 4), eye, side * 0.05, 0.02, 0.12));
  }

  /**
   * A Crypt Cultist (Michael, 4 Dec, B on "More varied enemies"): a living acolyte, not bones. Pale skin
   * on the skeleton's frame, a blood-red robe and a deep hood, a black sash, and in its hand no bow but a
   * violet glow (magic's hue, B4), the hex it hurls.
   */
  private dressCultist(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const skin: Record<number, number> = { 0xd6c9a8: 0xc9a88a, 0x8f8266: 0x8a6a56, 0x5a2620: 0x3a1a18 };
    for (const m of this.materials) {
      const to = skin[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    if (this.shield) this.shield.visible = false;
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    const robe = mat(0x8a1a1e, { roughness: 1, side: THREE.DoubleSide });
    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.75, 10, 1, true), robe, 0, -0.38, 0));
    this.chest.add(mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.45, 10, 1, true), robe, 0, 0.18, 0));
    this.pelvis.add(mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16).rotateX(Math.PI / 2), mat(0x1a1416, { roughness: 1 }), 0, 0.02, 0));
    const hood = mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), robe, 0, 0.02, -0.03);
    hood.scale.set(1, 1.15, 1.2);
    this.head.add(hood);
    this.weapon.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xb070ff, toneMapped: false }), 0, 0.1, 0));
  }

  /**
   * A Thornling (towns 6, the Druid Ruins' fodder): the Skeleton Warrior's frame grown over as a knot
   * of vines, bone turned bark-brown and moss-green, coils of vine round its chest and hips, a crown of
   * leaves and thorns for a skull, amber eyes, and a thorned briar for its sword; no shield. Green and
   * bark against the Ruins' grey stone, as Michael asked of every new roster (4 Dec). A Briar Spitter
   * is the same growth with a flower's open mouth for a face and a spiked seed pod in its fist. A
   * Barkshield is a sapling of it behind a tall slab of bark, shin to brow as the Shieldbearer's tower
   * shield, ridged, with moss along its top and a shelf fungus on its face: read as "not from the front".
   */
  /** A Bark Elder's age (towns 6): the Barkshield's greens and browns gone grey-green with lichen. */
  private ageBark(): void {
    const to: Record<number, number> = { 0x5e7a2e: 0x6a7a5a, 0x5a4028: 0x5a5448, 0x3e2c1a: 0x3a3630, 0x6e9a32: 0x8a9a6a };
    for (const m of this.materials) {
      const c = to[m.color.getHex()];
      if (c !== undefined) m.color.setHex(c);
    }
    this.shield?.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m instanceof THREE.MeshStandardMaterial) {
        const c = to[m.color.getHex()];
        if (c !== undefined) m.color.setHex(c);
      }
    });
  }

  private dressThornling(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh, spitter = false, barkshield = false): void {
    const bark: Record<number, number> = { 0xd6c9a8: 0x5e7a2e, 0x8f8266: 0x4a3a22, 0x5a2620: 0xe0a030 };
    for (const m of this.materials) {
      const to = bark[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    if (this.shield && !barkshield) this.shield.visible = false;
    if (this.shield && barkshield) {
      this.shield.visible = true;
      this.shield.scale.set(1.6, 2.5, 1.4);
      const slab = mat(0x5a4028, { roughness: 1 });
      this.shield.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = slab;
      });
      // Ridges of bark down its face, moss along its top and a shelf fungus: a living slab, not planks.
      const ridge = mat(0x3e2c1a, { roughness: 1 });
      for (const x of [-0.12, -0.04, 0.05, 0.13]) this.shield.add(mesh(new THREE.BoxGeometry(0.025, 0.34, 0.02), ridge, x, 0, 0.022));
      this.shield.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), mat(0x6e9a32, { roughness: 1 }), 0, 0.18, 0.005));
      const fungus = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10, 1, false, 0, Math.PI), mat(0xc8a040, { roughness: 0.8 }), 0.06, -0.06, 0.03);
      fungus.rotation.y = -Math.PI / 2;
      this.shield.add(fungus);
    }
    const vine = mat(0x3e5a1e, { roughness: 0.95 });
    const leaf = mat(0x6e9a32, { roughness: 0.9, side: THREE.DoubleSide });
    const thorn = mat(0x2a1e12, { roughness: 0.8 });
    for (const [y, r, tilt] of [[0.02, 0.16, 0.3], [0.2, 0.15, -0.35], [0.34, 0.13, 0.2]] as const) {
      const coil = mesh(new THREE.TorusGeometry(r, 0.028, 5, 14), vine, 0, y, 0);
      coil.rotation.set(Math.PI / 2 + tilt, tilt, 0);
      this.chest.add(coil);
    }
    const hip = mesh(new THREE.TorusGeometry(0.18, 0.03, 5, 14), vine, 0, -0.02, 0);
    hip.rotation.set(Math.PI / 2 - 0.25, 0, 0.2);
    this.pelvis.add(hip);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const l = mesh(new THREE.ConeGeometry(0.05, 0.16, 4), k % 2 ? leaf : thorn, Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1);
      l.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      this.head.add(l);
    }
    for (const [x, y] of [[0.15, 0.3], [-0.15, 0.1], [0.12, -0.05]] as const) {
      const t = mesh(new THREE.ConeGeometry(0.018, 0.08, 4), thorn, x, y, 0.08);
      t.rotation.z = -Math.sign(x) * 1.3;
      this.chest.add(t);
    }
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    if (spitter) {
      // A flower's mouth, open forward: five petals round a dark throat, and a pod ready in the fist.
      const petal = mat(0xc8504a, { roughness: 0.8, side: THREE.DoubleSide });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const pt = mesh(new THREE.ConeGeometry(0.05, 0.14, 4), petal, Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.14);
        pt.rotation.set(Math.PI / 2 - Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
        this.head.add(pt);
      }
      this.head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0x1a1208, { roughness: 1 }), 0, 0, 0.13));
      this.weapon.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), mat(0x7aa83a, { roughness: 0.7 }), 0, 0.05, 0));
      for (let k = 0; k < 4; k++) {
        const t = mesh(new THREE.ConeGeometry(0.014, 0.06, 4), thorn, Math.cos(k * 1.57) * 0.07, 0.05, Math.sin(k * 1.57) * 0.07);
        t.rotation.set(Math.sin(k * 1.57) * 1.57, 0, -Math.cos(k * 1.57) * 1.57);
        this.weapon.add(t);
      }
      return;
    }
    this.weapon.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.62, 6), vine, 0, 0.24, 0));
    for (let k = 0; k < 5; k++) {
      const t = mesh(new THREE.ConeGeometry(0.016, 0.07, 4), thorn, (k % 2 ? 1 : -1) * 0.03, 0.1 + k * 0.1, 0);
      t.rotation.z = (k % 2 ? -1 : 1) * 1.2;
      this.weapon.add(t);
    }
  }

  /**
   * A road bandit (towns 3, the road's band): the Skeleton Warrior's frame as a living cutthroat, skin
   * for bone, a brown leather jerkin and belt, a green hood and a scarf over the mouth, the warrior's
   * sword kept and its shield gone, so beside the road's wolves it reads as a man at a glance. A bandit
   * archer is the Skeleton Archer's frame dressed the same, its bow kept, and a shieldman keeps the
   * shield as a round one of planks.
   */
  private dressBandit(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh, shield = false, captain = false): void {
    const skin: Record<number, number> = { 0xd6c9a8: 0xc9a07e, 0x8f8266: 0x6a4e3a, 0x5a2620: 0x2a1a14 };
    for (const m of this.materials) {
      const to = skin[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    if (this.shield && !shield) this.shield.visible = false;
    if (this.shield && shield) {
      // A bandit shieldman's: a round shield of planks, wider than the warrior's buckler, iron-rimmed.
      this.shield.visible = true;
      this.shield.scale.set(1.45, 1.45, 1);
      this.shield.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = mat(0x6a4a2e, { roughness: 0.9 });
      });
    }
    const leather = mat(0x5a3e28, { roughness: 1, side: THREE.DoubleSide });
    const cloth = mat(0x3e5a32, { roughness: 1, side: THREE.DoubleSide });
    this.chest.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.46, 10, 1, true), leather, 0, 0.16, 0));
    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.26, 10, 1, true), leather, 0, -0.08, 0));
    this.pelvis.add(mesh(new THREE.TorusGeometry(0.175, 0.022, 6, 16).rotateX(Math.PI / 2), mat(0x1e1610, { roughness: 1 }), 0, 0.03, 0));
    if (captain) {
      // A bandit captain's (the road's elite): no hood but a wide black hat with a red plume, a red
      // sash over the jerkin and a long coat's skirts, so the one giving orders is found in the band.
      const black = mat(0x1e1a18, { roughness: 0.9, side: THREE.DoubleSide });
      const red = mat(0x9a2a22, { roughness: 0.9, side: THREE.DoubleSide });
      this.head.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 18), black, 0, 0.1, 0));
      this.head.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.13, 14), black, 0, 0.17, 0));
      const plume = mesh(new THREE.ConeGeometry(0.035, 0.26, 6), red, 0.1, 0.24, -0.08);
      plume.rotation.set(-0.7, 0, -0.4);
      this.head.add(plume);
      const sash = mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 16), red, 0, 0.16, 0);
      sash.rotation.set(Math.PI / 2, 0.6, 0);
      this.chest.add(sash);
      this.pelvis.add(mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.5, 10, 1, true), black, 0, -0.3, 0));
      const scarf = mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 10, 1, true), red, 0, -0.06, 0.01);
      this.head.add(scarf);
      return;
    }
    const hood = mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), cloth, 0, 0.03, -0.03);
    hood.scale.set(1, 1.1, 1.15);
    this.head.add(hood);
    // The scarf over the mouth, under the eyes.
    const scarf = mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 10, 1, true), cloth, 0, -0.06, 0.01);
    this.head.add(scarf);
  }

  /**
   * A hedge witch (towns 3, the road's caster): the Priest's robe and staff on a living woman, skin for
   * bone, the robe a mossy green and brown, a tall crooked hat and a sprig of thorn on the staff, the
   * violet light kept since her tell is violet. She walks, so her legs show under the hem.
   */
  private dressWitch(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const to: Record<number, number> = { 0xd6c9a8: 0xc9a07e, 0x8f8266: 0x6a4e3a, 0x5a2620: 0x2a1a14, 0x2a1e30: 0x3e4a2a, 0x3a2a1e: 0x4a3622 };
    for (const m of this.materials) {
      const c = to[m.color.getHex()];
      if (c !== undefined) m.color.setHex(c);
    }
    const felt = mat(0x2e2a22, { roughness: 1, side: THREE.DoubleSide });
    this.head.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 16), felt, 0, 0.09, 0));
    const crown = mesh(new THREE.ConeGeometry(0.13, 0.36, 10), felt, 0, 0.27, -0.02);
    crown.rotation.x = -0.25;
    this.head.add(crown);
    const thorn = mat(0x2f4a1e, { roughness: 1 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const sprig = mesh(new THREE.ConeGeometry(0.012, 0.1, 4), thorn, Math.cos(a) * 0.05, 1.12, Math.sin(a) * 0.05);
      sprig.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      this.weapon.add(sprig);
    }
  }

  /**
   * A Rooted Cultist (towns 6, the Druid Ruins' caster): the Priest's robe and staff on a living
   * cultist, the robe bark brown over moss, a crown of bare antler-twigs, roots trailing from the hem
   * to the floor, and its staff a gnarled root; the violet light kept, since its tell is violet.
   */
  private dressRootCultist(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const to: Record<number, number> = { 0xd6c9a8: 0xb89a78, 0x8f8266: 0x6a4e3a, 0x5a2620: 0x2a1a14, 0x2a1e30: 0x4a3a22, 0x3a2a1e: 0x2e3a1a };
    for (const m of this.materials) {
      const c = to[m.color.getHex()];
      if (c !== undefined) m.color.setHex(c);
    }
    const twig = mat(0x5a4632, { roughness: 1 });
    for (const side of [-1, 1]) {
      const a = mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.24, 5), twig, side * 0.09, 0.2, -0.02);
      a.rotation.z = -side * 0.5;
      this.head.add(a);
      const b = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.12, 5), twig, side * 0.17, 0.27, 0.02);
      b.rotation.z = side * 0.4;
      this.head.add(b);
    }
    const root = mat(0x3e2e1e, { roughness: 1 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.36, 5), root, Math.cos(a) * 0.26, -0.82, Math.sin(a) * 0.26);
      r.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      this.pelvis.add(r);
    }
    const moss = mat(0x6e9a32, { roughness: 1, side: THREE.DoubleSide });
    this.chest.add(mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 14).rotateX(Math.PI / 2), moss, 0, 0.38, 0));
    // The staff's knot of root at the head, round the violet light.
    this.weapon.add(mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), root, 0, 1.04, 0));
  }

  /**
   * A Grove Speaker (towns 6, the Druid Ruins' leader): the Priest's robe and hood dyed moss and
   * undyed linen, a crown of antler-like branches, a long beard of grey moss, and its staff a living
   * branch in leaf round a green light, so the mender is found by its crown before it mends.
   */
  private dressSpeaker(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const to: Record<number, number> = { 0xd6c9a8: 0xc2a882, 0x8f8266: 0x7a5e44, 0x5a2620: 0x2a1a14, 0x2a1e30: 0x3e5a24, 0x3a2a1e: 0x5a4632 };
    for (const m of this.materials) {
      const c = to[m.color.getHex()];
      if (c !== undefined) m.color.setHex(c);
    }
    // The Priest's violet light at the staff's head goes green.
    this.weapon.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m instanceof THREE.MeshBasicMaterial && m.color.getHex() === 0xb070ff) m.color.setHex(0x9cff6a);
    });
    const branch = mat(0x6a523a, { roughness: 1 });
    for (const side of [-1, 1]) {
      const a = mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.3, 5), branch, side * 0.08, 0.22, -0.02);
      a.rotation.z = -side * 0.35;
      this.head.add(a);
      for (const [h, lean] of [[0.26, 0.9], [0.33, 0.2]] as const) {
        const tine = mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.12, 5), branch, side * (0.1 + h * 0.25), h, -0.02);
        tine.rotation.z = side * lean;
        this.head.add(tine);
      }
    }
    const moss = mat(0x8a9a78, { roughness: 1 });
    const beard = mesh(new THREE.ConeGeometry(0.07, 0.26, 7), moss, 0, -0.12, 0.09);
    beard.rotation.x = Math.PI;
    this.head.add(beard);
    const leaf = mat(0x5e9a2e, { roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const l = mesh(new THREE.ConeGeometry(0.03, 0.1, 4), leaf, Math.cos(a) * 0.06, 1.06, Math.sin(a) * 0.06);
      l.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      this.weapon.add(l);
    }
    this.weapon.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9cff6a, toneMapped: false }), 0, 1.08, 0));
  }

  /**
   * A bandit hornblower (towns 3, the road's leader): the bandit's dress, its sword taken for a great
   * curled ox horn bound in brass, and a brass-buckled baldric, so the one to stop is found by the
   * horn before it is blown.
   */
  private dressHorn(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    const horn = mat(0xd8c49a, { roughness: 0.6 });
    const brass = mat(0xc89a3a, { metalness: 0.8, roughness: 0.35 });
    const curl = mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 16, Math.PI * 1.1), horn, 0, 0.3, 0);
    curl.rotation.y = Math.PI / 2;
    this.weapon.add(curl);
    this.weapon.add(mesh(new THREE.ConeGeometry(0.07, 0.14, 12, 1, true), horn, 0, 0.47, 0.06));
    this.weapon.add(mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14).rotateX(Math.PI / 2), brass, 0, 0.42, 0.04));
    const strap = mesh(new THREE.TorusGeometry(0.17, 0.018, 6, 16), mat(0x3a2a1e, { roughness: 1 }), 0, 0.16, 0);
    strap.rotation.set(Math.PI / 2, -0.6, 0);
    this.chest.add(strap);
  }

  /** The Bone Priest (E1e): a Skeleton Warrior's bones in a long robe and hood, a staff topped with a skull for its sword and shield. */
  private dressPriest(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    if (this.shield) this.shield.visible = false;
    for (const c of [...this.weapon.children]) if (c !== this.glint) this.weapon.remove(c);
    const robe = mat(0x2a1e30, { roughness: 1, side: THREE.DoubleSide });
    const bone = mat(0xd6c9a8, { roughness: 0.75 });
    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.16, 0.3, 0.75, 10, 1, true), robe, 0, -0.38, 0));
    this.chest.add(mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.45, 10, 1, true), robe, 0, 0.18, 0));
    const hood = mesh(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), robe, 0, 0.02, -0.02);
    hood.scale.set(1, 1.1, 1.15);
    this.head.add(hood);
    const wood = mat(0x3a2a1e);
    this.weapon.add(mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.3, 6), wood, 0, 0.35, 0), mesh(new THREE.SphereGeometry(0.06, 10, 8), bone, 0, 1.04, 0));
    // A violet light in the staff's skull, as its tell is violet.
    this.weapon.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb070ff, toneMapped: false }), 0, 1.04, 0.05));
  }

  /**
   * The Crypt Hound (E1c): a long, low skeleton of a dog, built on the body rather than the biped rig
   * (whose limbs are made and hidden, so the shared update has something to pose): spine and ribs,
   * four legs, a long skull with the burning eyes, a jaw and a tail.
   */
  /**
   * The Gravehand (H1; placeholder): a palm and five fingers of grey bone boxes, wrapped in grave-cloth,
   * iron rings on three fingers, fingers pointing where it faces. The skeleton's rig is built and hidden
   * so the shared update has its parts.
   */
  private buildGravehand(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.rig.visible = false;
    const bone = mat(0xbdb3a0, { roughness: 0.85 });
    const knuckle = mat(0x8a8070, { roughness: 0.9 });
    const cloth = mat(0x5a5448, { roughness: 1 });
    const iron = mat(0x4a4c52, { metalness: 0.7, roughness: 0.45 });
    const hand = new THREE.Group();
    hand.add(mesh(new THREE.BoxGeometry(1.5, 0.34, 1.3), bone, 0, 0, -0.1));
    // Grave-cloth round the wrist, trailing behind.
    hand.add(mesh(new THREE.BoxGeometry(1.0, 0.42, 0.7), cloth, 0, 0.02, -1.0));
    hand.add(mesh(new THREE.BoxGeometry(0.8, 0.12, 0.9), cloth, 0.1, -0.05, -1.6));
    const fingers: [number, number][] = [
      [-0.55, 0.85],
      [-0.18, 1.0],
      [0.18, 0.95],
      [0.55, 0.75],
    ];
    fingers.forEach(([x, len], i) => {
      const a = mesh(new THREE.BoxGeometry(0.26, 0.26, len * 0.55), bone, x, 0, 0.55 + len * 0.275);
      const b = mesh(new THREE.BoxGeometry(0.22, 0.22, len * 0.45), bone, x, -0.04, 0.55 + len * 0.55 + len * 0.225);
      hand.add(a, b, mesh(new THREE.BoxGeometry(0.3, 0.3, 0.14), knuckle, x, 0, 0.55));
      // Iron rings on the first three fingers: the Ringwardens of phase 2 (H2).
      if (i < 3) {
        const ring = mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), iron, x, 0, 0.55 + len * 0.3);
        hand.add(ring);
      }
    });
    // The thumb, out to the side and forward.
    const thumb = mesh(new THREE.BoxGeometry(0.28, 0.28, 0.7), bone, -0.85, -0.02, 0.15);
    thumb.rotation.y = -0.6;
    hand.add(thumb);
    this.hand = hand;
    this.body.add(hand);
  }

  /**
   * A ring off the Gravehand's fingers (H2; placeholder): Iron stands on its edge to roll, plated and
   * dull grey (armoured); Silver floats flat and glows violet (warded); Bone is small and spiked.
   */
  private buildRing(kind: 'ironRing' | 'silverRing' | 'boneRing', mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.rig.visible = false;
    const ring = new THREE.Group();
    const spin = new THREE.Group();
    ring.add(spin);
    if (kind === 'ironRing') {
      const iron = mat(0x55585e, { metalness: 0.75, roughness: 0.5 });
      spin.add(mesh(new THREE.TorusGeometry(0.5, 0.14, 8, 20), iron));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const plate = mesh(new THREE.BoxGeometry(0.22, 0.22, 0.34), iron, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
        plate.rotation.z = a;
        spin.add(plate);
      }
      ring.position.y = 0.66;
    } else if (kind === 'silverRing') {
      spin.add(mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 24), mat(0xd8dde6, { metalness: 0.9, roughness: 0.25, emissive: 0x2a1a44 })));
      spin.add(mesh(new THREE.TorusGeometry(0.6, 0.02, 6, 32), glowMaterial(0xa070ff, 0.5)));
      spin.rotation.x = Math.PI / 2;
      ring.position.y = 1.6;
    } else {
      const bone = mat(0xd6c9a8, { roughness: 0.8 });
      spin.add(mesh(new THREE.TorusGeometry(0.26, 0.07, 6, 14), bone));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = mesh(new THREE.ConeGeometry(0.05, 0.18, 5), bone, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0);
        spike.rotation.z = a - Math.PI / 2;
        spin.add(spike);
      }
      ring.position.y = 0.4;
    }
    this.ring = ring;
    this.body.add(ring);
  }

  /**
   * The Ossuary Mason (M1), a placeholder over the Brute's body: a block of stone on its club for a
   * maul head and a hod of skulls on its back.
   */
  private dressMason(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const stone = mat(0x77736a, { roughness: 0.95 });
    const bone = mat(0xd6c9a8, { roughness: 0.75 });
    const wood = mat(0x5a3a22);
    this.weapon.add(mesh(new THREE.BoxGeometry(0.34, 0.24, 0.24), stone, 0, 0.72, 0));
    const hod = new THREE.Group();
    hod.add(mesh(new THREE.BoxGeometry(0.34, 0.3, 0.2), wood, 0, 0, 0));
    for (let i = 0; i < 3; i++) hod.add(mesh(new THREE.SphereGeometry(0.075, 8, 6), bone, (i - 1) * 0.1, 0.18, 0));
    hod.position.set(0, 0.28, -0.22);
    hod.rotation.x = -0.25;
    this.chest.add(hod);
  }

  /** A Wardstone (M1): a pillar of grey stone bound with bone bands and a violet glow at its crown. */
  private buildWardstone(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.rig.visible = false;
    const stone = mat(0x6e6a62, { roughness: 0.95 });
    const bone = mat(0xd6c9a8, { roughness: 0.75 });
    const pillar = new THREE.Group();
    pillar.add(mesh(new THREE.CylinderGeometry(0.5, 0.62, 2.3, 8), stone, 0, 1.15, 0));
    for (const y of [0.5, 1.4]) pillar.add(mesh(new THREE.TorusGeometry(0.58, 0.06, 6, 16).rotateX(Math.PI / 2), bone, 0, y, 0));
    pillar.add(mesh(new THREE.OctahedronGeometry(0.22), glowMaterial(0xa070ff, 0.8), 0, 2.5, 0));
    this.body.add(pillar);
  }

  /** Grubnose's loot pile (G2b): a heap of sacks and coin with a pot-lid and a bone on top. */
  private buildLootPile(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.rig.visible = false;
    const sack = mat(0x8a7350, { roughness: 1 });
    const coin = mat(0xd8b040, { metalness: 0.7, roughness: 0.35 });
    const heap = new THREE.Group();
    for (const [x, z, r] of [[0, 0, 0.55], [0.5, 0.2, 0.38], [-0.45, 0.25, 0.4], [0.1, -0.5, 0.36]] as const) {
      const s = mesh(new THREE.SphereGeometry(r, 10, 8), sack, x, r * 0.7, z);
      s.scale.y = 0.8;
      heap.add(s);
    }
    heap.add(mesh(new THREE.ConeGeometry(0.5, 0.5, 10), coin, 0.05, 0.95, 0.05));
    heap.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), mat(0x8a8a80, { metalness: 0.55, roughness: 0.5 }), -0.2, 1.05, 0.1));
    this.body.add(heap);
  }

  private buildHound(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const bone = mat(0xd6c9a8, { roughness: 0.75 });
    const boneDark = mat(0x8f8266, { roughness: 0.8 });
    const socket = new THREE.MeshBasicMaterial({ color: 0x0a0608 });
    this.limbs(mat, mesh, 0xd6c9a8, 0x8f8266, 0x8f8266, 0.6);
    for (const part of [...Object.values(this.arms), ...Object.values(this.legs)]) for (const m of Object.values(part)) m.visible = false;
    const dog = new THREE.Group();
    // Spine from haunch to shoulder, a ribcage hung under it.
    const spine = mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.95, 6), boneDark, 0, 0.62, 0);
    spine.rotation.x = Math.PI / 2;
    dog.add(spine);
    for (let i = 0; i < 4; i++) {
      const rib = mesh(new THREE.TorusGeometry(0.15 - i * 0.015, 0.016, 5, 12, Math.PI * 1.4), bone, 0, 0.52, 0.22 - i * 0.1);
      rib.rotation.z = Math.PI * 0.8;
      dog.add(rib);
    }
    dog.add(mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 10).rotateX(Math.PI / 2), bone, 0, 0.6, -0.42));
    // Four legs, a knee bent each way.
    for (const [x, z] of [[-0.12, 0.32], [0.12, 0.32], [-0.12, -0.4], [0.12, -0.4]] as const) {
      const upper = mesh(segmentGeo(0.028, 0.034, 0.32), bone, x, 0.6, z);
      upper.rotation.x = z > 0 ? 0.2 : -0.25;
      const lower = mesh(segmentGeo(0.022, 0.028, 0.3), bone, x, 0.3, z + (z > 0 ? -0.06 : 0.08));
      lower.rotation.x = z > 0 ? -0.15 : 0.3;
      dog.add(upper, lower, mesh(new THREE.BoxGeometry(0.06, 0.03, 0.1), bone, x, 0.02, z + 0.02));
    }
    // A long skull with dark sockets, the burning eyes and a hanging jaw.
    const skull = mesh(new THREE.BoxGeometry(0.16, 0.13, 0.3), bone, 0, 0.78, 0.58);
    const snout = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.16), bone, 0, 0.75, 0.78);
    const jaw = mesh(new THREE.BoxGeometry(0.09, 0.03, 0.24), boneDark, 0, 0.68, 0.7);
    jaw.rotation.x = 0.25;
    dog.add(skull, snout, jaw);
    for (const side of [-1, 1]) {
      dog.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), socket, side * 0.055, 0.81, 0.69));
      dog.add(mesh(new THREE.SphereGeometry(0.016, 6, 4), this.eyes, side * 0.055, 0.81, 0.715));
      const ear = mesh(new THREE.ConeGeometry(0.03, 0.09, 4), boneDark, side * 0.06, 0.88, 0.5);
      ear.rotation.x = -0.4;
      dog.add(ear);
    }
    // A tail of three bones.
    for (let i = 0; i < 3; i++) dog.add(mesh(new THREE.SphereGeometry(0.025 - i * 0.005, 6, 4), boneDark, 0, 0.62 - i * 0.03, -0.52 - i * 0.07));
    this.body.add(dog);
  }

  /**
   * A grey wolf (towns 3, the road's band): the Hound's stance in flesh, a deep chest tapering to the
   * haunch, four legs, a long muzzle with ears up, a bushy tail held low and yellow eyes. The rig is
   * built and hidden, as the Hound's is, so the shared update has its parts.
   */
  private buildWolf(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.limbs(mat, mesh, 0x8a8478, 0x5a554c, 0x5a554c, 0.6);
    for (const part of [...Object.values(this.arms), ...Object.values(this.legs)]) for (const m of Object.values(part)) m.visible = false;
    const fur = mat(0x8a8478, { roughness: 1 });
    const dark = mat(0x4e4a44, { roughness: 1 });
    const pale = mat(0xc8c0b0, { roughness: 1 });
    const nose = mat(0x1a1614, { roughness: 0.6 });
    const dog = new THREE.Group();
    const chest = mesh(new THREE.SphereGeometry(0.2, 10, 8), fur, 0, 0.6, 0.2);
    chest.scale.set(0.9, 1, 1.2);
    const belly = mesh(new THREE.SphereGeometry(0.16, 10, 8), fur, 0, 0.6, -0.2);
    belly.scale.set(0.85, 0.9, 1.5);
    const ruff = mesh(new THREE.SphereGeometry(0.15, 8, 6), pale, 0, 0.56, 0.36);
    ruff.scale.set(1, 1, 0.7);
    const back = mesh(new THREE.BoxGeometry(0.16, 0.05, 0.6), dark, 0, 0.78, 0);
    dog.add(chest, belly, ruff, back);
    for (const [x, z] of [[-0.1, 0.28], [0.1, 0.28], [-0.1, -0.36], [0.1, -0.36]] as const) {
      const upper = mesh(segmentGeo(0.04, 0.05, 0.3), fur, x, 0.6, z);
      upper.rotation.x = z > 0 ? 0.15 : -0.3;
      const lower = mesh(segmentGeo(0.026, 0.034, 0.3), dark, x, 0.3, z + (z > 0 ? -0.04 : 0.08));
      lower.rotation.x = z > 0 ? -0.1 : 0.3;
      dog.add(upper, lower, mesh(new THREE.BoxGeometry(0.06, 0.03, 0.09), dark, x, 0.02, z + 0.03));
    }
    const head = mesh(new THREE.BoxGeometry(0.18, 0.16, 0.2), fur, 0, 0.8, 0.5);
    const muzzle = mesh(new THREE.BoxGeometry(0.09, 0.08, 0.18), pale, 0, 0.76, 0.66);
    dog.add(head, muzzle, mesh(new THREE.BoxGeometry(0.05, 0.04, 0.04), nose, 0, 0.79, 0.75));
    for (const side of [-1, 1]) {
      dog.add(mesh(new THREE.SphereGeometry(0.016, 6, 4), this.eyes, side * 0.05, 0.84, 0.6));
      const ear = mesh(new THREE.ConeGeometry(0.035, 0.1, 4), dark, side * 0.06, 0.93, 0.46);
      ear.rotation.x = -0.15;
      dog.add(ear);
    }
    const tail = mesh(new THREE.ConeGeometry(0.06, 0.38, 6), dark, 0, 0.5, -0.6);
    tail.rotation.x = -Math.PI / 2 - 0.6;
    dog.add(tail);
    this.body.add(dog);
  }

  /**
   * A grave-rat swarm (Michael, 4 Dec, B on "More varied enemies"): seven rats in a low pack, nose
   * forward, the leader ahead, each a dark grey-brown body, a pointed head, two red eyes and a long bare
   * tail. The rig is built and hidden, as the Hound's is, so the shared update has its parts.
   */
  private buildRats(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    this.limbs(mat, mesh, 0x5a4a40, 0x3a2e28, 0x3a2e28, 0.6);
    for (const part of [...Object.values(this.arms), ...Object.values(this.legs)]) for (const m of Object.values(part)) m.visible = false;
    const fur = mat(0x5a4a40, { roughness: 1 });
    const skin = mat(0xb08a80, { roughness: 0.8 });
    const pack = new THREE.Group();
    const spots: ReadonlyArray<readonly [number, number, number]> = [
      [0, 0.38, 1],
      [-0.26, 0.12, 0.9],
      [0.24, 0.16, 0.95],
      [-0.1, -0.18, 1.05],
      [0.2, -0.2, 0.85],
      [-0.32, -0.36, 0.8],
      [0.06, -0.44, 0.9],
    ];
    for (const [x, z, s] of spots) {
      const rat = new THREE.Group();
      const body = mesh(new THREE.SphereGeometry(0.1, 8, 6), fur, 0, 0.08, 0);
      body.scale.set(0.8, 0.7, 1.5);
      const head = mesh(new THREE.ConeGeometry(0.06, 0.15, 6), fur, 0, 0.09, 0.2);
      head.rotation.x = Math.PI / 2;
      const tail = mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.3, 4), skin, 0, 0.05, -0.27);
      tail.rotation.x = Math.PI / 2 - 0.15;
      rat.add(body, head, tail);
      for (const side of [-1, 1]) {
        rat.add(mesh(new THREE.SphereGeometry(0.014, 5, 4), this.eyes, side * 0.03, 0.12, 0.2));
        rat.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), skin, side * 0.04, 0.14, 0.15));
      }
      rat.position.set(x, 0, z);
      rat.rotation.y = x * 0.6;
      rat.scale.setScalar(s);
      pack.add(rat);
    }
    this.body.add(pack);
  }

  /**
   * The War Pig (E1i): the Hound's frame in a bristly brown hide, a barrel of a body over the spine,
   * and two tusks, so it reads as heavier than the dog it runs like.
   */
  private dressPig(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const hide: Record<number, number> = { 0xd6c9a8: 0x6a4a38, 0x8f8266: 0x4a3226 };
    for (const m of this.materials) {
      const to = hide[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    const skin = mat(0x7a5642, { roughness: 1 });
    const barrel = mesh(new THREE.SphereGeometry(0.3, 14, 10), skin, 0, 0.58, -0.05);
    barrel.scale.set(0.95, 0.85, 1.6);
    const tusk = mat(0xe8dcc0, { roughness: 0.6 });
    this.body.add(barrel);
    for (const side of [-1, 1]) {
      const t = mesh(new THREE.ConeGeometry(0.018, 0.12, 5), tusk, side * 0.05, 0.74, 0.86);
      t.rotation.x = -0.9;
      this.body.add(t);
    }
  }

  /**
   * A Tusked Boar (towns 6, the Druid Ruins' charger): the Hound's frame in a near-black bristled hide,
   * a hunched shoulder hump and a ridge of bristles down its spine, two long curved tusks (longer than
   * the War Pig's, pale against the dark), and moss grown over its back, so it is the Ruins' own.
   */
  private dressBoar(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const hide: Record<number, number> = { 0xd6c9a8: 0x3a2c22, 0x8f8266: 0x2a1e16 };
    for (const m of this.materials) {
      const to = hide[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    const skin = mat(0x4a382a, { roughness: 1 });
    const hump = mesh(new THREE.SphereGeometry(0.3, 14, 10), skin, 0, 0.66, 0.15);
    hump.scale.set(0.9, 0.9, 1.3);
    this.body.add(hump);
    const bristle = mat(0x1e1610, { roughness: 1 });
    for (let k = 0; k < 6; k++) {
      const b = mesh(new THREE.ConeGeometry(0.03, 0.12, 4), bristle, 0, 0.9 - k * 0.025, 0.35 - k * 0.12);
      b.rotation.x = -0.4;
      this.body.add(b);
    }
    const moss = mat(0x6e9a32, { roughness: 1 });
    for (const [x, z, r] of [[0.1, -0.1, 0.1], [-0.08, 0.05, 0.08], [0.02, -0.3, 0.09]] as const) {
      const m = mesh(new THREE.SphereGeometry(r, 8, 6), moss, x, 0.82, z);
      m.scale.y = 0.4;
      this.body.add(m);
    }
    const tusk = mat(0xeee4cc, { roughness: 0.5 });
    for (const side of [-1, 1]) {
      const t = mesh(new THREE.ConeGeometry(0.025, 0.22, 6), tusk, side * 0.07, 0.76, 0.88);
      t.rotation.set(-0.5, 0, -side * 0.5);
      this.body.add(t);
    }
  }

  /**
   * Chief Grubnose (G1b): a goblin in the saddle, a fat green body under a fur cloak, a big hooked nose,
   * a crown of teeth on a fur cap and a sling in his right hand, placeholder boxes for the boss figure.
   */
  private buildRider(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const skin = mat(0x6f8a3a, { roughness: 0.9 });
    const fur = mat(0x5a4632, { roughness: 1 });
    const leather = mat(0x3e2c1e, { roughness: 1 });
    const tooth = mat(0xe8dcc0, { roughness: 0.6 });
    const rider = new THREE.Group();
    rider.position.set(0, 0.86, -0.05);
    rider.add(mesh(new THREE.BoxGeometry(0.44, 0.06, 0.34), leather, 0, -0.04, 0));
    const torso = mesh(new THREE.SphereGeometry(0.17, 12, 8), skin, 0, 0.16, 0);
    torso.scale.set(1.1, 1.15, 0.95);
    rider.add(torso, mesh(new THREE.BoxGeometry(0.4, 0.12, 0.3), fur, 0, 0.3, -0.03));
    rider.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), skin, 0, 0.45, 0.02));
    const nose = mesh(new THREE.ConeGeometry(0.035, 0.12, 6), skin, 0, 0.43, 0.15);
    nose.rotation.x = Math.PI / 2 + 0.4;
    rider.add(nose);
    for (const side of [-1, 1]) {
      rider.add(mesh(new THREE.SphereGeometry(0.018, 6, 4), this.eyes, side * 0.04, 0.47, 0.1));
      const ear = mesh(new THREE.ConeGeometry(0.03, 0.14, 4), skin, side * 0.13, 0.48, 0);
      ear.rotation.z = -side * 1.2;
      rider.add(ear);
      // Legs astride the Pig's barrel.
      rider.add(mesh(new THREE.BoxGeometry(0.07, 0.22, 0.09), leather, side * 0.24, -0.1, 0.04));
    }
    rider.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10), fur, 0, 0.55, 0.01));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      rider.add(mesh(new THREE.ConeGeometry(0.014, 0.06, 4), tooth, Math.sin(a) * 0.11, 0.61, Math.cos(a) * 0.11));
    }
    const arm = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.26), skin, 0.2, 0.28, 0.12);
    arm.rotation.x = -0.6;
    rider.add(arm, mesh(new THREE.BoxGeometry(0.02, 0.2, 0.02), leather, 0.22, 0.4, 0.24));
    this.body.add(rider);
    this.rider = rider;
  }

  /** The unhorsed Pig (G2b): the mount's meshes shared, rolled onto its side, stars turning over it. */
  private buildDownPig(mesh: Mesh): void {
    const scale = SCALE.grubnose;
    const inner = new THREE.Group();
    for (const o of this.mount) inner.add(o.clone(true));
    // Its barrel's centre is the pivot it rolls over on.
    inner.position.y = -0.58;
    const side = new THREE.Group();
    side.add(inner);
    side.rotation.z = Math.PI / 2 - 0.12;
    side.position.y = 0.3 * scale;
    side.scale.setScalar(scale);
    const pig = new THREE.Group();
    pig.add(side);
    const glow = glowMaterial(0xffe27a, 0.9);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      this.downStars.add(mesh(new THREE.OctahedronGeometry(0.05), glow, Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25));
    }
    this.downStars.position.set(0, 0.95 * scale, 0.55 * scale);
    pig.add(this.downStars);
    pig.visible = false;
    this.root.add(pig);
    this.downPig = pig;
  }

  /** Grey ogre with a studded club. */
  private buildBrute(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh, cave = false): void {
    // The Cave Ogre (E1i): the same body in a damp moss-grey hide, its club a rock lashed to a log.
    const skinHex = cave ? 0x7c876a : 0xa09584;
    const darkHex = cave ? 0x58614a : 0x7d7366;
    const skin = mat(skinHex);
    const dark = mat(darkHex);
    const fur = mat(0x4a3626, { roughness: 1 });
    const iron = mat(0x4a4a4e, { metalness: 0.7, roughness: 0.45 });
    const wood = mat(0x5a3a22);
    const tusk = mat(0xe8dfc8);

    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.26, 10), fur, 0, -0.1, 0), mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), iron, 0, 0.02, 0));
    const torso = mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.4, 12), skin, 0, 0.18, 0);
    torso.scale.z = 0.85;
    const belly = mesh(new THREE.SphereGeometry(0.22, 12, 10), skin, 0, 0.06, 0.06);
    const strap = mesh(new THREE.BoxGeometry(0.06, 0.5, 0.02), fur, 0, 0.2, 0.2);
    strap.rotation.z = 0.7;
    this.chest.add(torso, belly, strap);
    for (const side of [-1, 1]) {
      const shoulder = mesh(new THREE.SphereGeometry(0.11, 10, 8), skin, side * 0.22, 0.32, 0);
      this.chest.add(shoulder);
    }
    // Small head sunk between the shoulders.
    this.head.position.y = DIMS.headHeight - 0.08;
    const skull = mesh(new THREE.SphereGeometry(0.12, 12, 10), skin, 0, 0, 0.04);
    const jaw = mesh(new THREE.BoxGeometry(0.18, 0.09, 0.13), dark, 0, -0.07, 0.08);
    const brow = mesh(new THREE.BoxGeometry(0.18, 0.04, 0.06), dark, 0, 0.04, 0.12);
    this.head.add(skull, jaw, brow);
    for (const side of [-1, 1]) {
      const t = mesh(new THREE.ConeGeometry(0.022, 0.08, 5), tusk, side * 0.06, -0.03, 0.14);
      const eye = mesh(new THREE.SphereGeometry(0.016, 6, 4), this.eyes, side * 0.045, 0.02, 0.14);
      this.head.add(t, eye);
    }
    this.limbs(mat, mesh, skinHex, darkHex, 0x4a3626, 1.35);
    // Club: a thick tapered log with iron studs.
    const club = mesh(segmentGeo(0.12, 0.05, 0.95, 10).translate(0, -0.15, 0), wood);
    this.weapon.add(club);
    if (cave) {
      const rock = mesh(new THREE.DodecahedronGeometry(0.2, 0), mat(0x6c685f, { roughness: 1 }), 0, 0.62, 0);
      rock.scale.set(1, 1.2, 0.9);
      this.weapon.add(rock);
      return;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stud = mesh(new THREE.ConeGeometry(0.03, 0.07, 5), iron, Math.cos(a) * 0.11, 0.55 + (i % 2) * 0.12, Math.sin(a) * 0.11);
      stud.rotation.set(Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57);
      this.weapon.add(stud);
    }
  }

  /**
   * A Thorn Warden (towns 6, the Druid Ruins' elite): a Barkshield grown tall (the slab of bark, the
   * vines and briar), a helm of bark with a crest of long thorns, and a ring of white flowers at its
   * brow, the Ruins' answer to the Knight's crown of pale fire, so the elite is found in a room.
   */
  private dressThornWarden(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const barkHelm = mat(0x3e2c1a, { roughness: 1 });
    this.head.add(mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), barkHelm, 0, 0.03, 0));
    const thorn = mat(0x2a1e12, { roughness: 0.8 });
    for (let i = 0; i < 5; i++) {
      const t = mesh(new THREE.ConeGeometry(0.02, 0.16, 4), thorn, 0, 0.16 + (i === 2 ? 0.02 : 0), -0.1 + i * 0.05);
      t.rotation.x = -0.3 + i * 0.15;
      this.head.add(t);
    }
    const bloom = new THREE.MeshBasicMaterial({ color: 0xf4f0e0, toneMapped: false });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.head.add(mesh(new THREE.SphereGeometry(0.025, 6, 4), bloom, Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14));
    }
  }

  /**
   * A Mossback Treant (towns 6, the Druid Ruins' heavy): the Brute's body turned to bark, a mantle of
   * moss over its shoulders and back, branches growing from its shoulders, amber knot-hole eyes, and
   * its club a log in leaf.
   */
  private dressTreant(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const bark: Record<number, number> = { 0xa09584: 0x5a4632, 0x7d7366: 0x3e2e1e, 0xe8dfc8: 0x4a3a22, 0x4a4a4e: 0x3e2e1e };
    for (const m of this.materials) {
      const to = bark[m.color.getHex()];
      if (to !== undefined) m.color.setHex(to);
    }
    this.eyes.color.setHex(0xffb040);
    const moss = mat(0x6e9a32, { roughness: 1 });
    const mantle = mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), moss, 0, 0.34, -0.04);
    mantle.scale.set(1.2, 0.6, 1);
    this.chest.add(mantle);
    const branch = mat(0x4a3622, { roughness: 1 });
    const leaf = mat(0x5e8a2a, { roughness: 0.9, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const b = mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.5, 6), branch, side * 0.24, 0.6, -0.05);
      b.rotation.z = -side * 0.45;
      this.chest.add(b);
      const tuft = mesh(new THREE.IcosahedronGeometry(0.12, 0), leaf, side * 0.36, 0.82, -0.05);
      this.chest.add(tuft);
    }
    for (let i = 0; i < 4; i++) {
      const l = mesh(new THREE.IcosahedronGeometry(0.07, 0), leaf, Math.cos(i * 1.6) * 0.1, 0.4 + i * 0.08, Math.sin(i * 1.6) * 0.1);
      this.weapon.add(l);
    }
  }

  /**
   * The Briar Heart (towns 6, the Druid Ruins' boss), until its own figure: a Treant grown to twice a
   * hero's height, a crown of long thorns, a red heart-light glowing through its chest's bark, roots
   * spread round its feet into the floor, and its club a lash of briar.
   */
  private dressHeart(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const thorn = mat(0x2a1e12, { roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const t = mesh(new THREE.ConeGeometry(0.025, 0.22, 4), thorn, Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12);
      t.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      this.head.add(t);
    }
    this.chest.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }), 0, 0.3, 0.17));
    const root = mat(0x3e2e1e, { roughness: 1 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.5, 5), root, Math.cos(a) * 0.3, -0.75, Math.sin(a) * 0.3);
      r.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      this.pelvis.add(r);
    }
    for (let i = 0; i < 5; i++) {
      const b = mesh(new THREE.ConeGeometry(0.015, 0.08, 4), thorn, 0, 0.2 + i * 0.1, 0.04);
      b.rotation.x = Math.PI / 2;
      this.weapon.add(b);
    }
  }

  /** The Warden: an armoured giant with a horned helm and a greataxe. */
  private buildWarden(mat: (c: number, p?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial, mesh: Mesh): void {
    const plate = mat(0x5a5f6a, { metalness: 0.6, roughness: 0.45 });
    const plateLight = mat(0x7c818c, { metalness: 0.6, roughness: 0.4 });
    const cloth = mat(0x5a1a1a, { roughness: 0.9 });
    const bone = mat(0xd8cfb8, { roughness: 0.7 });
    const wood = mat(0x3a2616);
    const gold = mat(0xa8823a, { metalness: 0.85, roughness: 0.35 });

    this.pelvis.add(mesh(new THREE.CylinderGeometry(0.19, 0.26, 0.3, 10), cloth, 0, -0.12, 0), mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10), gold, 0, 0.02, 0));
    const torso = mesh(new THREE.CylinderGeometry(0.25, 0.19, 0.42, 12), plate, 0, 0.19, 0);
    torso.scale.z = 0.8;
    const tabard = mesh(new THREE.BoxGeometry(0.2, 0.36, 0.02), cloth, 0, 0.12, 0.17);
    this.chest.add(torso, tabard);
    for (const side of [-1, 1]) {
      const pauldron = mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plateLight, side * 0.22, 0.31, 0);
      pauldron.rotation.z = -side * 0.4;
      const spike = mesh(new THREE.ConeGeometry(0.025, 0.12, 6), bone, side * 0.27, 0.4, 0);
      spike.rotation.z = -side * 0.5;
      this.chest.add(pauldron, spike);
    }
    // Horned great helm with a burning visor.
    const helm = mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.24, 12), plate);
    const dome = mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plate, 0, 0.12, 0);
    const visor = mesh(new THREE.BoxGeometry(0.17, 0.025, 0.03), this.eyes, 0, 0.02, 0.118);
    this.head.add(helm, dome, visor);
    for (const side of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.035, 0.26, 8), bone, side * 0.15, 0.13, 0);
      horn.rotation.set(0, 0, -side * 0.9);
      this.head.add(horn);
    }
    this.limbs(mat, mesh, 0x5a5f6a, 0x3c3f46, 0x3c3f46, 1.3);
    // Greataxe: long haft, crescent blade at the top.
    this.weapon.add(mesh(segmentGeo(0.025, 0.03, 1.3, 8).translate(0, -0.35, 0), wood));
    const blade = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.02, 16, 1, false, -Math.PI / 2.4, Math.PI / 1.2), plateLight, 0.05, 0.82, 0);
    blade.rotation.z = Math.PI / 2;
    this.weapon.add(blade, mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), gold, 0, 0.82, 0));
  }

  // --- Per-frame ---

  update(prev: EnemyState, curr: EnemyState, alpha: number, dt: number, simTime: number): void {
    const stats = enemyStats(curr.kind);
    this.time += dt;

    this.root.position.set(prev.x + (curr.x - prev.x) * alpha, prev.y + (curr.y - prev.y) * alpha, prev.z + (curr.z - prev.z) * alpha);
    const yaw = lerpAngle(prev.yaw, curr.yaw, alpha);
    this.root.rotation.y = yaw;
    if (!!curr.named !== this.crowned) {
      // A named elite stands a head taller than its kind.
      this.crowned = !!curr.named;
      this.crown.visible = this.crowned;
      this.body.scale.setScalar(SCALE[curr.kind] * (this.crowned ? 1.15 : 1));
    }
    if (this.flying) {
      // The King wears his crown except while it flies; in flight it spins along its line.
      const c = curr.crown && curr.ai === 'charge' ? curr.crown : null;
      // Phase 3's sweep (G4b): the crown flies round him at the arc's edge, across it as the cut lands.
      const sweeping = curr.ai === 'sweep' && curr.tele.shape === 'cone';
      this.crown.visible = !c && !sweeping;
      this.flying.visible = !!c || sweeping;
      if (sweeping) {
        const k = tuning.king;
        const a = curr.tele.yaw + ((Math.min(1, curr.aiTime / (k.sweepActiveMs / 1000)) - 0.5) * curr.tele.arcDeg * Math.PI) / 180;
        const wx = Math.sin(a) * curr.tele.radius * 0.85;
        const wz = Math.cos(a) * curr.tele.radius * 0.85;
        this.flying.position.set(wx * Math.cos(yaw) - wz * Math.sin(yaw), 1.4, wx * Math.sin(yaw) + wz * Math.cos(yaw));
        this.flying.rotation.y += dt * 18;
      } else if (c) {
        const p = prev.crown && prev.ai === 'charge' ? prev.crown.d : c.d;
        const d = p + (c.d - p) * alpha;
        const wx = Math.sin(curr.tele.yaw) * d;
        const wz = Math.cos(curr.tele.yaw) * d;
        this.flying.position.set(wx * Math.cos(yaw) - wz * Math.sin(yaw), 1.4, wx * Math.sin(yaw) + wz * Math.cos(yaw));
        this.flying.rotation.y += dt * 18;
      }
    }
    // Hitstop jitter on the target sells the impact.
    if (curr.hitstop > 0) this.body.position.set((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.06);
    else this.body.position.set(0, 0, 0);

    // Hit reaction: white flash, and a flinch on light enemies (a small rock on big ones).
    if (curr.lastHitAt !== this.lastHitAt) {
      this.lastHitAt = curr.lastHitAt;
      this.flinch = curr.kind === 'grunt' || curr.kind === 'archer' || curr.kind === 'skirmisher' || curr.kind === 'cutter' || curr.kind === 'ghoul' || curr.kind === 'bandit' || curr.kind === 'thornling' || curr.kind === 'knotling' || curr.kind === 'briarSpitter' || curr.kind === 'banditArcher' || curr.kind === 'cultist' || curr.kind === 'slinger' || curr.kind === 'nestSlinger' || curr.kind === 'shaman' ? 1 : 0.25;
      this.flinchSide = Math.random() < 0.5 ? -1 : 1;
    }
    this.flinch *= Math.exp(-9 * dt);
    if (this.sack) this.sack.visible = !!curr.sack;
    const flash = curr.lastHitAt >= 0 && simTime - curr.lastHitAt < tuning.hitFeel.flashMs / 1000;
    const frozen = curr.frozen > 0;
    for (const m of this.materials) {
      if (flash) m.emissive.setScalar(tuning.hitFeel.flashStrength);
      else if (frozen) m.emissive.setRGB(0.12, 0.3, 0.55);
      else m.emissive.setScalar(0);
    }
    this.ice.visible = frozen;
    // Open combo setups (newest wins): shatter ice-blue, skewer gold, detonate orange.
    const marks: [number, number][] = [
      [curr.shatterUntil, 0x9fdcff],
      [curr.skewerUntil, 0xffd27a],
      [curr.detonateUntil, 0xff7a3a],
    ];
    const live = marks.filter(([t]) => t >= simTime && curr.ai !== 'dead').sort((a, b) => b[0] - a[0]);
    this.mark.visible = live.length > 0;
    if (live.length) {
      const m = this.mark.material as THREE.MeshBasicMaterial;
      m.color.setHex(live[0][1]);
      // Blinks faster as the window runs out.
      const left = live[0][0] - simTime;
      m.opacity = 0.55 + 0.35 * Math.abs(Math.sin(this.time * (left < 0.6 ? 16 : 5)));
      this.mark.scale.setScalar(stats.radius / 0.42);
    }

    // Upper body by AI state.
    if (curr.ai !== this.lastAi) {
      this.from = { ...this.pose };
      this.lastAi = curr.ai;
    }
    const speed = Math.hypot(curr.vx, curr.vz);
    // A rooted boss (the Briar Heart) has no speed of its own: it never runs.
    const run = stats.moveSpeed > 0 ? Math.min(1, speed / stats.moveSpeed) : 0;
    const target = this.targetPose(curr, run);
    const snappy = !['chase', 'spawn', 'recover', 'stagger', 'dead'].includes(curr.ai);
    if (frozen) {
      // Hold whatever pose it was in.
    } else if (snappy) Object.assign(this.pose, target);
    else lerpPose(this.pose, target, 1 - Math.exp(-12 * dt), this.pose);
    const p = this.pose;
    const lean = p.lean - this.flinch * 22;
    const twist = p.twist + this.flinch * 18 * this.flinchSide;

    // Telegraphs: eyes flare and the weapon glints through every windup.
    const windup = windupProgress(curr);
    this.eyes.color.setRGB(1 + windup * 3, (curr.kind === 'warden' ? 0.55 : 0.23) + windup * 0.4, 0.16);
    const glintMat = this.glint.material as THREE.MeshBasicMaterial;
    glintMat.opacity = windup > 0 ? 0.4 + 0.6 * Math.abs(Math.sin(this.time * 18)) : 0;
    this.glint.scale.setScalar(1 + windup * 1.5);

    // Spawn: climb out of the floor. Death: topple and sink.
    let rise = 0;
    let topple = 0;
    if (curr.ai === 'spawn') rise = -1.4 * (1 - easeOut(clamp01(curr.aiTime / (stats.spawnMs / 1000))));
    if (curr.ai === 'dead') {
      const u = curr.aiTime / (stats.deathMs / 1000);
      topple = easeOut(clamp01(u * 2.5));
      rise = -0.6 * clamp01((u - 0.6) / 0.4);
      if (curr.launched) this.flew = true;
      if (this.flew) {
        const a = clamp01(curr.aiTime / tuning.launch.arcSeconds);
        rise += tuning.launch.arcHeightM * 4 * a * (1 - a);
      }
    } else this.flew = false;
    if (this.blob) {
      // On the ground under a hop or a flight, shrinking as the body climbs out or sinks away.
      this.blob.position.y = BLOB_LIFT - this.root.position.y;
      this.blob.scale.setScalar(this.blobSize * clamp01(1 + rise / 0.6));
    }
    // A Wraith hangs in the air and bobs, until it falls.
    this.rig.position.y = rise + ((curr.kind === 'wraith' || curr.kind === 'chanter' || curr.kind === 'crownbearer') && curr.ai !== 'dead' ? 0.35 + Math.sin(this.time * 2.2) * 0.06 : 0);
    this.body.rotation.x = (curr.kind === 'warden' ? 1 : -1) * topple * Math.PI * 0.48;
    if (this.ring) {
      // Iron rolls with its speed; Silver turns slowly and bobs, faster while it wards; Bone whirls.
      const spin = this.ring.children[0];
      if (curr.kind === 'ironRing') spin.rotation.x += (dt * Math.hypot(curr.vx, curr.vz)) / 0.6 + (curr.ai === 'charge' ? dt * 10 : 0);
      else if (curr.kind === 'silverRing') {
        spin.rotation.z += dt * (curr.ai === 'chant' ? 4 : 0.8);
        this.ring.position.y = 1.6 + Math.sin(this.time * 2) * 0.1;
      } else spin.rotation.y += dt * 9;
    }
    if (this.hand) {
      // The sim says how high the palm hangs; the figure follows quickly, falls fast and bobs while it floats.
      const lift = gravehandLift(curr);
      const k = lift < this.handLift ? 22 : 6;
      this.handLift += (lift - this.handLift) * (1 - Math.exp(-k * dt));
      const floating = lift > 1;
      // The body is scaled to cart size; the lift is metres, so it is undone here.
      this.hand.position.y = (0.2 + this.handLift + (floating ? Math.sin(this.time * 1.8) * 0.12 : 0)) / SCALE.gravehand;
      // On its side for the backhand sweep, swinging across as it lands; palm down otherwise.
      const sweeping = curr.attack === 'sweep' && (curr.ai === 'sweepWindup' || curr.ai === 'sweep');
      const across = curr.ai === 'sweep' ? clamp01(curr.aiTime / (tuning.gravehand.sweepActiveMs / 1000)) : 0;
      // Clenched into a fist from phase 3 (H3): the fingers folded under, drawn as the hand drawn short.
      this.hand.scale.set(1, curr.phase >= 3 ? 1.5 : 1, curr.phase >= 3 ? 0.6 : 1);
      this.hand.rotation.set(curr.ai === 'aim' ? -0.35 : 0, sweeping ? 0.9 - across * 1.8 : 0, sweeping ? Math.PI / 2 : 0);
    }

    this.pelvis.position.y = DIMS.hipHeight - p.crouch;
    this.pelvis.rotation.set(lean * 0.4 * DEG, twist * 0.3 * DEG, 0);
    this.chest.rotation.set(lean * 0.6 * DEG, twist * 0.7 * DEG, 0);
    const roarTilt = curr.ai === 'roar' ? -0.5 : 0;
    this.head.rotation.set(-lean * 0.45 * DEG + roarTilt, -twist * 0.4 * DEG, curr.ai === 'stagger' ? Math.sin(this.time * 6) * 0.25 : 0);

    this.stars.visible = curr.ai === 'stagger';
    if (this.rider) {
      // Unhorsed (G2b): the Pig is gone from under him and the Chief stands on the floor.
      const onFoot = curr.phase === 2;
      for (const o of this.mount) o.visible = !onFoot;
      this.rider.position.y = onFoot ? 0.3 : 0.86;
      if (onFoot && !this.fall) this.fall = { x: curr.x, z: curr.z, yaw: curr.yaw };
      if (!onFoot) this.fall = null;
    }
    if (this.downPig) {
      // The root turns and moves with the Chief, so the Pig is placed back at its spot in the root's frame.
      const f = curr.hp > 0 ? this.fall : null;
      this.downPig.visible = !!f;
      if (f) {
        const dx = f.x - this.root.position.x;
        const dz = f.z - this.root.position.z;
        const c = Math.cos(-yaw);
        const sn = Math.sin(-yaw);
        this.downPig.position.set(dx * c + dz * sn, -this.root.position.y, -dx * sn + dz * c);
        this.downPig.rotation.y = f.yaw - yaw;
        this.downStars.rotation.y = this.time * 4;
      }
    }
    this.stars.rotation.y = this.time * 5;

    const { hand, offHand } = poseArms(p, DIMS, this.arms);
    const dir = direction(p.bladeYaw, p.bladePitch);
    if (this.bow) {
      // Archer: bow in the left hand, string drawn by the right.
      const y = dir;
      const z = direction(p.offYaw, 0);
      z.addScaledVector(y, -z.dot(y)).normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      this.bow.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      this.bow.group.position.copy(offHand);
      const handInBow = hand
        .clone()
        .sub(offHand)
        .applyQuaternion(this.bow.group.quaternion.clone().invert())
        .divideScalar(this.bow.group.scale.x);
      this.bow.setNock(this.bow.restNock().lerp(handInBow, clamp01(p.draw)));
      this.weapon.position.copy(offHand);
    } else {
      this.weapon.position.copy(hand);
      this.weapon.quaternion.setFromUnitVectors(UP, dir);
    }
    if (this.shield) {
      this.shield.position.copy(offHand).addScaledVector(direction(p.offYaw, 0), 0.05);
      this.shield.rotation.set(0, p.offYaw * DEG * 0.8, 0);
    }

    // Legs.
    const stride = 1.5;
    this.gaitPhase += ((2 * Math.PI * speed) / stride / SCALE[curr.kind]) * dt;
    const localFwd = curr.vx * Math.sin(yaw) + curr.vz * Math.cos(yaw);
    const localSide = curr.vx * Math.cos(yaw) - curr.vz * Math.sin(yaw);
    poseLegs(this.pelvis, this.legs, DIMS, {
      phase: this.gaitPhase,
      stepAmp: Math.min(0.32, stride / (2 * Math.PI)) * Math.min(1, speed / 0.5),
      stepHeight: 0.12,
      dir: speed > 0.05 ? { x: localSide / speed, z: localFwd / speed } : { x: 0, z: 1 },
      still: 1 - run,
      widen: Math.min(1, p.crouch / 0.15),
      tuck: 0,
    });

    // Health bar (not for the boss, nor a mini-boss: theirs is the boss bar; a treasure room's crowned guard has no boss bar, so it keeps its own).
    const hurt = curr.kind !== 'warden' && curr.kind !== 'gravehand' && (!curr.named || curr.guard !== undefined) && curr.hp < curr.maxHp && curr.ai !== 'dead' && curr.ai !== 'spawn';
    this.hpBack.visible = this.hpFill.visible = hurt;
    if (this.weakness) this.weakness.visible = curr.ai !== 'dead' && curr.ai !== 'spawn';
    if (hurt) {
      const top = stats.height + 0.3;
      const frac = clamp01(curr.hp / curr.maxHp);
      this.hpBack.position.set(0, top, 0);
      this.hpFill.position.set(-HEALTH_BAR_WIDTH / 2, top, 0);
      this.hpFill.scale.set(HEALTH_BAR_WIDTH * frac, 0.045, 1);
      (this.hpFill.material as THREE.SpriteMaterial).color.setHex(curr.ai === 'stagger' ? 0xffc35a : 0xd4483a);
    }
  }

  /** Pose for the current AI state and time in it. */
  private targetPose(e: EnemyState, run: number): UpperPose {
    const P = POSES[e.kind];
    const t = e.aiTime;
    const guard = P.guard;
    const swing = Math.sin(this.gaitPhase) * run;
    const locomotion = pose(guard, {
      handYaw: guard.handYaw + swing * 12,
      offYaw: guard.offYaw - swing * 12,
      handHeight: guard.handHeight + Math.sin(this.time * 2.4) * 0.01,
      lean: guard.lean + run * 8,
    });
    const out = { ...guard };
    const g = e.kind === 'cutter' ? tuning.cutter : e.kind === 'ghoul' ? tuning.ghoul : e.kind === 'bandit' ? tuning.bandit : e.kind === 'thornling' ? tuning.thornling : e.kind === 'knotling' ? tuning.knotling : tuning.grunt;
    const into = (a: UpperPose, b: UpperPose, u: number, ease = easeInOut) => lerpPose(a, b, ease(clamp01(u)), out);
    switch (e.ai) {
      case 'stagger':
        return pose(STAGGER, { twist: Math.sin(this.time * 5) * 14 });
      case 'dead':
        return pose(STAGGER, { lean: -10 });
      case 'recover':
        return into(this.from, locomotion, t / Math.max(0.1, e.recoverTime));
    }
    switch (e.kind) {
      case 'grunt':
      case 'cutter':
      case 'ghoul':
      case 'bandit':
      case 'thornling':
      case 'knotling':
        switch (e.ai) {
          case 'windup': {
            // Rise into the raised pose over the first 60%, then hold with a tremble.
            into(this.from, P.windup, t / ((g.telegraphMs / 1000) * 0.6));
            out.handHeight += Math.sin(this.time * 40) * 0.008;
            return out;
          }
          case 'slash1':
            return into(P.windup, P.slash1, t / (g.slashActiveMs / 1000), easeOut);
          case 'between':
            return into(P.slash1, P.between, t / (g.betweenSlashesMs / 1000));
          case 'slash2':
            return into(P.between, P.slash2, t / (g.slashActiveMs / 1000), easeOut);
        }
        break;
      case 'priest':
      case 'hornblower':
      case 'packLeader':
      case 'cantor':
      case 'wraith':
      case 'shaman':
      case 'hedgeWitch':
      case 'rootedCultist':
      case 'groveSpeaker':
      case 'stoneSinger':
      case 'chanter':
      case 'crownbearer':
        if (e.ai === 'chant') return into(this.from, P.chant, t / 0.4);
        break;
      case 'king': {
        const k = tuning.king;
        switch (e.ai) {
          case 'windup': {
            const ms = e.chain ? k.stringNextMs : k.stringTelegraphMs;
            into(this.from, P.windup, t / ((ms / 1000) * 0.6));
            out.handHeight += Math.sin(this.time * 40) * 0.008;
            return out;
          }
          case 'slash1':
            return into(P.windup, P.slash1, t / (k.stringActiveMs / 1000), easeOut);
          case 'chargeWindup':
            return into(this.from, P.throwWind, t / ((k.crownTelegraphMs / 1000) * 0.6));
          case 'charge':
            return into(P.throwWind, P.throw, t / 0.12, easeOut);
          case 'chant':
            return into(this.from, P.throwWind, t / 0.4);
          case 'sweepWindup':
            return into(this.from, P.throwWind, t / ((k.sweepTelegraphMs / 1000) * 0.6));
          case 'sweep':
            return into(P.throwWind, P.throw, t / (k.sweepActiveMs / 1000), easeOut);
        }
        break;
      }
      case 'shieldbearer':
      case 'mortarGuard':
      case 'potlid':
      case 'potlidCrew':
      case 'banditGuard':
      case 'barkshield':
      case 'barkElder':
      case 'banditCaptain':
      case 'thornWarden':
      case 'chieftain':
      case 'knight': {
        const sb = shieldNumbers(e);
        switch (e.ai) {
          case 'chant':
            // The Chieftain's cry (E1i): the lid held up in front as it draws breath.
            return into(this.from, P.windup, t / 0.3);
          case 'chargeWindup':
          case 'charge':
            return into(this.from, P.rush, t / 0.3);
          case 'windup':
            into(this.from, P.windup, t / ((sb.telegraphMs / 1000) * 0.6));
            out.offHeight += Math.sin(this.time * 40) * 0.008;
            return out;
          case 'slash1':
            return into(P.windup, P.slash1, t / (sb.bashActiveMs / 1000), easeOut);
        }
        break;
      }
      case 'archer':
      case 'skirmisher':
      case 'slinger':
      case 'nestSlinger':
      case 'cultist':
      case 'banditArcher':
      case 'briarSpitter':
        switch (e.ai) {
          case 'aim':
            return into(this.from, P.aim, t / 0.3);
          case 'shoot':
            return into(P.aim, P.loose, t / 0.08, easeOut);
        }
        break;
      case 'brute':
      case 'ogre':
      case 'mossbackTreant':
        switch (e.ai) {
          case 'slamWindup': {
            into(this.from, P.raise, t / ((heavyNumbers(e).telegraphMs / 1000) * 0.6));
            out.handHeight += Math.sin(this.time * 35) * 0.01;
            return out;
          }
          case 'slam':
            return into(P.raise, P.smash, t / (heavyNumbers(e).slamActiveMs / 1000), easeOut);
        }
        break;
      case 'mason': {
        const m = tuning.mason;
        switch (e.ai) {
          case 'windup': {
            const ms = e.chain ? m.stringNextMs : m.stringTelegraphMs;
            into(this.from, P.raise, t / ((ms / 1000) * 0.6));
            out.handHeight += Math.sin(this.time * 35) * 0.01;
            return out;
          }
          case 'slash1':
            return into(P.raise, P.smash, t / (m.stringActiveMs / 1000), easeOut);
          case 'slamWindup':
            return into(this.from, P.hodBack, t / ((m.hodTelegraphMs / 1000) * 0.6));
          case 'slam':
            return into(P.hodBack, P.hodThrow, t / 0.15, easeOut);
          case 'chant':
          case 'roar':
            return into(this.from, P.raise, t / 0.35);
        }
        break;
      }
      case 'briarHeart': {
        const b = tuning.briarHeart;
        switch (e.ai) {
          case 'windup': {
            const ms = e.chain ? b.lashNextMs : b.lashTelegraphMs;
            into(this.from, P.raise, t / ((ms / 1000) * 0.6));
            out.handHeight += Math.sin(this.time * 35) * 0.01;
            return out;
          }
          case 'slash1':
            return into(P.raise, P.smash, t / (b.lashActiveMs / 1000), easeOut);
          // The Root ring: arms up as the circle grows under it, down into the floor as it rolls.
          case 'chant':
            return into(this.from, P.raise, t / ((b.ringTelegraphMs / 1000) * 0.8));
          case 'slam':
            return into(P.raise, P.smash, t / 0.2, easeOut);
        }
        break;
      }
      case 'warden': {
        const w = tuning.warden;
        const scale = e.phase >= 2 ? w.phase2TelegraphScale : 1;
        switch (e.ai) {
          case 'sweepWindup':
            return into(this.from, P.sweepBack, t / ((w.sweepTelegraphMs / 1000) * scale * 0.7));
          case 'sweep':
            return into(P.sweepBack, P.sweepAcross, t / (w.sweepActiveMs / 1000), easeOut);
          case 'slamWindup': {
            into(this.from, P.raise, t / ((w.slamTelegraphMs / 1000) * scale * 0.6));
            out.handHeight += Math.sin(this.time * 30) * 0.01;
            return out;
          }
          case 'slam':
            return into(P.raise, P.smash, t / (w.slamActiveMs / 1000), easeOut);
          case 'roar':
            return into(this.from, P.roar, t / 0.35);
        }
        break;
      }
    }
    return locomotion;
  }

  dispose(): void {
    // Sprites share three's global quad geometry, so only meshes give theirs back.
    this.root.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      // The blob's disc and material are every figure's.
      if (o === this.blob) return;
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        retire(o, o.material as THREE.Material);
      } else if (o instanceof THREE.Sprite) {
        retire(o, o.material);
      }
    });
  }
}

/**
 * One material kept back per program an enemy draws with (the critic, 18 Dec): three frees a program when the last
 * material using it is disposed, so when the hall's last enemy of a program died, the next to need it (the Briar
 * Heart's arrival) compiled it again mid-fight, a 250 ms frame. A kept material is never drawn and never disposed,
 * so its program outlives every enemy; there are only as many as the kinds' distinct programs.
 */
const keptPrograms = new Map<string, THREE.Material>();

/** What three keys an enemy's program on, near enough: the material's flags and maps, the mesh's kind, the geometry's attributes. */
export function enemyProgramKey(o: THREE.Object3D, m: THREE.Material): string {
  const r = m as THREE.Material & Partial<Record<'map' | 'emissiveMap' | 'normalMap' | 'roughnessMap' | 'metalnessMap' | 'alphaMap' | 'envMap' | 'aoMap', unknown>> & { flatShading?: boolean; fog?: boolean; wireframe?: boolean };
  const geo = (o as THREE.Mesh).geometry;
  return [
    m.type,
    (o as THREE.SkinnedMesh).isSkinnedMesh === true,
    (o as THREE.InstancedMesh).isInstancedMesh === true,
    m.transparent,
    m.vertexColors,
    m.side,
    m.alphaTest > 0,
    m.toneMapped,
    r.flatShading === true,
    r.fog !== false,
    r.wireframe === true,
    ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'envMap', 'aoMap'].filter((k) => r[k as keyof typeof r]).join('+'),
    geo && !(o instanceof THREE.Sprite) ? Object.keys(geo.attributes).sort().join('+') : 'sprite',
    geo ? Object.keys(geo.morphAttributes).length : 0,
    m.customProgramCacheKey(),
  ].join('|');
}

/** Dispose a dead enemy's material, unless it is the last of its program: then it is kept, undrawn, so the program stays. */
function retire(o: THREE.Object3D, m: THREE.Material): void {
  const key = enemyProgramKey(o, m);
  const kept = keptPrograms.get(key);
  if (kept === m) return;
  if (!kept) {
    keptPrograms.set(key, m);
    return;
  }
  m.dispose();
}

/** The materials kept back so far, for the test. */
export function keptEnemyPrograms(): ReadonlyMap<string, THREE.Material> {
  return keptPrograms;
}

/** Over the floor and under the combo mark (0.05). */
export const BLOB_LIFT = 0.02;
let sharedBlobGeometry: THREE.BufferGeometry | null = null;
let sharedBlobMaterial: THREE.MeshBasicMaterial | null = null;

/** A unit disc on the floor; scaled to each kind's radius. */
export function blobGeometry(): THREE.BufferGeometry {
  return (sharedBlobGeometry ??= new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2));
}

/** One material for every blob, so the crowd's blobs share a program; a radial fall-off made in code (no canvas, so Node can build it). */
export function blobMaterial(): THREE.MeshBasicMaterial {
  if (sharedBlobMaterial) return sharedBlobMaterial;
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2;
      const a = clamp01(1 - d);
      data[(y * n + x) * 4 + 3] = Math.round(255 * a * a * (3 - 2 * a));
    }
  const map = new THREE.DataTexture(data, n, n);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  sharedBlobMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, map, transparent: true, opacity: tuning.look.blobOpacity, depthWrite: false });
  return sharedBlobMaterial;
}

/** 0..1 through any telegraphed windup (drives eye flare, glint and the ground telegraphs). */
function wardenScale(e: EnemyState): number {
  return e.phase >= 2 ? tuning.warden.phase2TelegraphScale : 1;
}

export function windupProgress(e: EnemyState): number {
  const t = e.aiTime;
  if (e.kind === 'gravehand') {
    const g = tuning.gravehand;
    if (e.ai === 'slamWindup') return clamp01(t / ((e.attack === 'knuckles' ? (e.chain ? g.knuckleNextMs : g.knuckleTelegraphMs) : g.slamTelegraphMs) / 1000));
    if (e.ai === 'sweepWindup') return clamp01(t / (g.sweepTelegraphMs / 1000));
    if (e.ai === 'aim') return clamp01(t / (g.flickTelegraphMs / 1000));
    if (e.ai === 'chargeWindup') return clamp01(t / (g.grabTelegraphMs / 1000));
    return 0;
  }
  if (e.kind === 'briarHeart') {
    const b = tuning.briarHeart;
    if (e.ai === 'chant') return clamp01(t / (b.ringTelegraphMs / 1000));
    if (e.ai === 'aim') return clamp01(t / (b.seedAimMs / 1000));
    return e.ai === 'windup' ? clamp01(t / ((e.chain ? b.lashNextMs : b.lashTelegraphMs) / 1000)) : 0;
  }
  if (e.kind === 'mason') {
    const m = tuning.mason;
    if (e.ai === 'windup') return clamp01(t / ((e.chain ? m.stringNextMs : m.stringTelegraphMs) / 1000));
    if (e.ai === 'slamWindup') return clamp01(t / (m.hodTelegraphMs / 1000));
    if (e.ai === 'chant') return clamp01(t / (m.groutChannelMs / 1000));
    return 0;
  }
  switch (e.ai) {
    case 'windup':
      if (e.kind === 'king') return clamp01(t / (((e.chain ? tuning.king.stringNextMs : tuning.king.stringTelegraphMs) * kingPace(e).teleScale) / 1000));
      return clamp01(t / ((e.kind === 'shieldbearer' || e.kind === 'mortarGuard' || e.kind === 'potlid' || e.kind === 'potlidCrew' || e.kind === 'banditGuard' || e.kind === 'barkshield' || e.kind === 'barkElder' || e.kind === 'chieftain' || e.kind === 'banditCaptain' || e.kind === 'thornWarden' ? shieldNumbers(e).telegraphMs : e.kind === 'knight' ? tuning.knight.telegraphMs : e.kind === 'cutter' ? tuning.cutter.telegraphMs : e.kind === 'ghoul' ? tuning.ghoul.telegraphMs : e.kind === 'bandit' ? tuning.bandit.telegraphMs : e.kind === 'thornling' ? tuning.thornling.telegraphMs : e.kind === 'knotling' ? tuning.knotling.telegraphMs : tuning.grunt.telegraphMs) / 1000));
    case 'aim':
      return clamp01(t / ((e.kind === 'skirmisher' ? tuning.skirmisher.aimMs : e.kind === 'slinger' ? tuning.slinger.aimMs : e.kind === 'nestSlinger' ? tuning.nestSlinger.aimMs : e.kind === 'cultist' ? tuning.cultist.aimMs : e.kind === 'banditArcher' ? tuning.banditArcher.aimMs : e.kind === 'briarSpitter' ? tuning.briarSpitter.aimMs : e.kind === 'grubnose' ? tuning.grubnose.aimMs : tuning.archer.aimMs) / 1000));
    case 'slamWindup':
      return e.kind === 'brute' || e.kind === 'ogre' || e.kind === 'mossbackTreant' ? clamp01(t / (heavyNumbers(e).telegraphMs / 1000)) : clamp01(t / ((tuning.warden.slamTelegraphMs / 1000) * wardenScale(e)));
    case 'chargeWindup':
      if (e.kind === 'king') return clamp01(t / ((tuning.king.crownTelegraphMs * kingPace(e).teleScale) / 1000));
      return clamp01(t / ((e.kind === 'knight' ? tuning.knight.chargeTelegraphMs : e.kind === 'banditCaptain' ? tuning.banditCaptain.chargeTelegraphMs : e.kind === 'thornWarden' ? tuning.thornWarden.chargeTelegraphMs : e.kind === 'warPig' ? tuning.warPig.telegraphMs : e.kind === 'rats' ? tuning.rats.telegraphMs : e.kind === 'wolf' ? tuning.wolf.telegraphMs : e.kind === 'tuskedBoar' ? tuning.tuskedBoar.telegraphMs : e.kind === 'grubnose' ? chargeWindupMs(e) : tuning.hound.telegraphMs) / 1000));
    case 'chant':
      if (e.kind === 'king') return clamp01(t / (tuning.king.circlesChannelMs / 1000));
      if (e.kind === 'chanter') return clamp01(t / (tuning.chanter.rebuildMs / 1000));
      if (e.kind === 'crownbearer') return clamp01(t / (tuning.crownbearer.channelMs / 1000));
      if (e.kind === 'stoneSinger') return clamp01(t / (tuning.stoneSinger.channelMs / 1000));
      if (e.kind === 'cantor') return clamp01(t / (tuning.cantor.chantMs / 1000));
      if (e.kind === 'shaman') return clamp01(t / (tuning.shaman.channelMs / 1000));
      if (e.kind === 'hedgeWitch') return clamp01(t / (tuning.hedgeWitch.channelMs / 1000));
      if (e.kind === 'rootedCultist') return clamp01(t / (tuning.rootedCultist.channelMs / 1000));
      if (e.kind === 'packLeader') return clamp01(t / (tuning.packLeader.cryMs / 1000));
      if (e.kind === 'hornblower') return clamp01(t / (tuning.hornblower.hornMs / 1000));
      if (e.kind === 'groveSpeaker') return clamp01(t / (tuning.groveSpeaker.mendMs / 1000));
      if (e.kind === 'chieftain') return clamp01(t / (tuning.chieftain.cryMs / 1000));
      return clamp01(t / (tuning.priest.chantMs / 1000));
    case 'charge':
      return 1;
    case 'sweepWindup':
      if (e.kind === 'king') return clamp01(t / ((tuning.king.sweepTelegraphMs * kingPace(e).teleScale) / 1000));
      return clamp01(t / ((tuning.warden.sweepTelegraphMs / 1000) * wardenScale(e)));
    case 'roar':
      return 1;
    default:
      return 0;
  }
}

/** Keeps one EnemyView per enemy in the sim. */
export class EnemiesView {
  readonly group = new THREE.Group();
  private views = new Map<number, EnemyView>();
  /** Figures built ahead of their kind's arrival (`ready`), taken by the first enemy of that kind. */
  private spares = new Map<EnemyKind, EnemyView>();

  constructor(private palette: Palette) {}

  /**
   * Build a figure of each kind now, for the level's warm-up to draw once (the critic, 19 Dec: the Briar Heart's
   * view, built and first drawn on the frame it entered the snapshot, cost a 300 to 417 ms frame). The first enemy
   * of a kind takes its spare, already built and uploaded; a spare the level no longer wants is disposed.
   */
  ready(kinds: readonly EnemyKind[]): THREE.Object3D[] {
    for (const [kind, v] of this.spares) {
      if (kinds.includes(kind)) continue;
      v.dispose();
      this.spares.delete(kind);
    }
    return kinds.map((kind) => {
      let v = this.spares.get(kind);
      if (!v) {
        v = new EnemyView(kind, this.palette);
        this.spares.set(kind, v);
      }
      return v.root;
    });
  }

  /** The kinds with a figure built and waiting (`ready`). */
  get spareKinds(): EnemyKind[] {
    return [...this.spares.keys()];
  }

  update(prev: EnemyState[], curr: EnemyState[], alpha: number, dt: number, simTime: number): void {
    const prevById = new Map(prev.map((e) => [e.id, e]));
    const alive = new Set<number>();
    for (const e of curr) {
      alive.add(e.id);
      let v = this.views.get(e.id);
      if (!v) {
        v = this.spares.get(e.kind) ?? new EnemyView(e.kind, this.palette);
        this.spares.delete(e.kind);
        this.views.set(e.id, v);
        this.group.add(v.root);
      }
      v.update(prevById.get(e.id) ?? e, e, alpha, dt, simTime);
    }
    for (const [id, v] of this.views) {
      if (alive.has(id)) continue;
      this.group.remove(v.root);
      v.dispose();
      this.views.delete(id);
    }
  }
}
