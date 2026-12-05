import { tuning } from '@hearthgate/shared/config/tuning';
import * as THREE from 'three';
import { Palette, buildQuiver, glowMaterial, segmentGeo } from './props';

/**
 * The three heroes share one skeleton (proportions below) and one set of
 * procedural animations; each style dresses it differently. Built from
 * primitives until real models land in assets/.
 */
// About seven heads tall (the look note's item 2): longer thighs and shins under a higher hip, and the
// head (scaled down at its joint, `look.figureHeadScale`) set a little higher, on a neck.
export const BODY: Dims = {
  hipHeight: 1.03,
  chestOffset: 0.12,
  headHeight: 0.6,
  shoulder: { x: 0.19, y: 0.4 },
  upperArm: 0.31,
  forearm: 0.29,
  hipJoint: { x: 0.11, y: -0.04 },
  thigh: 0.48,
  shin: 0.46,
  ankleHeight: 0.08,
  footSpacing: 0.13,
};

import type { Arm, Dims, Leg } from './rig';

/** One hero's look. Each group is parented to the matching rig joint; limbs are posed by IK. */
export interface Outfit {
  pelvis: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  arms: Record<'R' | 'L', Arm>;
  legs: Record<'R' | 'L', Leg>;
  /** Cloak or cape hanging from the shoulders (pivot at its top edge); swings with speed. */
  cape: THREE.Mesh | null;
  /** Long robe skirt (pivot at the waist); stretched to the floor and swayed by the hero view. */
  skirt: THREE.Mesh | null;
  /** The knight's (look 3): his helm on in a dungeon, his bare head in the village; the view shows one. */
  helm?: { on: THREE.Group; off: THREE.Group };
  /** Colour of the swap flash when this hero appears. */
  accent: number;
}

export function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

export function arms(make: () => Arm): Record<'R' | 'L', Arm> {
  return { R: make(), L: make() };
}

export function legs(make: () => Leg): Record<'R' | 'L', Leg> {
  return { R: make(), L: make() };
}

/** Breastplate-style torso: tapered, flattened front to back. */
/** Shoulders narrower than the slice's boxes (look 2), in step with `BODY.shoulder.x`: every torso's top. */
const SHOULDER_NARROW = 0.9;

export function torso(m: THREE.Material, top = 0.21, bottom = 0.17): THREE.Mesh {
  const t = mesh(new THREE.CylinderGeometry(top * SHOULDER_NARROW, bottom, 0.44, 14), m, 0, 0.2, 0);
  t.scale.z = 0.75;
  return t;
}

export function shoulderCaps(group: THREE.Group, m: THREE.Material, radius = 0.11, scaleY = 0.8): void {
  for (const side of [-1, 1]) {
    const cap = mesh(
      new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      m,
      side * (BODY.shoulder.x + 0.01),
      BODY.shoulder.y - 0.01,
      0,
    );
    cap.rotation.z = -side * 0.35;
    cap.scale.set(1, scaleY, 1.1);
    group.add(cap);
  }
}

/**
 * A great helm's front. Look 2: a visor plate standing proud of the helm, a slit across it either side
 * of a centre bar, the dark of the face behind, and breaths below on the right; in the helm's own
 * material and the slit's, so a merged figure draws no more. Off (`look.visorPlate`): the slice's T.
 */
export function visor(head: THREE.Group, helm: THREE.Material, p: Palette): void {
  if (!tuning.look.visorPlate) {
    head.add(
      mesh(new THREE.BoxGeometry(0.19, 0.025, 0.03), p.slit, 0, 0.03, 0.112),
      mesh(new THREE.BoxGeometry(0.025, 0.11, 0.03), p.slit, 0, -0.03, 0.115),
    );
    return;
  }
  // The plate: the front half of a ring a little wider than the helm, from the chin to the brow.
  const plate = mesh(new THREE.CylinderGeometry(0.133, 0.128, 0.17, 14, 1, false, -Math.PI / 2, Math.PI), helm, 0, -0.005, 0.004);
  // A ridge down its middle, the bar the slit breaks at.
  const ridge = mesh(new THREE.BoxGeometry(0.022, 0.17, 0.02), helm, 0, -0.005, 0.135);
  head.add(plate, ridge);
  for (const side of [-1, 1]) {
    const slit = mesh(new THREE.BoxGeometry(0.075, 0.022, 0.03), p.slit, side * 0.052, 0.035, 0.122);
    slit.rotation.y = side * 0.38;
    head.add(slit);
  }
  for (let i = 0; i < 3; i++) head.add(mesh(new THREE.BoxGeometry(0.03, 0.009, 0.03), p.slit, 0.052, -0.02 - i * 0.022, 0.124));
}

export function capeCard(m: THREE.Material, width: number, length: number, z: number): THREE.Mesh {
  const card = mesh(new THREE.PlaneGeometry(width, length, 1, 4).translate(0, -length / 2, 0), m, 0, 0.44, z);
  // Half the figure (the look note's item 2): grown from its top edge, so it still hangs from the
  // shoulders and swings as before, and what is sewn on it (the knight's cross) grows with it.
  const k = tuning.look.capeScale;
  card.scale.set(k, k, 1);
  return card;
}

/** Sword and shield: plate, cream tabard with a blue cross, blue cape with a gold cross, blue great helm (concept art). */
export function buildKnight(p: Palette): Outfit {
  const pelvis = new THREE.Group();
  pelvis.add(
    mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.34, 12), p.tabard, 0, -0.14, 0),
    mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 12), p.leather, 0, 0.03, 0),
    mesh(new THREE.BoxGeometry(0.07, 0.06, 0.03), p.gold, 0, 0.03, 0.17),
  );

  const chest = new THREE.Group();
  const tabardFront = mesh(new THREE.BoxGeometry(0.26, 0.36, 0.02), p.tabard, 0, 0.17, 0.135);
  const crossV = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.01), p.royal, 0, 0.19, 0.15);
  const crossH = mesh(new THREE.BoxGeometry(0.14, 0.04, 0.01), p.royal, 0, 0.23, 0.15);
  tabardFront.rotation.x = crossV.rotation.x = crossH.rotation.x = -0.08;
  chest.add(
    torso(p.steel),
    tabardFront,
    crossV,
    crossH,
    mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.1, 12), p.darkSteel, 0, 0.47, 0),
  );
  shoulderCaps(chest, p.steel);
  const cape = capeCard(tuning.look.capeCloth ? p.capeKnight : p.cape, 0.4, 0.82, -0.16);
  // Gold cross on the back of the cape (the cape's outer face looks along -Z).
  cape.add(
    mesh(new THREE.BoxGeometry(0.045, 0.4, 0.004), p.gold, 0, -0.32, -0.006),
    mesh(new THREE.BoxGeometry(0.22, 0.045, 0.004), p.gold, 0, -0.24, -0.006),
  );
  chest.add(cape);

  const head = new THREE.Group();
  const on = new THREE.Group();
  on.add(
    mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.25, 14), p.helm),
    mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), p.helm, 0, 0.125, 0),
    mesh(new THREE.CylinderGeometry(0.127, 0.127, 0.03, 14), p.gold, 0, -0.1, 0),
    mesh(new THREE.BoxGeometry(0.02, 0.2, 0.23), p.gold, 0, 0.13, 0.0),
  );
  visor(on, p.helm, p);
  // Look 3: helm off in the village, the cover's knight, dark hair cropped short over a drawn face with
  // a dark beard; a separate group, so only the one shown draws.
  const off = new THREE.Group();
  const drawn = tuning.look.faceTextures;
  const face = mesh(new THREE.SphereGeometry(0.105, 14, 10), drawn ? p.faceKnight : p.skin, 0, -0.01, 0.012);
  face.scale.set(0.95, 1.1, 0.95);
  const hair = mesh(new THREE.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), p.hairDark, 0, 0.01, -0.012);
  hair.scale.set(1, 1.05, 1.08);
  hair.rotation.x = -0.35;
  // The beard's mass under the chin, so it reads from the side as well as in the face's pixels.
  const beard = mesh(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6), p.hairDark, 0, -0.06, 0.05);
  beard.scale.set(1.15, 1, 0.9);
  off.add(face, hair, beard);
  if (!drawn) for (const side of [-1, 1]) off.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), p.slit, side * 0.035, 0.015, 0.1));
  off.visible = false;
  head.add(on, off);

  return {
    pelvis,
    chest,
    head,
    cape,
    skirt: null,
    accent: 0xffc35a,
    helm: { on, off },
    arms: arms(() => ({
      upper: mesh(segmentGeo(0.05, 0.058, BODY.upperArm), p.darkSteel),
      fore: mesh(segmentGeo(0.045, 0.052, BODY.forearm), p.steel),
      elbow: mesh(new THREE.SphereGeometry(0.058, 10, 8), p.steel),
      hand: mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), p.leather),
    })),
    legs: legs(() => ({
      thigh: mesh(segmentGeo(0.06, 0.075, BODY.thigh), p.darkSteel),
      shin: mesh(segmentGeo(0.05, 0.062, BODY.shin), p.steel),
      knee: mesh(new THREE.SphereGeometry(0.065, 10, 8), p.steel),
      foot: mesh(new THREE.BoxGeometry(0.11, 0.08, 0.24).translate(0, -0.03, 0.05), p.leather),
    })),
  };
}

/** Bow: elf ranger with copper hair, leather and a forest-green cloak, quiver on the back (concept art). */
export function buildArcher(p: Palette): Outfit {
  const pelvis = new THREE.Group();
  const pouch = mesh(new THREE.BoxGeometry(0.09, 0.1, 0.05), p.leatherLight, 0.15, -0.04, 0.08);
  pouch.rotation.y = 0.6;
  pelvis.add(
    mesh(new THREE.CylinderGeometry(0.165, 0.215, 0.28, 12), p.forest, 0, -0.11, 0),
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), p.leather, 0, 0.03, 0),
    mesh(new THREE.BoxGeometry(0.06, 0.05, 0.03), p.darkSteel, 0, 0.03, 0.165),
    pouch,
  );

  const chest = new THREE.Group();
  // Strap across the chest for the quiver.
  const strap = mesh(new THREE.BoxGeometry(0.05, 0.56, 0.02), p.leather, 0, 0.2, 0);
  strap.rotation.z = 0.75;
  const strapFront = strap.clone();
  strapFront.position.z = 0.135;
  strap.position.z = -0.135;
  // Shoulder mantle of the cloak.
  const mantle = mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.16, 14, 1, true), p.cloak, 0, 0.4, 0);
  mantle.scale.z = 0.8;
  chest.add(
    torso(p.leatherLight, 0.2, 0.165),
    mesh(new THREE.BoxGeometry(0.2, 0.3, 0.02), p.leather, 0, 0.16, 0.128),
    strapFront,
    strap,
    mantle,
  );
  const quiver = buildQuiver(p);
  quiver.position.set(-0.05, 0.02, -0.19);
  quiver.rotation.set(-0.2, 0, 0.45);
  chest.add(quiver);
  const cape = capeCard(tuning.look.capeCloth ? p.capeRanger : p.cloak, 0.42, 0.9, -0.17);
  chest.add(cape);

  const head = new THREE.Group();
  // Face, swept copper hair with a braid down the back, long pointed ears; the hood rests on the shoulders.
  const drawn = tuning.look.faceTextures;
  const face = mesh(new THREE.SphereGeometry(0.105, 14, 10), drawn ? p.faceElf : p.skin, 0, -0.005, 0.012);
  face.scale.set(0.92, 1.08, 0.95);
  const hair = mesh(new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), p.hairCopper, 0, 0.012, -0.012);
  hair.scale.set(1, 1.1, 1.08);
  // Swept back off the brow, so the drawn eyes show under it (the old eye spheres poked through).
  if (drawn) hair.rotation.x = -0.5;
  const back = mesh(new THREE.SphereGeometry(0.11, 12, 8), p.hairCopper, 0, -0.04, -0.045);
  back.scale.set(0.95, 1.1, 0.8);
  const long = tuning.look.hairMasses;
  // Look 2: hair as masses that fall past the shoulders, in the hair's one material, so the merged
  // figure draws no more: a fall down the back, the braid longer over it, a lock either side of the face.
  const braid = long
    ? mesh(new THREE.CylinderGeometry(0.04, 0.022, 0.46, 8), p.hairCopper, 0, -0.27, -0.21)
    : mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.32, 8), p.hairCopper, 0, -0.2, -0.1);
  braid.rotation.x = 0.25;
  if (long) {
    const fall = mesh(new THREE.SphereGeometry(0.1, 12, 8), p.hairCopper, 0, -0.17, -0.15);
    fall.scale.set(1, 2.1, 0.5);
    head.add(fall);
    for (const side of [-1, 1]) {
      const lock = mesh(new THREE.SphereGeometry(0.07, 8, 6), p.hairCopper, side * 0.098, -0.08, 0.0);
      lock.scale.set(0.38, 1.4, 0.55);
      head.add(lock);
    }
  }
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    if (!drawn) eyes.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), p.slit, side * 0.035, 0.015, 0.105));
    const ear = mesh(new THREE.ConeGeometry(0.022, 0.13, 6), p.skin, side * 0.11, 0.03, -0.005);
    ear.rotation.set(0, 0, -side * 1.1);
    eyes.add(ear);
  }
  const circlet = mesh(new THREE.TorusGeometry(0.112, 0.008, 6, 20).rotateX(Math.PI / 2), p.gold, 0, 0.06, 0);
  circlet.rotation.x = -0.15;
  const hoodDown = mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 16).rotateX(Math.PI / 2), p.cloak, 0, -0.12, -0.03);
  head.add(face, hair, back, braid, eyes, circlet, hoodDown);

  return {
    pelvis,
    chest,
    head,
    cape,
    skirt: null,
    accent: 0x9be27a,
    arms: arms(() => ({
      upper: mesh(segmentGeo(0.047, 0.055, BODY.upperArm), p.forest),
      fore: mesh(segmentGeo(0.045, 0.05, BODY.forearm), p.leather),
      elbow: mesh(new THREE.SphereGeometry(0.05, 10, 8), p.forest),
      hand: mesh(new THREE.BoxGeometry(0.07, 0.085, 0.07), p.leatherLight),
    })),
    legs: legs(() => ({
      thigh: mesh(segmentGeo(0.062, 0.078, BODY.thigh), p.trousers),
      shin: mesh(segmentGeo(0.058, 0.066, BODY.shin), p.leather),
      knee: mesh(new THREE.SphereGeometry(0.058, 10, 8), p.trousers),
      foot: mesh(new THREE.BoxGeometry(0.1, 0.08, 0.23).translate(0, -0.03, 0.05), p.leather),
    })),
  };
}

/**
 * Daggers or throwing knives (look 3): the rogue from the cover, a crimson hood and mantle over dark
 * leather, a scarf over the lower face, sheaths at the hips. Shown for a hero who holds either family
 * and wears no armour; built only once one does, so other heroes pay nothing for it.
 */
export function buildRogue(p: Palette): Outfit {
  const pelvis = new THREE.Group();
  pelvis.add(
    mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12), p.leatherDark, 0, -0.09, 0),
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12), p.leather, 0, 0.03, 0),
    mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), p.darkSteel, 0, 0.03, 0.165),
  );
  // A sheath at each hip, slanted forward.
  for (const side of [-1, 1]) {
    const sheath = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.025), p.leather, side * 0.18, -0.06, 0.04);
    sheath.rotation.set(0.3, 0, side * 0.2);
    pelvis.add(sheath);
  }

  const chest = new THREE.Group();
  // A jerkin laced down the front, a strap across it, and the hood's mantle over the shoulders.
  const strap = mesh(new THREE.BoxGeometry(0.045, 0.5, 0.02), p.leather, 0, 0.2, 0.132);
  strap.rotation.z = -0.7;
  const mantle = mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.2, 14, 1, true), p.crimson, 0, 0.39, 0);
  mantle.scale.z = 0.82;
  chest.add(torso(p.leatherDark, 0.2, 0.16), mesh(new THREE.BoxGeometry(0.018, 0.34, 0.02), p.leather, 0, 0.18, 0.13), strap, mantle);
  const cape = capeCard(tuning.look.capeCloth ? p.capeRogue : p.crimson, 0.38, 0.78, -0.16);
  chest.add(cape);

  const head = new THREE.Group();
  const drawn = tuning.look.faceTextures;
  const face = mesh(new THREE.SphereGeometry(0.1, 14, 10), drawn ? p.faceRogue : p.skin, 0, -0.005, 0.012);
  face.scale.set(0.92, 1.08, 0.95);
  // The hood: a shell over the crown, sides and back, open at the front (a sphere's +Z is phi = pi/2)
  // so the face shows, tipped a little back off the brow, a point behind.
  const open = 0.95;
  const hood = mesh(new THREE.SphereGeometry(0.135, 14, 10, Math.PI / 2 + open, Math.PI * 2 - 2 * open, 0, Math.PI * 0.7), p.crimson, 0, 0.0, -0.02);
  hood.scale.set(1, 1.12, 1.1);
  hood.rotation.x = -0.2;
  const point = mesh(new THREE.ConeGeometry(0.06, 0.16, 8), p.crimson, 0, -0.02, -0.15);
  point.rotation.x = -2.2;
  // The scarf over the mouth and chin: the front half of a ring, in the hood's cloth.
  const scarf = mesh(new THREE.CylinderGeometry(0.108, 0.115, 0.075, 14, 1, true, -Math.PI / 2, Math.PI), p.crimson, 0, -0.06, 0.012);
  const neck = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.1, 12, 1, true), p.crimson, 0, -0.12, 0);
  head.add(face, hood, point, scarf, neck);
  if (!drawn) for (const side of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), p.slit, side * 0.035, 0.015, 0.1));

  return {
    pelvis,
    chest,
    head,
    cape,
    skirt: null,
    accent: 0xc8323a,
    arms: arms(() => ({
      upper: mesh(segmentGeo(0.045, 0.052, BODY.upperArm), p.leatherDark),
      fore: mesh(segmentGeo(0.044, 0.05, BODY.forearm), p.leather),
      elbow: mesh(new THREE.SphereGeometry(0.048, 10, 8), p.leatherDark),
      hand: mesh(new THREE.BoxGeometry(0.065, 0.08, 0.065), p.leatherDark),
    })),
    legs: legs(() => ({
      thigh: mesh(segmentGeo(0.06, 0.075, BODY.thigh), p.leatherDark),
      shin: mesh(segmentGeo(0.056, 0.064, BODY.shin), p.leather),
      knee: mesh(new THREE.SphereGeometry(0.056, 10, 8), p.leatherDark),
      foot: mesh(new THREE.BoxGeometry(0.095, 0.075, 0.22).translate(0, -0.03, 0.05), p.leatherDark),
    })),
  };
}

/** Staff: the sorceress from the concept art: white and gold robes, a golden shawl, a cloud of white hair, gold jewellery. */
export function buildMage(p: Palette, seer = false): Outfit {
  // Keeper Wren as the art's seer (look 3): the sorceress's figure in a violet robe and cape with a
  // gold star, her own pale face under the same white hair.
  const robe = seer && tuning.look.seerWren ? p.robeViolet : p.robe;
  const faceMat = seer && tuning.look.seerWren ? p.faceSeer : p.faceDeep;
  const capeMat = seer && tuning.look.seerWren ? p.capeSeer : p.capeSorceress;
  const skin = seer && tuning.look.seerWren ? p.skin : p.skinDeep;
  const pelvis = new THREE.Group();
  // Long robe skirt; the hero view stretches it to reach the floor.
  const skirt = mesh(new THREE.CylinderGeometry(0.19, 0.34, 1, 16, 1, true).translate(0, -0.5, 0), robe, 0, 0.02, 0);
  const hem = mesh(new THREE.TorusGeometry(0.34, 0.018, 6, 24).rotateX(Math.PI / 2).translate(0, -1, 0), p.gold);
  skirt.add(hem);
  const sashTail = mesh(new THREE.BoxGeometry(0.07, 0.34, 0.015), p.gold, 0.08, -0.15, 0.19);
  sashTail.rotation.set(-0.15, 0, 0.12);
  pelvis.add(skirt, mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 12), p.gold, 0, 0.03, 0), sashTail);

  const chest = new THREE.Group();
  const trim = mesh(new THREE.BoxGeometry(0.06, 0.42, 0.015), p.gold, 0, 0.2, 0.14);
  trim.rotation.x = -0.05;
  const collar = mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 18).rotateX(Math.PI / 2), p.gold, 0, 0.44, 0);
  const amulet = mesh(new THREE.OctahedronGeometry(0.03), glowMaterial(0x7fd8ff), 0, 0.33, 0.165);
  chest.add(torso(robe, 0.2, 0.18), trim, collar, amulet);
  shoulderCaps(chest, p.robeDark, 0.12, 0.6);
  const cape = capeCard(tuning.look.capeCloth ? capeMat : p.robeDark, 0.38, 1.0, -0.15);
  chest.add(cape);

  const head = new THREE.Group();
  const drawn = tuning.look.faceTextures;
  const face = mesh(new THREE.SphereGeometry(0.1, 14, 10), drawn ? faceMat : skin, 0, -0.01, 0.015);
  face.scale.set(0.92, 1.1, 0.95);
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) {
    if (!drawn) eyes.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), p.slit, side * 0.034, 0.008, 0.1));
    // Gold hoop earrings.
    eyes.add(mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12), p.gold, side * 0.098, -0.06, 0.01));
  }
  // A big cloud of white curls, thickest at the back and sides.
  const hair = new THREE.Group();
  const curls: [number, number, number, number][] = [
    [0, 0.07, -0.03, 0.13],
    [0.09, 0.03, -0.04, 0.1],
    [-0.09, 0.03, -0.04, 0.1],
    [0.12, -0.06, -0.05, 0.09],
    [-0.12, -0.06, -0.05, 0.09],
    [0, -0.02, -0.11, 0.12],
    [0.07, -0.13, -0.09, 0.09],
    [-0.07, -0.13, -0.09, 0.09],
    [0, 0.12, 0.03, 0.085],
  ];
  // Look 2: the curls fall past the shoulders, behind them and either side (one material, so no new draw).
  if (tuning.look.hairMasses) curls.push([0.13, -0.29, -0.08, 0.085], [-0.13, -0.29, -0.08, 0.085], [0, -0.19, -0.17, 0.11], [0, -0.3, -0.19, 0.1]);
  for (const [x, y, z, r] of curls) hair.add(mesh(new THREE.IcosahedronGeometry(r, 1), p.hairWhite, x, y, z));
  const diadem = mesh(new THREE.OctahedronGeometry(0.022), glowMaterial(0x7fd8ff), 0, 0.07, 0.1);
  head.add(face, eyes, hair, diadem);

  return {
    pelvis,
    chest,
    head,
    cape,
    skirt,
    accent: 0xffd27a,
    arms: arms(() => ({
      // Wide sleeves that flare toward the wrist.
      upper: mesh(segmentGeo(0.06, 0.06, BODY.upperArm), robe),
      fore: mesh(segmentGeo(0.1, 0.06, BODY.forearm, 12), robe),
      elbow: mesh(new THREE.SphereGeometry(0.062, 10, 8), robe),
      hand: mesh(new THREE.SphereGeometry(0.045, 8, 6), skin),
    })),
    // Legs stay under the robe (robe-coloured where a stride pokes through); only the shoes show.
    legs: legs(() => ({
      thigh: mesh(segmentGeo(0.05, 0.06, BODY.thigh), robe),
      shin: mesh(segmentGeo(0.045, 0.05, BODY.shin), robe),
      knee: mesh(new THREE.SphereGeometry(0.05, 8, 6), robe),
      foot: mesh(new THREE.BoxGeometry(0.1, 0.07, 0.24).translate(0, -0.035, 0.06), p.darkWood),
    })),
  };
}

/**
 * A Necromancer's skeleton (the builds pass; `sim/summons.ts`): a summon is a henchman, so it hangs on
 * the heroes' rig and moves as they do; only its look is its own. A bare ribcage on a spine, a skull
 * with violet sockets (the shadow's colour), limbs as thin bones with knobbed joints.
 */
export function buildSkeleton(p: Palette): Outfit {
  const pelvis = new THREE.Group();
  const hip = mesh(new THREE.TorusGeometry(0.11, 0.035, 6, 14, Math.PI).rotateX(Math.PI / 2), p.bone, 0, -0.04, 0);
  hip.rotation.z = Math.PI;
  pelvis.add(hip, mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), p.boneDark, 0, 0.04, 0));

  const chest = new THREE.Group();
  chest.add(mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.46, 8), p.boneDark, 0, 0.2, -0.04));
  // Ribs: open hoops, widest under the shoulders.
  for (let i = 0; i < 4; i++) {
    const r = 0.15 - i * 0.012;
    const rib = mesh(new THREE.TorusGeometry(r, 0.016, 5, 16, Math.PI * 1.6).rotateX(Math.PI / 2), p.bone, 0, 0.34 - i * 0.075, 0);
    rib.rotation.y = -Math.PI * 0.3 + Math.PI / 2;
    rib.scale.z = 0.75;
    chest.add(rib);
  }
  chest.add(mesh(new THREE.BoxGeometry(0.44, 0.035, 0.05), p.bone, 0, BODY.shoulder.y - 0.02, -0.01));
  for (const side of [-1, 1]) chest.add(mesh(new THREE.SphereGeometry(0.045, 8, 6), p.bone, side * BODY.shoulder.x, BODY.shoulder.y - 0.01, 0));
  chest.add(mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.1, 8), p.boneDark, 0, 0.47, -0.02));

  const head = new THREE.Group();
  const skull = mesh(new THREE.SphereGeometry(0.11, 14, 10), p.bone, 0, 0.02, 0);
  skull.scale.set(0.92, 1, 1.05);
  const jaw = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), p.bone, 0, -0.09, 0.03);
  head.add(skull, jaw);
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), p.slit, side * 0.042, 0.02, 0.085));
    head.add(mesh(new THREE.SphereGeometry(0.014, 6, 4), p.soul, side * 0.042, 0.02, 0.1));
  }

  return {
    pelvis,
    chest,
    head,
    cape: null,
    skirt: null,
    accent: 0xa274ff,
    arms: arms(() => ({
      upper: mesh(segmentGeo(0.022, 0.026, BODY.upperArm, 6), p.bone),
      fore: mesh(segmentGeo(0.018, 0.022, BODY.forearm, 6), p.bone),
      elbow: mesh(new THREE.SphereGeometry(0.035, 8, 6), p.bone),
      hand: mesh(new THREE.BoxGeometry(0.06, 0.07, 0.05), p.boneDark),
    })),
    legs: legs(() => ({
      thigh: mesh(segmentGeo(0.026, 0.03, BODY.thigh, 6), p.bone),
      shin: mesh(segmentGeo(0.022, 0.026, BODY.shin, 6), p.bone),
      knee: mesh(new THREE.SphereGeometry(0.04, 8, 6), p.bone),
      foot: mesh(new THREE.BoxGeometry(0.08, 0.05, 0.2).translate(0, -0.03, 0.05), p.boneDark),
    })),
  };
}
