import * as THREE from 'three';
import { abilityTiming, tuning, type AbilityKind, type Style } from '@hearthgate/shared/config/tuning';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import { BODY, buildArcher, buildKnight, buildMage, buildRogue, buildSkeleton, buildTradesman, type Outfit, type Trade } from './outfits';
import { ARROW_LENGTH, Bow, FORWARD, FROST, Palette, Staff, UP, buildArrow, buildQuiver, buildShield, buildSword, glowMaterial } from './props';
import { buildFamilyWeapon, buildGearShield, dress, outfitParts, undress, weaponMaterial, type Look } from './wardrobe';
import { lookSlots } from '@hearthgate/shared/sim/catalogue';
import { CLASS_STYLE, type HeroClass } from '@hearthgate/shared/sim/classes';

/** Each class's figure (look 3): the knight, ranger and sorceress are the styles' own, the rogue hers. */
const CLASS_FIGURE: Record<HeroClass, Style | 'rogue'> = { ...CLASS_STYLE, rogue: 'rogue' };
import {
  DEG,
  clamp01,
  direction,
  easeOut,
  hermitePose,
  lerpAngle,
  lerpPose,
  pose,
  poseArms,
  poseLegs,
  wrapDeg,
  type UpperPose,
} from './rig';
import { WeaponTrail } from './WeaponTrail';
import { handles, mergeRigidParts, shadowFromLargeParts, skinParts } from './merge';
import { frostStep } from './frost';
import { levelFor, maxLevel } from '@hearthgate/shared/sim/gear';
import { heroHit } from '@hearthgate/shared/sim/talents';

const GLOW_COLORS: Record<Style, number> = { sword: 0xffc35a, bow: 0x9be27a, staff: 0x7fd8ff };
/** Every weapon's glow at the top level (T6: level 50's own cosmetic). */
const GOLD_GLOW = 0xffe27a;

type PoseSet = {
  guard: UpperPose;
  windup: UpperPose[];
  strike: UpperPose[];
  /** Extra airborne arc (m) during each attack's active phase: leaps. */
  hop: number[];
};

const SWORD_GUARD: UpperPose = {
  handYaw: -30,
  handHeight: 0.02,
  handReach: 0.36,
  bladeYaw: -8,
  bladePitch: 58,
  offYaw: 50,
  offHeight: 0.06,
  offReach: 0.3,
  twist: 0,
  lean: 4,
  crouch: 0.03,
  draw: 0,
  spin: 0,
  flip: 0,
  lift: 0,
};

const BOW_GUARD = pose(SWORD_GUARD, {
  handYaw: -28,
  handHeight: 0.06,
  handReach: 0.28,
  bladeYaw: 75,
  bladePitch: 66,
  offYaw: 62,
  offHeight: -0.02,
  offReach: 0.34,
});
// Archer's stance: left shoulder to the target, bow arm straight, string hand anchored at the cheek.
const BOW_AIM = pose(BOW_GUARD, {
  handYaw: -26,
  handHeight: 0.5,
  handReach: 0.11,
  bladeYaw: 38,
  bladePitch: 84,
  offYaw: 35,
  offHeight: 0.42,
  offReach: 0.62,
  twist: -40,
  lean: 2,
  crouch: 0.05,
  draw: 1,
});
const BOW_LOOSE = pose(BOW_AIM, { handYaw: -70, handHeight: 0.52, handReach: 0.16, draw: 0 });

const STAFF_GUARD = pose(SWORD_GUARD, {
  handYaw: -35,
  handHeight: 0.05,
  handReach: 0.3,
  bladeYaw: -10,
  bladePitch: 80,
  offYaw: 40,
  offHeight: 0.02,
  offReach: 0.28,
});

/**
 * Chain keyframes per hero: the pose at the end of each windup and at the end
 * of each active phase (knight) or release (archer, mage). Timings come from
 * tuning. spin/flip are whole-body turns in degrees (negative spin = clockwise
 * from above, negative flip = backflip); lift raises the whole body.
 */
const POSES: Record<Style, PoseSet> = {
  // 1 forehand high-right to low-left, 2 rising backhand, 3 low sweep, 4 full spinning slash, 5 leaping overhead slam.
  sword: {
    guard: SWORD_GUARD,
    windup: [
      pose(SWORD_GUARD, { handYaw: -75, handHeight: 0.62, handReach: 0.24, bladeYaw: -115, bladePitch: 40, offYaw: 40, offHeight: 0.12, offReach: 0.3, twist: -35, lean: 0, crouch: 0.05 }),
      pose(SWORD_GUARD, { handYaw: 40, handHeight: 0.25, handReach: 0.3, bladeYaw: 80, bladePitch: 12, offYaw: 60, offHeight: 0.1, offReach: 0.22, twist: 40, lean: 6, crouch: 0.06 }),
      pose(SWORD_GUARD, { handYaw: 65, handHeight: -0.05, handReach: 0.32, bladeYaw: 40, bladePitch: -6, offYaw: 70, offHeight: 0.15, offReach: 0.2, twist: 60, lean: 16, crouch: 0.16 }),
      pose(SWORD_GUARD, { handYaw: -95, handHeight: 0.1, handReach: 0.3, bladeYaw: -160, bladePitch: 5, offYaw: 75, offHeight: 0.15, offReach: 0.2, twist: 45, lean: 10, crouch: 0.14 }),
      pose(SWORD_GUARD, { handYaw: -15, handHeight: 0.72, handReach: 0.12, bladeYaw: 0, bladePitch: 125, offYaw: 20, offHeight: 0.62, offReach: 0.15, twist: 0, lean: -10, crouch: 0.24 }),
    ],
    strike: [
      pose(SWORD_GUARD, { handYaw: 25, handHeight: 0.0, handReach: 0.42, bladeYaw: 55, bladePitch: -30, offYaw: 55, offHeight: 0.05, offReach: 0.22, twist: 35, lean: 14, crouch: 0.1 }),
      pose(SWORD_GUARD, { handYaw: -80, handHeight: 0.35, handReach: 0.48, bladeYaw: -50, bladePitch: 12, offYaw: 30, offHeight: 0.1, offReach: 0.3, twist: -40, lean: 10, crouch: 0.08 }),
      pose(SWORD_GUARD, { handYaw: -50, handHeight: 0.0, handReach: 0.5, bladeYaw: -35, bladePitch: -6, offYaw: 20, offHeight: 0.15, offReach: 0.35, twist: -65, lean: 16, crouch: 0.14 }),
      pose(SWORD_GUARD, { handYaw: -90, handHeight: 0.12, handReach: 0.52, bladeYaw: -95, bladePitch: 0, offYaw: 80, offHeight: 0.2, offReach: 0.3, twist: -30, lean: 12, crouch: 0.12, spin: -360 }),
      pose(SWORD_GUARD, { handYaw: -5, handHeight: -0.15, handReach: 0.55, bladeYaw: 0, bladePitch: -40, offYaw: 20, offHeight: -0.05, offReach: 0.45, twist: 0, lean: 30, crouch: 0.28 }),
    ],
    hop: [0, 0, 0, 0, 0.9],
  },
  // 1-2 quick shots, 3 deep power draw, 4 spin into a fan of arrows, 5 piercing shot then backflip away.
  bow: {
    guard: BOW_GUARD,
    windup: [
      BOW_AIM,
      BOW_AIM,
      pose(BOW_AIM, { twist: -50, lean: 6, crouch: 0.1, handYaw: -32, handReach: 0.06 }),
      pose(BOW_AIM, { spin: -360, crouch: 0.12, offHeight: 0.36 }),
      pose(BOW_AIM, { twist: -55, lean: 8, crouch: 0.14, handYaw: -34, handReach: 0.05 }),
    ],
    strike: [
      BOW_LOOSE,
      BOW_LOOSE,
      pose(BOW_LOOSE, { twist: -45, lean: 8, crouch: 0.08, handYaw: -85, handReach: 0.2 }),
      pose(BOW_LOOSE, { spin: -360, crouch: 0.1, handYaw: -80 }),
      pose(BOW_LOOSE, { flip: -360, handYaw: -60, offHeight: 0.3, crouch: 0.1 }),
    ],
    hop: [0, 0, 0, 0, 0.75],
  },
  // 1 thrust bolt, 2 cross-body bolt, 3 overhead slam burst, 4 twirl into a nova of bolts, 5 levitate and slam a great burst.
  staff: {
    guard: STAFF_GUARD,
    windup: [
      pose(STAFF_GUARD, { handYaw: -60, handHeight: 0.25, handReach: 0.22, bladeYaw: -160, bladePitch: 55, offYaw: 15, offHeight: 0.35, offReach: 0.42, twist: -20, lean: 0 }),
      pose(STAFF_GUARD, { handYaw: 25, handHeight: 0.32, handReach: 0.3, bladeYaw: 80, bladePitch: 45, offYaw: 50, offHeight: 0.1, offReach: 0.25, twist: 30, lean: 4 }),
      pose(STAFF_GUARD, { handYaw: -15, handHeight: 0.78, handReach: 0.12, bladeYaw: 0, bladePitch: 88, offYaw: 15, offHeight: 0.72, offReach: 0.12, twist: 0, lean: -8, crouch: 0 }),
      pose(STAFF_GUARD, { handYaw: -10, handHeight: 0.6, handReach: 0.28, bladeYaw: -90, bladePitch: 0, offYaw: 20, offHeight: 0.58, offReach: 0.28, lean: -4, crouch: 0, spin: -360, lift: 0.25 }),
      pose(STAFF_GUARD, { handYaw: -10, handHeight: 0.8, handReach: 0.1, bladeYaw: 0, bladePitch: 90, offYaw: 10, offHeight: 0.75, offReach: 0.1, lean: -10, crouch: 0, lift: 0.7 }),
    ],
    strike: [
      pose(STAFF_GUARD, { handYaw: -12, handHeight: 0.32, handReach: 0.5, bladeYaw: 0, bladePitch: 25, offYaw: 55, offHeight: 0.08, offReach: 0.25, twist: 15, lean: 10 }),
      pose(STAFF_GUARD, { handYaw: -40, handHeight: 0.38, handReach: 0.5, bladeYaw: -15, bladePitch: 25, offYaw: 30, offHeight: 0.3, offReach: 0.45, twist: -15, lean: 10 }),
      pose(STAFF_GUARD, { handYaw: -5, handHeight: 0.05, handReach: 0.55, bladeYaw: 0, bladePitch: -15, offYaw: 25, offHeight: 0.05, offReach: 0.45, twist: 0, lean: 24, crouch: 0.2 }),
      pose(STAFF_GUARD, { handYaw: -20, handHeight: 0.05, handReach: 0.3, bladeYaw: 0, bladePitch: 90, offYaw: 30, offHeight: 0.3, offReach: 0.42, lean: 10, crouch: 0.15, spin: -360 }),
      pose(STAFF_GUARD, { handYaw: -5, handHeight: 0.0, handReach: 0.55, bladeYaw: 0, bladePitch: -25, offYaw: 25, offHeight: 0.0, offReach: 0.45, lean: 28, crouch: 0.25 }),
    ],
    hop: [0, 0, 0, 0, 0],
  },
};

/** Arms and weapon pulled in for the dodge roll. */
const TUCK: Partial<UpperPose> = {
  handYaw: -20,
  handHeight: 0.0,
  handReach: 0.22,
  offYaw: 20,
  offHeight: 0.1,
  offReach: 0.22,
  twist: 0,
  lean: 30,
  crouch: 0.3,
  draw: 0,
};

/** Knocked down: on one knee, slumped, weapon lowered. */
const DOWN: Partial<UpperPose> = {
  handYaw: -25,
  handHeight: -0.25,
  handReach: 0.25,
  bladePitch: -40,
  offYaw: 25,
  offHeight: -0.25,
  offReach: 0.25,
  twist: 0,
  lean: 40,
  crouch: 0.42,
  draw: 0,
};

const ROLL_X = new THREE.Vector3(1, 0, 0);

/** Ability keyframes: windup end and active end (the effect fires between them). hop = airborne arc during active. */
const ABILITY_POSES: Record<AbilityKind, { windup: UpperPose; strike: UpperPose; hop: number }> = {
  // Shield first, sword trailing, low and leaning into the dash.
  charge: {
    windup: pose(SWORD_GUARD, { crouch: 0.2, lean: 12, offYaw: 20, offHeight: 0.2, offReach: 0.4, handYaw: -50, bladeYaw: -150, bladePitch: 20 }),
    strike: pose(SWORD_GUARD, { crouch: 0.14, lean: 32, offYaw: 8, offHeight: 0.26, offReach: 0.46, handYaw: -60, handHeight: 0, handReach: 0.3, bladeYaw: -170, bladePitch: 10 }),
    hop: 0,
  },
  // The Rogue's Shadowstep (class abilities): low and coiled, then the blade driven in from behind.
  shadowstep: {
    windup: pose(SWORD_GUARD, { crouch: 0.26, lean: 18, offYaw: 30, offHeight: 0.1, offReach: 0.2, handYaw: -30, bladeYaw: -120, bladePitch: 30 }),
    strike: pose(SWORD_GUARD, { crouch: 0.12, lean: 26, offYaw: 10, offHeight: 0.2, offReach: 0.4, handYaw: 10, handHeight: 0.1, handReach: 0.5, bladeYaw: -10, bladePitch: 0 }),
    hop: 0,
  },
  // The Rogue's Fan of Knives: arms crossed in, then flung wide as the knives leave.
  fanOfKnives: {
    windup: pose(SWORD_GUARD, { crouch: 0.18, twist: 25, offYaw: 40, offHeight: 0.2, offReach: 0.1, handYaw: -40, handReach: 0.1 }),
    strike: pose(SWORD_GUARD, { crouch: 0.06, twist: -20, offYaw: -60, offHeight: 0.3, offReach: 0.5, handYaw: 60, handHeight: 0.3, handReach: 0.5, lean: -4 }),
    hop: 0.1,
  },
  // The shield bash (C4): the off arm drives the shield out, the sword held back.
  bash: {
    windup: pose(SWORD_GUARD, { crouch: 0.16, lean: 6, offYaw: 30, offHeight: 0.24, offReach: 0.2, twist: 20 }),
    strike: pose(SWORD_GUARD, { crouch: 0.1, lean: 22, offYaw: 0, offHeight: 0.3, offReach: 0.62, twist: -15, handYaw: -40 }),
    hop: 0,
  },
  // The tome's ward (C5): the book raised, the wand held high.
  ward: {
    windup: pose(STAFF_GUARD, { crouch: 0.1, offHeight: 0.3, offReach: 0.4, handHeight: 0.4 }),
    strike: pose(STAFF_GUARD, { crouch: 0.06, offHeight: 0.42, offReach: 0.5, handHeight: 0.5, lean: -6 }),
    hop: 0,
  },
  // The buckler's deflect (C5): the small shield snapped up in front.
  deflect: {
    windup: pose(BOW_GUARD, { offYaw: 6, offHeight: 0.3, offReach: 0.44, crouch: 0.12 }),
    strike: pose(BOW_GUARD, { offYaw: 4, offHeight: 0.34, offReach: 0.5, crouch: 0.14, lean: 8 }),
    hop: 0,
  },
  // The parrying dagger's riposte (the builds pass): the off-hand blade brought across in front, the weapon held back to answer.
  riposte: {
    windup: pose(SWORD_GUARD, { offYaw: 20, offHeight: 0.32, offReach: 0.42, crouch: 0.12, twist: 10 }),
    strike: pose(SWORD_GUARD, { offYaw: -10, offHeight: 0.36, offReach: 0.5, crouch: 0.14, lean: 6, twist: -8 }),
    hop: 0,
  },
  // The focus orb's Focus (the builds pass): the orb lifted before the face, the weapon held low.
  focus: {
    windup: pose(STAFF_GUARD, { crouch: 0.08, offHeight: 0.36, offReach: 0.34, handHeight: 0.1 }),
    strike: pose(STAFF_GUARD, { crouch: 0.04, offHeight: 0.48, offReach: 0.42, handHeight: 0.14, lean: -8 }),
    hop: 0,
  },
  // The hand crossbow (C5): the off arm thrown out to aim.
  quickShot: {
    windup: pose(BOW_GUARD, { offYaw: 0, offHeight: 0.36, offReach: 0.5 }),
    strike: pose(BOW_GUARD, { offYaw: 0, offHeight: 0.38, offReach: 0.56, lean: -4 }),
    hop: 0,
  },
  // Coil, then spin with the blade held straight out.
  whirlwind: {
    windup: pose(SWORD_GUARD, { handYaw: -95, handHeight: 0.1, handReach: 0.3, bladeYaw: -160, bladePitch: 5, offYaw: 75, twist: 45, lean: 10, crouch: 0.14 }),
    strike: pose(SWORD_GUARD, { handYaw: -90, handHeight: 0.12, handReach: 0.52, bladeYaw: -95, bladePitch: 0, offYaw: 80, offHeight: 0.2, offReach: 0.3, twist: -20, lean: 10, crouch: 0.12 }),
    hop: 0,
  },
  // Deep draw with the bow canted for a spread, then loose.
  volley: {
    windup: pose(POSES.bow.windup[0], { bladePitch: 62, twist: -45, crouch: 0.1, lean: 4 }),
    strike: pose(POSES.bow.strike[0], { bladePitch: 62, twist: -45, crouch: 0.08 }),
    hop: 0,
  },
  // Snap shot, then backflip away.
  disengage: {
    windup: POSES.bow.windup[0],
    strike: pose(POSES.bow.strike[0], { flip: -360, handYaw: -60, offHeight: 0.3, crouch: 0.1 }),
    hop: 0.6,
  },
  // Staff overhead, then planted hard with a palm to the floor.
  frostRing: {
    windup: POSES.staff.windup[2],
    strike: pose(STAFF_GUARD, { handYaw: -20, handHeight: 0.0, handReach: 0.3, bladeYaw: 0, bladePitch: 90, offYaw: 30, offHeight: -0.2, offReach: 0.42, lean: 26, crouch: 0.28 }),
    hop: 0,
  },
  // A quick crouch; the body vanishes and reappears (see vanish below).
  blink: {
    windup: pose(STAFF_GUARD, { crouch: 0.12, lean: 10 }),
    strike: STAFF_GUARD,
    hop: 0,
  },
};

/**
 * Guard stances: knight behind the raised shield, archer with the bow held
 * across the chest, mage with the staff barred in front.
 */
const GUARD_POSES: Record<Style, UpperPose> = {
  sword: pose(SWORD_GUARD, { offYaw: 4, offHeight: 0.3, offReach: 0.44, handYaw: -55, handHeight: 0.18, handReach: 0.24, bladeYaw: -20, bladePitch: 78, crouch: 0.13, lean: 8, twist: 6 }),
  bow: pose(BOW_GUARD, { offYaw: 6, offHeight: 0.32, offReach: 0.44, bladeYaw: 90, bladePitch: 8, handYaw: -14, handHeight: 0.3, handReach: 0.4, crouch: 0.13, lean: 8, draw: 0 }),
  staff: pose(STAFF_GUARD, { handYaw: -32, handHeight: 0.32, handReach: 0.42, bladeYaw: 88, bladePitch: 12, offYaw: 20, offHeight: 0.34, offReach: 0.44, crouch: 0.13, lean: 8 }),
};

/** The swap flash per weapon on a dressed hero (the slice's figures carry their own). */
/** The slots that dress a figure; a hero wearing none of them keeps their class figure (look 3). */
const ARMOUR = ['head', 'cape', 'body', 'legs', 'hands', 'feet'] as const;

const WEAPON_ACCENTS: Record<Style, number> = { sword: 0xffc35a, bow: 0x9be27a, staff: 0xffd27a };

/** The sword's trail with no specialization: the slice's. */
const SWORD_TRAIL = 0xfff1d6;

/** Guard ward colour per hero. */
const WARD_COLORS: Record<Style, number> = { sword: 0xffe0a0, bow: 0xb8f08a, staff: 0x8fdcff };

/** Height of the roll pivot above the feet. */
const ROLL_PIVOT = 0.85;

const SWAP_FX_LIFE = 0.4;

/**
 * The player's hero: one procedurally animated, IK-driven skeleton dressed as
 * a knight (sword), archer (bow) or mage (staff). Swapping style swaps the
 * character with a flash. Stand-in until rigged models and clips are in
 * assets/; the sim doesn't care either way.
 */
export class HeroView {
  readonly root = new THREE.Group();
  /** Whole-body spin and lift for attacks; the dodge roll and flips pivot inside it. */
  private spinGroup = new THREE.Group();
  private rollPivot = new THREE.Group();
  private rig = new THREE.Group();
  private pelvis = new THREE.Group();
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private outfits: Record<Style, Outfit>;
  private outfit: Outfit;
  /**
   * The hero in what they wear (T5c), built from PlayerState.look and rebuilt when it changes; null
   * for a hero with no look (the slice's figures by style).
   */
  private dressed: Outfit | null = null;
  /**
   * Whether the hero wears anything (a look): then the weapon and shield shown are the worn ones. A
   * hero wearing no armour keeps their weapon's class figure (look 3, `look.classFigures`), so
   * `dressed` is null while this is true.
   */
  private clothed = false;
  /** In the village (look 3): the knight takes his helm off. Set by whoever places the view, each frame or once. */
  bareHeaded = false;
  /** The rogue's figure (look 3), built the first time this hero holds daggers or knives in no armour. */
  private rogue: Outfit | null = null;
  /** The class figure the dressed outfit is drawn over (look 3), or null for the plain clothes. */
  private dressedFor: Style | 'rogue' | null = null;
  /**
   * The hero's class (the classes item, "the look follows the class"): with one, the class picks the
   * figure, not the weapon in hand, so a bare-handed Rogue is still the rogue; absent (a henchman, a
   * hero before the class screen), the weapon picks it as before.
   */
  private heroClass: HeroClass | undefined;
  /** A keeper's trade clothes (look 3), shown in place of every style's figure; no weapon with them. */
  private trade: Outfit | null = null;
  /** A Necromancer's skeleton's figure (sim/summons.ts), built the first time this hero is one. */
  private bones: Outfit | null = null;
  private summoned = false;
  private worn: Look = {};
  private lookKey: string | null = null;
  private readonly palette: Palette;
  /**
   * Each outfit's limbs drawn as skinned meshes (render/merge.ts), and the posed parts they stand for,
   * which stay hidden: showing an outfit shows its skins instead of those parts.
   */
  private skins = new Map<Outfit, { meshes: THREE.SkinnedMesh[]; parts: Set<THREE.Object3D> }>();

  private sword: THREE.Group;
  /** A weapon family's weapon (C5), held instead of the style's own; empty when none. */
  private familyWeapon = new THREE.Group();
  private familyModel: THREE.Group | null = null;
  /** Holds the shield model: the slice's heater, or the worn one. */
  private shield = new THREE.Group();
  private sliceShield: THREE.Group;
  private shieldModel: THREE.Group;
  /** Carried on a dressed archer's back (the slice's archer has one of her own). */
  private quiver: THREE.Group;
  /** The weapons' parts a catalogue material colours, with the slice's materials to go back to. */
  private tintable: { mesh: THREE.Mesh; style: Style; part: 'base' | 'trim'; slice: THREE.Material }[] = [];
  private bow: Bow;
  private nockedArrow: THREE.Group;
  private arrowHead: THREE.MeshStandardMaterial;
  private staff: Staff;
  private swapFx: THREE.Mesh;
  /** A Chilled hero's frost shell (E1d): a pale blue over the whole figure while the slow lasts. */
  private frost: THREE.Mesh;
  private frostLevel = 0;
  /** World-space effects owned by the hero (weapon trails); add to the scene, not to root. */
  readonly effects = new THREE.Group();
  private swordTrail = new WeaponTrail(SWORD_TRAIL);
  private staffTrail = new WeaponTrail(FROST);
  private trailStrength = 0;
  /** Weapon glow overlays (brief: "cosmetic weapon glow"): lit at progression.glowLevel, gold at the top level (T6). */
  private glows: Record<Style, THREE.Mesh>;
  private swapFxAge = SWAP_FX_LIFE;
  /** Faint curved ward in front while guarding; flares on a parry or block. */
  private ward: THREE.Mesh;
  private wardFlash = 0;
  private parryFlick = 0;
  private lastParrySeq = 0;
  private lastBlockSeq = 0;

  private shownStyle: Style | null = null;
  private pose: UpperPose = { ...SWORD_GUARD };
  private attackFrom: UpperPose = { ...SWORD_GUARD };
  private lastAttackSeq = -1;
  private lastAbilitySeq = -1;
  /** 0..1 body scale for Blink's vanish. */
  private vanish = 1;
  private gaitPhase = 0;
  private landCrouch = 0;
  private wasGrounded = true;
  private airWeight = 0;
  /** Eases toward 1 while gliding (the Glide card): the cape spreads out behind like a wing. */
  private glideWeight = 0;
  private castFlash = 0;
  private attackHop = 0;
  /** Glow on a power shot's nocked arrowhead, 0..1. */
  private arrowGlow = 0;
  private time = 0;

  /**
   * `seer`: Keeper Wren, the sorceress's figure dressed as the art's seer (look 3). `trade`: Aldous,
   * Fenn or Marta in their trade's clothes, holding nothing, whatever their style (look 3).
   */
  constructor(palette: Palette, opts: { seer?: boolean; trade?: Trade } = {}) {
    const p = palette;
    this.palette = palette;

    // Hierarchy: root (world) > rollPivot (dodge roll) > rig > pelvis > chest > head.
    this.root.add(this.spinGroup);
    this.spinGroup.add(this.rollPivot);
    this.rollPivot.position.y = ROLL_PIVOT;
    this.rollPivot.add(this.rig);
    this.rig.position.y = -ROLL_PIVOT;
    this.rig.add(this.pelvis);
    this.pelvis.add(this.chest);
    this.chest.position.y = BODY.chestOffset;
    this.chest.add(this.head);
    this.head.position.y = BODY.headHeight;
    // Every head, hair and helm smaller together (look 2), so the figure stands about seven heads tall.
    this.head.scale.setScalar(tuning.look.figureHeadScale);

    // Every outfit hangs on the same joints; only the active one is visible.
    this.outfits = { sword: buildKnight(p), bow: buildArcher(p), staff: buildMage(p, opts.seer) };
    for (const o of Object.values(this.outfits)) this.attach(o);
    this.outfit = this.outfits.sword;
    if (opts.trade && tuning.look.keeperTrades) {
      this.trade = buildTradesman(p, opts.trade);
      this.attach(this.trade);
    }

    // Each hero's weapon; only the active one is shown.
    this.sword = buildSword(p);
    this.sliceShield = this.shieldModel = buildShield(p);
    this.shield.add(this.sliceShield);
    this.quiver = buildQuiver(p);
    this.quiver.position.set(-0.05, 0.02, -0.19);
    this.quiver.rotation.set(-0.2, 0, 0.45);
    this.quiver.visible = false;
    this.chest.add(this.quiver);
    this.staff = new Staff(p);
    this.bow = new Bow(p);
    this.arrowHead = p.make({ color: 0x40444a, emissive: 0xffb347, emissiveIntensity: 0, metalness: 0.6, roughness: 0.4 });
    this.nockedArrow = buildArrow(p, this.arrowHead);
    this.bow.group.add(this.nockedArrow);
    this.chest.add(this.sword, this.shield, this.staff.group, this.bow.group, this.familyWeapon);

    // A catalogue weapon is the slice's, coloured as its material: the blade and the wood in its base, fittings in its trim.
    const [, pommel, guard, blade, tip] = this.sword.children as THREE.Mesh[];
    const tint = (mesh: THREE.Mesh, style: Style, part: 'base' | 'trim') => this.tintable.push({ mesh, style, part, slice: mesh.material as THREE.Material });
    tint(blade, 'sword', 'base');
    tint(tip, 'sword', 'base');
    tint(pommel, 'sword', 'trim');
    tint(guard, 'sword', 'trim');
    tint(this.bow.limbs, 'bow', 'base');
    for (const c of this.bow.caps) tint(c, 'bow', 'trim');
    tint(this.staff.shaft, 'staff', 'base');
    for (const f of this.staff.fittings) tint(f, 'staff', 'trim');

    // Additive copies of each weapon's main mesh, shown at level 5.
    const swordGlow = new THREE.Mesh(blade.geometry, glowMaterial(GLOW_COLORS.sword, 0.55));
    swordGlow.position.copy(blade.position);
    swordGlow.scale.set(1.5, 1.04, 2.5);
    this.sword.add(swordGlow);
    const bowGlow = new THREE.Mesh(this.bow.limbs.geometry, glowMaterial(GLOW_COLORS.bow, 0.6));
    bowGlow.scale.set(1.6, 1.01, 1.6);
    this.bow.group.add(bowGlow);
    const staffGlow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), glowMaterial(GLOW_COLORS.staff, 0.25));
    staffGlow.position.y = this.staff.topY;
    this.staff.group.add(staffGlow);
    this.glows = { sword: swordGlow, bow: bowGlow, staff: staffGlow };
    for (const g of Object.values(this.glows)) g.visible = false;

    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    for (const o of Object.values(this.outfits)) this.slim(o);
    if (this.trade) this.slim(this.trade);

    // Swap flash: a burst of the new hero's colour around the body (no shadow).
    this.swapFx = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), glowMaterial(0xffffff, 0));
    this.swapFx.position.y = 0.9;
    this.swapFx.visible = false;
    this.root.add(this.swapFx);
    // Frost: an additive shell hugging the body, so every outfit and every worn look takes the same tint
    // without touching its materials (they are shared between heroes).
    this.frost = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), glowMaterial(FROST, 0));
    this.frost.position.y = 0.9;
    this.frost.scale.set(0.42, 0.95, 0.42);
    this.frost.castShadow = false;
    this.frost.visible = false;
    this.root.add(this.frost);
    this.effects.add(this.swordTrail.mesh, this.staffTrail.mesh);

    // A slice of a sphere in front of the hero, facing outward.
    const wardGeo = new THREE.SphereGeometry(0.85, 28, 14, Math.PI / 2 - 0.95, 1.9, 0.75, 1.55);
    this.ward = new THREE.Mesh(wardGeo, glowMaterial(0xffffff, 0));
    (this.ward.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    this.ward.position.y = 1.0;
    this.ward.castShadow = false;
    this.ward.visible = false;
    this.root.add(this.ward);
  }

  /**
   * One draw a bone and material, not one a part, as an enemy's figure (render/merge.ts): with three
   * henchmen a room's heroes were about 400 draws, scene and shadow, of the frame's 680 without enemies.
   * Call it once an outfit hangs on the rig and casts its shadows.
   */
  private slim(o: Outfit): void {
    const roots = [o.pelvis, o.chest, o.head];
    if (tuning.look.mergeFigures) {
      const keep = handles(o);
      for (const r of roots) mergeRigidParts(r, keep);
      const limbs = [...Object.values(o.arms), ...Object.values(o.legs)].flatMap((l) => Object.values(l) as THREE.Mesh[]);
      const meshes = skinParts(limbs);
      this.skins.set(o, { meshes, parts: new Set(limbs.filter((m) => !m.visible)) });
      for (const m of meshes) shadowFromLargeParts(m, tuning.look.shadowMinPartM);
    }
    for (const r of roots) shadowFromLargeParts(r, tuning.look.shadowMinPartM);
  }

  /** Show or hide an outfit: its parts, with skinned limbs in place of the parts they draw. */
  private showOutfit(o: Outfit, on: boolean): void {
    const skin = this.skins.get(o);
    for (const part of outfitParts(o)) part.visible = on && !skin?.parts.has(part);
    if (skin) for (const m of skin.meshes) m.visible = on;
  }

  /** Free an outfit's skinned limbs (the rest is undress's). */
  private unskin(o: Outfit): void {
    const skin = this.skins.get(o);
    if (!skin) return;
    for (const m of skin.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
      m.skeleton.dispose();
    }
    this.skins.delete(o);
  }

  /** Hang an outfit's pieces on the rig's joints. */
  private attach(o: Outfit): void {
    this.pelvis.add(o.pelvis);
    this.chest.add(o.chest);
    this.head.add(o.head);
    for (const a of Object.values(o.arms)) this.chest.add(a.upper, a.fore, a.elbow, a.hand);
    for (const l of Object.values(o.legs)) this.rig.add(l.thigh, l.shin, l.knee, l.foot);
  }

  /**
   * Dress the hero in what they wear (T5c), or back in the slice's figures with no look. Rare (a
   * change in the bag, a join), so it builds and frees meshes here rather than in the frame.
   */
  private setLook(look: readonly string[] | undefined, key: string | null, style: Style): void {
    this.lookKey = key;
    if (this.dressed) {
      this.unskin(this.dressed);
      undress(this.dressed);
    }
    this.worn = look ? lookSlots(look) : {};
    this.clothed = !!look;
    // No mannequins (look 3): with nothing worn but a weapon, a shield or a trinket, the hero is their
    // weapon's class figure (sword the knight, bow the ranger, staff the sorceress) holding what they wear.
    const armoured = ARMOUR.some((slot) => this.worn[slot]);
    const dressing = look && (armoured || !tuning.look.classFigures);
    // Look 3: the armour over the class figure slot by slot, a slot with nothing in it the figure's own part.
    const over = dressing && armoured && tuning.look.classFigures && tuning.look.armourOverClass ? this.classOf(style) : null;
    this.dressedFor = over;
    this.dressed = dressing ? dress(this.palette, this.worn, over ? this.buildClass(over) : null) : null;
    if (this.rogueShown() && !this.rogue) {
      this.rogue = buildRogue(this.palette);
      this.attach(this.rogue);
      for (const part of outfitParts(this.rogue))
        part.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = true;
        });
      this.slim(this.rogue);
    }
    if (this.dressed) {
      this.attach(this.dressed);
      this.slim(this.dressed);
    }

    const shield = this.worn.shield;
    if (this.shieldModel !== this.sliceShield)
      this.shieldModel.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    this.shield.remove(this.shieldModel);
    this.shieldModel = this.clothed && shield ? buildGearShield(this.palette, shield) : this.sliceShield;
    this.shield.add(this.shieldModel);

    // A weapon family's own weapon (C5).
    if (this.familyModel) {
      this.familyWeapon.remove(this.familyModel);
      this.familyModel.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      this.familyModel = null;
    }
    const held = this.clothed ? this.worn.weapon : undefined;
    if (held?.shape.family) {
      this.familyModel = buildFamilyWeapon(this.palette, held);
      this.familyWeapon.add(this.familyModel);
    }

    const weapon = this.clothed ? this.worn.weapon : undefined;
    for (const t of this.tintable) t.mesh.material = weapon && weapon.shape.style === t.style ? weaponMaterial(this.palette, weapon.material, t.part) : t.slice;
  }

  /** The class figure a hero's armour is drawn over (look 3): the rogue for daggers or knives, else the style's. */
  private classOf(style: Style): Style | 'rogue' {
    if (this.heroClass) return CLASS_FIGURE[this.heroClass];
    const family = this.clothed ? this.worn.weapon?.shape.family : undefined;
    return family === 'daggers' || family === 'knives' ? 'rogue' : style;
  }

  private buildClass(c: Style | 'rogue'): Outfit {
    const p = this.palette;
    return c === 'rogue' ? buildRogue(p) : c === 'bow' ? buildArcher(p) : c === 'staff' ? buildMage(p) : buildKnight(p);
  }

  /** Daggers or knives in hand and no armour: the rogue's figure (look 3). */
  private rogueShown(): boolean {
    if (this.heroClass) return this.clothed && !this.dressed && this.heroClass === 'rogue';
    const family = this.clothed && !this.dressed ? this.worn.weapon?.shape.family : undefined;
    return family === 'daggers' || family === 'knives';
  }

  /** Show one hero's outfit and weapons, hide the others. */
  private showStyle(style: Style): void {
    const bones = this.summoned ? this.bones : null;
    const dressed = bones ? null : this.dressed;
    const clothed = !bones && this.clothed;
    const rogue = !bones && this.rogueShown() ? this.rogue : null;
    const trade = !bones && !dressed && !rogue ? this.trade : null;
    // A class's own figure whatever is in hand (a bare-handed Sorceress is still the sorceress).
    const figure = this.heroClass && this.heroClass !== 'rogue' ? CLASS_STYLE[this.heroClass] : style;
    for (const [s, o] of Object.entries(this.outfits) as [Style, Outfit][]) {
      this.showOutfit(o, !dressed && !bones && !rogue && !trade && s === figure);
    }
    if (this.dressed) this.showOutfit(this.dressed, !bones);
    if (this.rogue) this.showOutfit(this.rogue, !!rogue);
    if (this.trade) this.showOutfit(this.trade, !!trade);
    if (this.bones) this.showOutfit(this.bones, !!bones);
    this.outfit = bones ?? dressed ?? rogue ?? trade ?? this.outfits[figure];
    // A dressed hero holds only the weapon they wear: with none in hand they fight bare-handed.
    const family = clothed ? this.worn.weapon?.shape.family : undefined;
    const held = (s: Style) => style === s && !trade && !family && (!clothed || this.worn.weapon?.shape.style === s);
    this.sword.visible = held('sword');
    this.bow.group.visible = held('bow');
    this.staff.group.visible = held('staff');
    this.familyWeapon.visible = !!family && this.worn.weapon?.shape.style === style;
    this.quiver.visible = !!dressed && style === 'bow';
    // A skeleton fights with a bare blade.
    this.shield.visible = bones || trade ? false : clothed ? !!this.worn.shield : style === 'sword';
    if (clothed && (style !== 'sword' || this.worn.weapon?.shape.twoHanded) && !(this.worn.weapon && !this.worn.weapon.shape.twoHanded)) {
      // A two-handed weapon (bow, staff, warhammer) leaves the off-hand slung on the back (T5b, C4).
      this.shield.position.set(0, 0.2, -0.23);
      this.shield.rotation.set(0, Math.PI, 0);
    }
    if (this.shownStyle !== null) {
      this.swapFxAge = 0;
      (this.swapFx.material as THREE.MeshBasicMaterial).color.setHex(dressed ? WEAPON_ACCENTS[style] : this.outfit.accent);
    }
    this.shownStyle = style;
  }

  update(prev: PlayerState, curr: PlayerState, alpha: number, dt: number): void {
    const anim = tuning.heroAnim;
    this.time += dt;
    for (const helm of [this.outfits.sword.helm, this.dressed?.helm]) {
      if (!helm) continue;
      const off = this.bareHeaded && tuning.look.helmOffInVillage;
      helm.on.visible = !off;
      helm.off.visible = off;
    }
    const lookKey = curr.look ? curr.look.join(',') : null;
    // A dressed hero's class follows the style in hand (a weapon set swapped with the same look worn).
    const reclass = curr.heroClass !== this.heroClass;
    this.heroClass = curr.heroClass;
    const relook = reclass || lookKey !== this.lookKey || (this.dressedFor !== null && this.classOf(curr.style) !== this.dressedFor);
    if (relook) this.setLook(curr.look, lookKey, curr.style);
    const summoned = !!curr.summon;
    if (summoned && !this.bones) {
      this.bones = buildSkeleton(this.palette);
      this.attach(this.bones);
      for (const part of outfitParts(this.bones))
        part.traverse((o) => {
          if (o instanceof THREE.Mesh) o.castShadow = true;
        });
      this.slim(this.bones);
    }
    const resummon = summoned !== this.summoned;
    this.summoned = summoned;
    if (relook || resummon || curr.style !== this.shownStyle) this.showStyle(curr.style);
    for (const [s, g] of Object.entries(this.glows) as [Style, THREE.Mesh][]) {
      const level = levelFor(curr.xp[s]);
      g.visible = level >= tuning.progression.glowLevel;
      const m = g.material as THREE.MeshBasicMaterial;
      m.color.setHex(level >= maxLevel() ? GOLD_GLOW : GLOW_COLORS[s]);
      m.opacity = (s === 'staff' ? 0.25 : 0.5) * (0.75 + 0.25 * Math.sin(this.time * 4));
    }

    // Root transform, interpolated between sim ticks.
    this.root.position.set(
      prev.x + (curr.x - prev.x) * alpha,
      prev.y + (curr.y - prev.y) * alpha,
      prev.z + (curr.z - prev.z) * alpha,
    );
    const yaw = lerpAngle(prev.yaw, curr.yaw, alpha);
    this.root.rotation.y = yaw;

    // Velocity in body space, so walking while shooting strafes instead of moonwalking.
    const vx = curr.mode === 'dodge' ? 0 : curr.vx;
    const vz = curr.mode === 'dodge' ? 0 : curr.vz;
    const speed = Math.hypot(vx, vz);
    const localFwd = vx * Math.sin(yaw) + vz * Math.cos(yaw);
    const localSide = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    const gaitDir = speed > 0.05 ? { x: localSide / speed, z: localFwd / speed } : { x: 0, z: 1 };
    const mv = tuning.movement;
    const speedFrac = Math.min(1, speed / mv.runSpeed);
    const sprintFrac = Math.min(1, Math.max(0, (speed - mv.runSpeed) / Math.max(0.1, mv.sprintSpeed - mv.runSpeed)));
    const blend = 1 - Math.exp(-anim.blendRate * dt);

    // Gait phase: one cycle per stride; stride shortens when walking.
    const stride = anim.strideLength * (0.55 + 0.45 * speedFrac) * (1 + (anim.sprintStrideScale - 1) * sprintFrac);
    if (curr.grounded) this.gaitPhase += ((2 * Math.PI * speed) / stride) * dt;
    const stepAmp = Math.min(0.42, stride / (2 * Math.PI)) * Math.min(1, speed / 0.5);

    // Landing crouch and air blend.
    if (curr.grounded && !this.wasGrounded) this.landCrouch = anim.landCrouch;
    this.wasGrounded = curr.grounded;
    this.landCrouch *= Math.exp(-10 * dt);
    this.airWeight += ((curr.grounded ? 0 : 1) - this.airWeight) * blend;
    this.glideWeight += ((curr.gliding ? 1 : 0) - this.glideWeight) * blend;

    // --- Upper body ---
    const poses = POSES[curr.style];
    const loco = this.locomotionPose(poses.guard, speedFrac * Math.max(0, gaitDir.z), sprintFrac);
    let dodgeU = 0;
    if (curr.mode === 'attack') {
      const same = prev.mode === 'attack' && prev.attackSeq === curr.attackSeq;
      const t = same ? prev.attackTime + (curr.attackTime - prev.attackTime) * alpha : curr.attackTime;
      if (curr.attackSeq !== this.lastAttackSeq) {
        // New attack: blend from wherever the body is right now (guard, or the last strike when chaining).
        this.attackFrom = { ...this.pose, spin: wrapDeg(this.pose.spin), flip: wrapDeg(this.pose.flip) };
        this.lastAttackSeq = curr.attackSeq;
      }
      this.attackPose(curr, t, loco, this.pose);
      if (curr.attackFired && !prev.attackFired) this.castFlash = 1;
    } else if (curr.mode === 'ability') {
      const same = prev.mode === 'ability' && prev.abilitySeq === curr.abilitySeq;
      const t = same ? prev.abilityTime + (curr.abilityTime - prev.abilityTime) * alpha : curr.abilityTime;
      if (curr.abilitySeq !== this.lastAbilitySeq) {
        this.attackFrom = { ...this.pose, spin: wrapDeg(this.pose.spin), flip: wrapDeg(this.pose.flip) };
        this.lastAbilitySeq = curr.abilitySeq;
      }
      this.abilityPose(curr, t, loco, this.pose);
      if (curr.abilityFired && !prev.abilityFired) this.castFlash = 1;
    } else {
      this.vanish = 1;
      this.attackHop = 0;
      this.arrowGlow = 0;
      this.trailStrength = 0;
      this.pose.spin = wrapDeg(this.pose.spin);
      this.pose.flip = wrapDeg(this.pose.flip);
      let target = loco;
      if (curr.mode === 'down') target = pose(loco, DOWN);
      // Knocked back by a heavy hit: recoil, arms up.
      if (curr.mode === 'hurt') target = pose(loco, { lean: -20, crouch: 0.14, handHeight: loco.handHeight + 0.12, offHeight: loco.offHeight + 0.12, twist: 12 });
      if (curr.mode === 'dodge') {
        const t = prev.mode === 'dodge' ? prev.dodgeTime + (curr.dodgeTime - prev.dodgeTime) * alpha : curr.dodgeTime;
        dodgeU = clamp01(t / (tuning.dodge.durationMs / 1000));
        // A backstep is a crouched hop back, guard kept up; a roll tucks in.
        const shape = curr.dodgeBackstep ? pose(loco, { lean: -10, crouch: 0.16 }) : pose(loco, TUCK);
        target = lerpPose(loco, shape, Math.sin(dodgeU * Math.PI), { ...loco });
      }
      if (curr.mode === 'guard') {
        // Snap up quickly, with a shove forward on a parry.
        const g = GUARD_POSES[curr.style];
        target = pose(g, { offReach: g.offReach + this.parryFlick * 0.12, handReach: g.handReach + this.parryFlick * 0.08, lean: g.lean + this.parryFlick * 8 });
      }
      if (this.airWeight > 0.01) {
        const air = pose(target, { handHeight: target.handHeight + 0.12, offHeight: target.offHeight + 0.12, lean: target.lean - 4 });
        target = lerpPose(target, air, this.airWeight, { ...target });
      }
      lerpPose(this.pose, target, curr.mode === 'guard' ? 1 - Math.exp(-28 * dt) : blend, this.pose);
    }
    this.updateWard(curr, dt);
    const p = this.pose;
    this.castFlash *= Math.exp(-6 * dt);

    // Dodge roll and attack flips around the pivot; attack spins and leaps move the whole body.
    // The roll tumbles toward the dodge direction in body space (forward, back or sideways).
    const flip = new THREE.Quaternion().setFromAxisAngle(ROLL_X, p.flip * DEG);
    if (curr.mode === 'dodge' && curr.dodgeBackstep) {
      this.rollPivot.quaternion.copy(flip);
    } else if (curr.mode === 'dodge') {
      const lx = curr.dodgeDirX * Math.cos(yaw) - curr.dodgeDirZ * Math.sin(yaw);
      const lz = curr.dodgeDirX * Math.sin(yaw) + curr.dodgeDirZ * Math.cos(yaw);
      const axis = new THREE.Vector3(lz, 0, -lx).normalize();
      this.rollPivot.quaternion.setFromAxisAngle(axis, easeOut(dodgeU) * Math.PI * 2).multiply(flip);
    } else {
      this.rollPivot.quaternion.copy(flip);
    }
    this.spinGroup.rotation.y = p.spin * DEG;
    const backHop = curr.mode === 'dodge' && curr.dodgeBackstep ? Math.sin(dodgeU * Math.PI) * 0.16 : 0;
    this.spinGroup.position.y = p.lift + this.attackHop + backHop;

    // Hips and chest.
    const bob = anim.bobHeight * speedFrac * (Math.abs(Math.cos(this.gaitPhase)) - 0.5);
    this.pelvis.position.y = BODY.hipHeight - p.crouch - this.landCrouch + bob;
    this.pelvis.rotation.set(p.lean * 0.4 * DEG, p.twist * 0.3 * DEG, 0);
    this.chest.rotation.set(p.lean * 0.6 * DEG, p.twist * 0.7 * DEG, 0);
    this.head.rotation.set(-p.lean * 0.5 * DEG, -p.twist * 0.45 * DEG, 0);
    // Positive X swings the hem backward, away from the body.
    const cape = this.outfit.cape;
    if (cape) {
      cape.rotation.x = 0.08 + speedFrac * 0.55 + this.airWeight * 0.4 + this.glideWeight * 0.7 + Math.sin(this.time * (2.1 + this.glideWeight * 9)) * (0.03 + this.glideWeight * 0.05);
      // Spread wider than it hangs (its build scale is the look's `capeScale`).
      cape.scale.x = tuning.look.capeScale * (1 + this.glideWeight * 0.6);
    }
    // Robe skirt reaches the floor whatever the crouch, and trails the stride a little.
    const skirt = this.outfit.skirt;
    if (skirt) {
      skirt.scale.y = Math.max(0.3, this.pelvis.position.y - 0.04);
      skirt.rotation.set(
        -0.18 * speedFrac * gaitDir.z,
        0,
        0.18 * speedFrac * gaitDir.x + Math.sin(this.gaitPhase) * 0.04 * speedFrac,
      );
    }

    // Swap flash.
    if (this.swapFxAge < SWAP_FX_LIFE) {
      this.swapFxAge += dt;
      const u = Math.min(1, this.swapFxAge / SWAP_FX_LIFE);
      this.swapFx.visible = true;
      this.swapFx.scale.set(0.5 + u * 0.7, 0.9 + u * 0.9, 0.5 + u * 0.7);
      (this.swapFx.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - u) * (1 - u);
      this.rig.scale.setScalar((1 - 0.1 * Math.sin(u * Math.PI)) * this.vanish);
    } else {
      this.swapFx.visible = false;
      this.rig.scale.setScalar(this.vanish);
    }

    // Frost, from the snapshot's (or prediction's) Chill: it fades with the slow, never outlasting it.
    this.frostLevel = frostStep(this.frostLevel, curr.chill, tuning.look.chillTint, tuning.look.chillTintFadeS, dt);
    this.frost.visible = this.frostLevel > 0.005;
    if (this.frost.visible) (this.frost.material as THREE.MeshBasicMaterial).opacity = this.frostLevel * (0.85 + 0.15 * Math.sin(this.time * 5));

    this.poseArms(p, curr);
    poseLegs(this.pelvis, this.outfit.legs, BODY, {
      phase: this.gaitPhase,
      stepAmp,
      stepHeight: anim.stepHeight,
      dir: gaitDir,
      still: 1 - speedFrac,
      widen: Math.min(1, p.crouch / 0.15),
      tuck: Math.max(curr.mode === 'dodge' ? Math.sin(dodgeU * Math.PI) : 0, this.airWeight * 0.6),
    });

    // Weapon trails sample the weapon edge in world space.
    this.root.updateMatrixWorld(true);
    const swordOn = curr.style === 'sword' ? this.trailStrength : 0;
    this.swordTrail.setColor(SWORD_TRAIL);
    this.swordTrail.push(this.sword.localToWorld(new THREE.Vector3(0, 0.3, 0)), this.sword.localToWorld(new THREE.Vector3(0, 0.98, 0)), this.time, swordOn);
    const staffOn = curr.style === 'staff' ? this.trailStrength : 0;
    this.staffTrail.push(
      this.staff.group.localToWorld(new THREE.Vector3(0, this.staff.topY - 0.12, 0)),
      this.staff.group.localToWorld(new THREE.Vector3(0, this.staff.topY + 0.1, 0)),
      this.time,
      staffOn,
    );
  }

  /** The style's guard, with arm swing and counter-twist while moving, and a little breathing. */
  private locomotionPose(guard: UpperPose, runFrac: number, sprintFrac: number): UpperPose {
    const anim = tuning.heroAnim;
    const s = Math.sin(this.gaitPhase);
    const swing = anim.armSwing * runFrac;
    const breathe = Math.sin(this.time * 2.2) * 0.012 * (1 - runFrac);
    return {
      ...guard,
      handYaw: guard.handYaw - 8 * runFrac + s * 18 * swing,
      handHeight: guard.handHeight + breathe - 0.04 * runFrac,
      handReach: guard.handReach + s * 0.08 * swing,
      bladePitch: guard.bladePitch + 15 * runFrac,
      offYaw: guard.offYaw - s * 14 * swing,
      offHeight: guard.offHeight + breathe,
      twist: -s * 10 * runFrac,
      lean: guard.lean + anim.runLeanDeg * runFrac + anim.sprintLeanDeg * sprintFrac,
    };
  }

  /**
   * Windup -> strike/release -> recover, timed by the attack's phases and
   * flowing through the key poses (tuning.heroAnim.attackFlow).
   */
  private attackPose(p: PlayerState, t: number, recoverTo: UpperPose, out: UpperPose): void {
    const hit = heroHit(p, p.attackHit);
    const set = POSES[p.style];
    const strike = set.strike[p.attackHit];
    // Recover to the guard without unwinding a spin or flip: 360 is the same as 0.
    const recover = { ...recoverTo, spin: 360 * Math.round(strike.spin / 360), flip: 360 * Math.round(strike.flip / 360) };
    const t1 = hit.windup;
    const t2 = t1 + hit.active;
    const t3 = t2 + hit.recovery;
    hermitePose([this.attackFrom, set.windup[p.attackHit], strike, recover], [0, t1, t2, t3], t, tuning.heroAnim.attackFlow, out);

    // Leaps arc up and land as the active phase ends.
    const u = clamp01((t - t1) / hit.active);
    this.attackHop = set.hop[p.attackHit] * Math.sin(Math.PI * u) * (t < t2 ? 1 : 0);
    // Weapon trails emit from late windup to just after the active phase.
    // Flow (C2) runs the trail hotter, a step a tier.
    this.trailStrength = t > t1 * 0.7 && t < t2 + 0.05 ? (hit.heavy ? 1 : 0.75) : 0;
    // Power and piercing shots glow as they draw.
    this.arrowGlow = p.style === 'bow' && (p.attackHit === 2 || p.attackHit === 4) && !p.attackFired ? clamp01(t / t1) : 0;
  }

  /** The guard ward: faint while guarding (brighter in the parry window), flaring on parries and blocks. */
  private updateWard(p: PlayerState, dt: number): void {
    if (p.parrySeq !== this.lastParrySeq) {
      this.lastParrySeq = p.parrySeq;
      this.wardFlash = 1;
      this.parryFlick = 1;
    }
    if (p.blockSeq !== this.lastBlockSeq) {
      this.lastBlockSeq = p.blockSeq;
      this.wardFlash = Math.max(this.wardFlash, 0.5);
    }
    this.wardFlash *= Math.exp(-7 * dt);
    this.parryFlick *= Math.exp(-9 * dt);
    const guarding = p.mode === 'guard';
    const parryWindow = guarding && p.parryOpen && p.guardTime * 1000 <= tuning.guard.parryWindowMs;
    const opacity = (guarding ? (parryWindow ? 0.22 : 0.08) : 0) + this.wardFlash * 0.55;
    const mat = this.ward.material as THREE.MeshBasicMaterial;
    mat.color.setHex(this.wardFlash > 0.6 ? 0xfff4c8 : WARD_COLORS[p.style]);
    mat.opacity = opacity;
    this.ward.visible = opacity > 0.01;
    this.ward.scale.setScalar(1 + this.wardFlash * 0.15);
  }

  /** Ability: windup -> effect/active -> recover, with the special motions (spin, flip, vanish). */
  private abilityPose(p: PlayerState, t: number, recoverTo: UpperPose, out: UpperPose): void {
    const kind = p.ability;
    const tm = abilityTiming(kind);
    const keys = ABILITY_POSES[kind];
    const strike = { ...keys.strike };
    const active = Math.max(0.08, tm.active);
    if (kind === 'whirlwind') {
      // Whole turns over the active phase, so it ends facing the way it started.
      strike.spin = -360 * Math.max(1, Math.round(tuning.abilities.whirlwindSpinsPerSec * tm.active));
    }
    const recover = { ...recoverTo, spin: strike.spin, flip: strike.flip };
    const t1 = tm.windup;
    const t2 = t1 + active;
    const t3 = t2 + tm.recovery;
    if (kind === 'whirlwind' && t > t1 && t < t2) {
      // Constant-speed spin while active, not eased.
      Object.assign(out, strike);
      out.spin = strike.spin * ((t - t1) / active);
    } else {
      hermitePose([this.attackFrom, keys.windup, strike, recover], [0, t1, t2, t3], t, 0.4, out);
    }
    const u = clamp01((t - t1) / active);
    this.attackHop = keys.hop * Math.sin(Math.PI * u) * (t < t2 ? 1 : 0);
    // Blink: shrink to nothing at the jump and pop back out.
    this.vanish = kind === 'blink' ? clamp01(Math.abs(t - t1) / 0.07) : 1;
    // Trails on the moves that sweep the weapon.
    const sweeping = kind === 'charge' || kind === 'whirlwind' || kind === 'frostRing';
    this.trailStrength = sweeping && t > t1 * 0.6 && t < t2 + 0.05 ? 1 : 0;
    this.arrowGlow = kind === 'volley' && !p.abilityFired ? clamp01(t / t1) : 0;
  }

  private poseArms(p: UpperPose, state: PlayerState): void {
    const style = state.style;
    const { hand, offHand } = poseArms(p, BODY, this.outfit.arms);

    const weaponDir = direction(p.bladeYaw, p.bladePitch);

    // A weapon family (C5) in the right hand along the weapon's line; a crossbow points along the aim.
    if (this.familyWeapon.visible) {
      this.familyWeapon.position.copy(hand);
      const along = this.worn.weapon?.shape.family === 'crossbow' ? direction(p.offYaw, 0) : weaponDir;
      this.familyWeapon.quaternion.setFromUnitVectors(UP, along);
    }
    // A one-handed weapon's off-hand in the left hand, whatever the style (C4, C5).
    const oneHanded = this.clothed && !!this.worn.weapon && !this.worn.weapon.shape.twoHanded;
    if (oneHanded && style !== 'sword') {
      this.shield.position.copy(offHand).addScaledVector(direction(p.offYaw, 0), 0.06);
      this.shield.rotation.set(0, p.offYaw * DEG * 0.8, 0);
    }

    // Knight: sword in the right hand, shield on the left arm.
    if (style === 'sword') {
      this.sword.position.copy(hand);
      this.sword.quaternion.setFromUnitVectors(UP, weaponDir);
      this.shield.position.copy(offHand).addScaledVector(direction(p.offYaw, 0), 0.06);
      this.shield.rotation.set(0, p.offYaw * DEG * 0.8, 0);
    }

    // Mage: staff in the right hand.
    if (style === 'staff') {
      this.staff.group.position.copy(hand);
      this.staff.group.quaternion.setFromUnitVectors(UP, weaponDir);
      const charging = (state.mode === 'attack' && !state.attackFired) || (state.mode === 'ability' && !state.abilityFired);
      // A burning orb flickers (look 3): two sines out of step, so it never settles into a beat.
      const flicker = this.staff.burning ? 0.35 * Math.sin(this.time * 13) + 0.2 * Math.sin(this.time * 7.3) : 0;
      const target = 2.2 + flicker + (charging ? 2.5 : 0) + this.castFlash * 6;
      this.staff.crystal.emissiveIntensity += (target - this.staff.crystal.emissiveIntensity) * 0.3;
    }

    // Archer: bow in the left hand, limbs along the weapon direction, belly toward the off-hand yaw.
    if (style === 'bow') {
      const y = weaponDir;
      const z = direction(p.offYaw, 0);
      z.addScaledVector(y, -z.dot(y)).normalize();
      const x = new THREE.Vector3().crossVectors(y, z);
      this.bow.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      this.bow.group.position.copy(offHand);

      // String follows the right hand by the draw amount; arrow nocked while drawing.
      const handInBow = hand.clone().sub(offHand).applyQuaternion(this.bow.group.quaternion.clone().invert());
      const rest = this.bow.restNock();
      const nock = rest.clone().lerp(handInBow, clamp01(p.draw));
      this.bow.setNock(nock);
      const drawing = (state.mode === 'attack' && !state.attackFired) || (state.mode === 'ability' && !state.abilityFired);
      const nocked = drawing && p.draw > 0.15;
      this.nockedArrow.visible = nocked;
      if (nocked) {
        const aim = new THREE.Vector3(0, 0, 0.04).sub(nock).normalize();
        this.nockedArrow.position.copy(nock).addScaledVector(aim, ARROW_LENGTH);
        this.nockedArrow.quaternion.setFromUnitVectors(FORWARD, aim);
        this.arrowHead.emissiveIntensity = this.arrowGlow * 4;
      }
    }
  }
}

