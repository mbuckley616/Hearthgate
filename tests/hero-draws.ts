// What a hero's figure costs the renderer, beside tests/enemy-draws.ts: with three henchmen a room's
// four heroes were about 400 draws, scene and shadow, of the 680 a frame drew with the enemies hidden
// (29 Nov, `tests/frame-cost.ts`). HeroView joins each outfit's rigid parts and skins its limbs
// (render/merge.ts, `look.mergeFigures`). This builds heroes merged and apart, the slice's three
// figures, a dressed one, a dressed one undressed again and a summoned skeleton, swaps styles on them,
// and checks both draw the same: materials, triangles, bounds and signed volume. Fails when a figure
// draws more than its bar. Run by `npm run check`.
//   npx tsx tests/hero-draws.ts --print   lists each figure's count.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tuning, type Style } from '@hearthgate/shared/config/tuning';
import { createPlayer } from '@hearthgate/shared/sim/player';
import type { PlayerState } from '@hearthgate/shared/sim/types';
import { HeroView } from '../client/src/render/HeroView';
import { BODY, torso } from '../client/src/render/outfits';
import { CAPE_H, CAPE_W, FACE_MID, FACE_ROWS, FACE_W, capeAt, capePixels, facePixels, pixelAt } from '../client/src/render/faces';
import { FINISH_SIZE, finishMean, finishPixels, finishTexture } from '../client/src/render/finish';
import { ORB_FIRE, Palette } from '../client/src/render/props';
import { sourceMaterial } from '../client/src/render/merge';

const palette = new Palette(new THREE.Texture());
const FULL = ['steel-fullHelm', 'steel-platebody', 'steel-platelegs', 'steel-gauntlets', 'steel-boots', 'steel-kiteshield', 'green-cape', 'gold-amulet', 'gold-ring', 'steel-sword'];
const ROBED = ['silk-hat', 'silk-robeTop', 'silk-robeSkirt', 'silk-gloves', 'silk-boots', 'elm-staff'];

/** One hero, stepped through each change in turn (a style, a look, a summon) and then a few frames. */
type Figure = { name: string; steps: Partial<PlayerState>[] };
const FIGURES: Figure[] = [
  { name: 'knight', steps: [{ style: 'sword' }] },
  { name: 'archer', steps: [{ style: 'bow' }] },
  { name: 'mage', steps: [{ style: 'staff' }] },
  { name: 'knight via archer', steps: [{ style: 'bow' }, { style: 'staff' }, { style: 'sword' }] },
  { name: 'plate', steps: [{ style: 'sword', look: FULL }] },
  { name: 'robed', steps: [{ style: 'staff', look: ROBED }] },
  { name: 'plate as archer', steps: [{ style: 'sword', look: FULL }, { style: 'bow' }] },
  { name: 'robed then undressed', steps: [{ style: 'staff', look: ROBED }, { look: FULL }, { look: undefined }] },
  { name: 'fresh save', steps: [{ style: 'sword', look: ['bronze-sword'] }] },
  { name: 'bow and shield', steps: [{ style: 'bow', look: ['ash-shortbow', 'steel-kiteshield'] }] },
  { name: 'rogue', steps: [{ style: 'sword', look: ['steel-daggers'] }] },
  { name: 'rogue with knives', steps: [{ style: 'bow', look: ['iron-knives', 'gold-ring'] }] },
  { name: 'platebody alone', steps: [{ style: 'sword', look: ['steel-platebody', 'steel-sword'] }] },
  { name: 'jerkin and daggers', steps: [{ style: 'sword', look: ['leather-jerkin', 'steel-daggers'] }] },
  { name: 'platebody, sword then staff', steps: [{ style: 'sword', look: ['steel-platebody'] }, { style: 'staff' }] },
  { name: 'skeleton', steps: [{ style: 'sword', henchman: true, summon: { owner: 'p1', until: 12 } }] },
];

function build(f: Figure): HeroView {
  const view = new HeroView(palette);
  let p = createPlayer('p1', 0, 0, 0);
  for (const step of f.steps) {
    const next = { ...p, ...step };
    if ('look' in step && step.look === undefined) delete next.look;
    for (let i = 0; i < 3; i++) view.update(p, next, 1, 1 / 60);
    p = next;
  }
  // A stride or two, so a limb drawn by a bone is drawn where its part is posed.
  const moving = { ...p, vx: 3, vz: 1 };
  for (let i = 0; i < 20; i++) view.update(p, moving, 1, 1 / 60);
  return view;
}

function shown(o: THREE.Object3D): boolean {
  for (let a: THREE.Object3D | null = o; a; a = a.parent) if (!a.visible) return false;
  return true;
}

function count(view: HeroView): { draws: number; shadows: number } {
  let draws = 0;
  let shadows = 0;
  view.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !shown(o)) return;
    draws++;
    if (o.castShadow) shadows++;
  });
  return { draws, shadows };
}

/** The palette's materials are shared between heroes, but a glow is made per view: pair them by what they look like. */
function key(m: THREE.Material): string {
  const s = m as THREE.MeshStandardMaterial;
  return `${m.type}:${s.color?.getHexString()}:${s.emissive?.getHexString() ?? ''}:${m.opacity}:${m.blending}`;
}

/** What a figure draws, by material: triangles, the box round them and their signed volume, in the root's space. */
function drawn(view: HeroView): Map<string, { tris: number; box: THREE.Box3; volume: number }> {
  const out = new Map<string, { tris: number; box: THREE.Box3; volume: number }>();
  view.root.updateMatrixWorld(true);
  const inv = view.root.matrixWorld.clone().invert();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  view.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !shown(o)) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const src = o.geometry as THREE.BufferGeometry;
    const g = src.index ? src.toNonIndexed() : src;
    const pos = g.attributes.position;
    const r = out.get(key(o.material as THREE.Material)) ?? { tris: 0, box: new THREE.Box3(), volume: 0 };
    const flip = m.determinant() < 0 ? -1 : 1;
    const at = (v: THREE.Vector3, i: number) => {
      v.fromBufferAttribute(pos, i);
      if (o instanceof THREE.SkinnedMesh) o.applyBoneTransform(i, v);
      return v.applyMatrix4(m);
    };
    for (let i = 0; i + 2 < pos.count; i += 3) {
      at(a, i);
      at(b, i + 1);
      at(c, i + 2);
      r.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      r.volume += (flip * a.dot(b.clone().cross(c))) / 6;
      r.tris++;
    }
    out.set(key(o.material as THREE.Material), r);
  });
  return out;
}

const near = (x: number, y: number) => Math.abs(x - y) < 1e-4 + 1e-4 * Math.abs(y);

function ok(name: string, fn: () => void): void {
  fn();
  console.log(`ok    ${name}`);
}

if (process.argv.includes('--print')) {
  for (const f of FIGURES) {
    tuning.look.mergeFigures = false;
    const before = count(build(f));
    tuning.look.mergeFigures = true;
    const after = count(build(f));
    console.log(`${f.name.padEnd(22)} ${before.draws + before.shadows} to ${after.draws + after.shadows} draws, scene plus shadow`);
  }
}

ok('every hero draws the same triangles, where it drew them, the same way out, merged or not', () => {
  for (const f of FIGURES) {
    tuning.look.mergeFigures = false;
    const before = drawn(build(f));
    tuning.look.mergeFigures = true;
    const after = drawn(build(f));
    assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort(), `${f.name}: the same materials are drawn`);
    for (const [mat, x] of before) {
      const y = after.get(mat)!;
      const label = `${f.name}, ${mat}`;
      assert.equal(y.tris, x.tris, `${label}: triangles`);
      assert.ok(near(y.volume, x.volume), `${label}: volume ${y.volume} against ${x.volume}`);
      for (const k of ['x', 'y', 'z'] as const) assert.ok(near(y.box.min[k], x.box.min[k]) && near(y.box.max[k], x.box.max[k]), `${label}: bounds on ${k}`);
    }
  }
});

// Bars from 29 Nov, scene plus shadow: apart, the knight drew 88, the archer 138, the mage 104; merged
// and skinned, 53, 76 and 50. A little room for a new part; a figure that comes apart again fails.
ok('the slice\'s three heroes cost well under what they did apart', () => {
  const bars: Record<Style, number> = { sword: 60, bow: 84, staff: 58 };
  for (const style of ['sword', 'bow', 'staff'] as const) {
    const c = count(build({ name: style, steps: [{ style }] }));
    assert.ok(c.draws + c.shadows <= bars[style], `${style} ${c.draws} + ${c.shadows}`);
  }
});

// The look note's item 2: about seven heads tall. The knight and the mage (whose heads are a helm and a
// face with its hat) stand at least six and a half of their heads; before, under five.
ok('the knight and the mage stand about seven heads tall', () => {
  for (const style of ['sword', 'staff'] as const) {
    // Apart, so each of the hair's masses is measured on its own.
    tuning.look.mergeFigures = false;
    const view = build({ name: style, steps: [{ style }] });
    tuning.look.mergeFigures = true;
    view.root.updateMatrixWorld(true);
    const all = new THREE.Box3();
    const head = new THREE.Box3();
    const headJoint = (view as unknown as { head: THREE.Object3D }).head;
    view.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !shown(o)) return;
      all.expandByObject(o);
      // Hair falling past the shoulders (its masses hang well under the head's joint) is not the head.
      const centre = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).y;
      if (centre < headJoint.getWorldPosition(new THREE.Vector3()).y - 0.1) return;
      for (let a: THREE.Object3D | null = o; a; a = a.parent) if (a === headJoint) head.expandByObject(o);
    });
    const tall = (all.max.y - all.min.y) / (head.max.y - head.min.y);
    assert.ok(tall >= 6.3, `${style}: ${tall.toFixed(1)} heads`);
  }
});

// Look 2: capes half the figure. The knight's, standing, falls at least 45% of his height.
ok("the knight's cape is half his height", () => {
  const view = build({ name: 'knight', steps: [{ style: 'sword' }] });
  const still = createPlayer('p1', 0, 0, 0);
  for (let i = 0; i < 30; i++) view.update(still, still, 1, 1 / 60);
  view.root.updateMatrixWorld(true);
  const all = new THREE.Box3();
  view.root.traverse((o) => {
    if (o instanceof THREE.Mesh && shown(o)) all.expandByObject(o);
  });
  const cape = (view as unknown as { outfit: { cape: THREE.Mesh } }).outfit.cape;
  const box = new THREE.Box3().setFromObject(cape);
  const share = (box.max.y - box.min.y) / (all.max.y - all.min.y);
  assert.ok(share >= 0.45, `the cape is ${(share * 100).toFixed(0)}% of the knight`);
});

// Look 2: shoulders narrower than the slice's boxes, the arms' roots and every torso's top together.
ok('shoulders are narrower, arms and torso alike', () => {
  const top = (torso(new THREE.MeshBasicMaterial()).geometry as THREE.CylinderGeometry).parameters.radiusTop;
  assert.ok(top <= 0.19 + 1e-9, `torso top ${top}`);
  assert.ok(BODY.shoulder.x <= 0.19 && BODY.shoulder.x >= top - 0.01, `shoulder ${BODY.shoulder.x} against the torso's ${top}`);
});

// Look 2: faces as a pixel texture on the head's front, not parts. The face's sphere carries its eyes,
// brows, nose and mouth; the two eye spheres are gone, so a face costs no more than the plain one did.
ok('faces are drawn on the head, with no eye parts', () => {
  for (const style of ['bow', 'staff'] as const) {
    tuning.look.mergeFigures = false;
    const view = build({ name: style, steps: [{ style }] });
    const headJoint = (view as unknown as { head: THREE.Object3D }).head;
    let faces = 0;
    let eyes = 0;
    headJoint.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !shown(o)) return;
      if ((o.material as THREE.MeshStandardMaterial).map instanceof THREE.DataTexture) faces++;
      if (o.material === palette.slit) eyes++;
    });
    tuning.look.mergeFigures = true;
    assert.equal(faces, 1, `${style}: one drawn face`);
    assert.equal(eyes, 0, `${style}: no eye spheres`);
  }
});

ok("a face's pixels: eyes either side of the front, a mouth, a beard when asked", () => {
  const skin = 0xe0b48f;
  const plain = facePixels({ skin, eye: 0x223344, brow: 0x111111, lip: 0x993333 });
  const bearded = facePixels({ skin, eye: 0x223344, brow: 0x111111, lip: 0x993333, beard: 0xdedad2 });
  // Three's sphere faces +Z at u = 0.25: the columns FACE_MID - 1 - k and FACE_MID + k mirror each other.
  for (let k = 0; k < 8; k++) for (const r of [FACE_ROWS.brow, FACE_ROWS.eye, FACE_ROWS.mouth]) {
    assert.equal(pixelAt(plain, FACE_MID - 1 - k, r), pixelAt(plain, FACE_MID + k, r), `row ${r}, ${k} out`);
  }
  assert.equal(pixelAt(plain, FACE_MID + 3, FACE_ROWS.eye), 0x223344, 'an iris');
  assert.equal(pixelAt(plain, FACE_MID - 4, FACE_ROWS.eye), 0x223344, 'its pair');
  assert.equal(pixelAt(plain, FACE_MID, FACE_ROWS.mouth), 0x993333, 'a mouth');
  assert.equal(pixelAt(plain, FACE_MID, FACE_ROWS.mouth + 2), skin, 'a bare chin');
  assert.equal(pixelAt(bearded, FACE_MID, FACE_ROWS.mouth + 2), 0xdedad2, 'a bearded one');
  assert.equal(pixelAt(bearded, FACE_MID, FACE_ROWS.mouth), 0x993333, 'the mouth over the beard');
  // The back of the head is skin alone (hair and hoods cover it).
  assert.equal(pixelAt(plain, FACE_MID + FACE_W / 2, FACE_ROWS.eye), skin, 'the back of the head');
});

// Look 2: hair as masses that fall past the shoulders (the ranger's fall and braid, the sorceress's
// curls), in the hair's own material, so the merged figure draws no more than before (the bars above).
ok('hair falls past the shoulders', () => {
  for (const [style, hair] of [['bow', palette.hairCopper], ['staff', palette.hairWhite]] as const) {
    tuning.look.mergeFigures = false;
    const view = build({ name: style, steps: [{ style }] });
    tuning.look.mergeFigures = true;
    view.root.updateMatrixWorld(true);
    const chest = (view as unknown as { chest: THREE.Object3D }).chest;
    const shoulder = chest.localToWorld(new THREE.Vector3(0, BODY.shoulder.y, 0)).y;
    const box = new THREE.Box3();
    view.root.traverse((o) => {
      if (o instanceof THREE.Mesh && shown(o) && o.material === hair) box.expandByObject(o);
    });
    assert.ok(box.min.y < shoulder - 0.08, `${style}: hair to ${box.min.y.toFixed(2)}, shoulders at ${shoulder.toFixed(2)}`);
  }
});

// Look 2: the knight's great helm wears a visor plate standing proud of the helm, its slit either side
// of a bar and breaths below, where the slice's was a T cut in the helm.
ok("the knight's helm has a visor", () => {
  tuning.look.mergeFigures = false;
  const view = build({ name: 'knight', steps: [{ style: 'sword' }] });
  tuning.look.mergeFigures = true;
  const headJoint = (view as unknown as { head: THREE.Object3D }).head;
  let slits = 0;
  let front = -Infinity;
  headJoint.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !shown(o)) return;
    if (o.material === palette.slit) slits++;
    if (o.material === palette.helm) front = Math.max(front, new THREE.Box3().setFromObject(o).max.z);
  });
  const helm = new THREE.Box3();
  headJoint.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material === palette.helm && (o.geometry as THREE.CylinderGeometry).parameters?.thetaLength === Math.PI * 2) helm.expandByObject(o);
  });
  assert.ok(slits >= 5, `${slits} slits and breaths`);
  assert.ok(front > helm.max.z + 0.005, `the visor stands ${(front - helm.max.z).toFixed(3)} proud`);
});

// Look 2: capes as cloth, folds, a torn hem and the class's emblem in the cape's own texture. The cape
// is its own draw already (the view swings it), so each figure's count is unchanged (the bars above).
ok('capes are cloth: folds, a torn hem, the emblem', () => {
  for (const style of ['sword', 'bow', 'staff'] as const) {
    const view = build({ name: style, steps: [{ style }] });
    const cape = (view as unknown as { outfit: { cape: THREE.Mesh } }).outfit.cape;
    assert.ok((cape.material as THREE.MeshStandardMaterial).map instanceof THREE.DataTexture, `${style}: a cloth cape`);
  }
  const green = 0x3f6b34;
  const leaf = capePixels(green, 'leaf', 0xd9c77a);
  const plain = capePixels(green, null);
  let torn = 0;
  for (let x = 0; x < CAPE_W; x++) {
    assert.equal(capeAt(plain, x, 0).alpha, 255, 'the top is whole');
    if (capeAt(plain, x, CAPE_H - 1).alpha === 0) torn++;
  }
  assert.ok(torn > CAPE_W / 2 && torn < CAPE_W, `${torn} of ${CAPE_W} columns torn at the hem`);
  assert.equal(capeAt(leaf, CAPE_W / 2, 20).colour, 0xd9c77a, 'the leaf');
  assert.notEqual(capeAt(plain, CAPE_W / 2, 20).colour, 0xd9c77a, 'no emblem on a plain cape');
  assert.equal(capeAt(capePixels(0xd9a032, 'star', 0xf6f0e0), CAPE_W / 2, 20).colour, 0xf6f0e0, 'the star');
  // Folds: the cloth is shaded, not flat.
  const shades = new Set<number>();
  for (let x = 0; x < CAPE_W; x++) shades.add(capeAt(plain, x, 40).colour);
  assert.ok(shades.size >= 4, `${shades.size} shades across the folds`);
});

// Look 2: materials that read apart, as small maps on the shared materials, so no figure gains a draw
// (the bars above). Plate's rims are brighter than its face, cloth is matte and woven, leather grained
// darker than plate's face; each part keeps its brightness on average (the colour lifted by the mean).
ok('plate, cloth and leather read apart', () => {
  assert.equal(palette.steel.map, finishTexture('plate'), 'steel is plate');
  assert.equal(palette.helm.map, finishTexture('plate'), 'the helm is plate');
  assert.equal(palette.tabard.map, finishTexture('cloth'), 'the tabard is cloth');
  assert.equal(palette.tabard.roughness, 1, 'cloth is matte');
  assert.equal(palette.leather.map, finishTexture('leather'), 'leather is grained');
  assert.equal(palette.faceElf.map instanceof THREE.DataTexture && palette.faceElf.map !== finishTexture('cloth'), true, 'a face keeps its own');
  const at = (d: Uint8Array, x: number, y: number) => d[(y * FINISH_SIZE + x) * 4];
  const plate = finishPixels('plate');
  const leather = finishPixels('leather');
  const cloth = finishPixels('cloth');
  for (let x = 0; x < FINISH_SIZE; x++) {
    assert.equal(at(plate, x, 0), 255, 'the rim at full');
    assert.equal(at(plate, x, FINISH_SIZE - 1), 255, 'both rims');
  }
  const mid = (d: Uint8Array) => {
    let s = 0;
    for (let y = 2; y < FINISH_SIZE - 2; y++) for (let x = 0; x < FINISH_SIZE; x++) s += at(d, x, y);
    return s / ((FINISH_SIZE - 4) * FINISH_SIZE);
  };
  assert.ok(255 / mid(plate) > 1.25, `the rim ${(255 / mid(plate)).toFixed(2)}x the face`);
  assert.ok(mid(leather) < 205 && new Set(Array.from(leather).filter((_, i) => i % 4 === 0)).size >= 3, 'leather grained');
  assert.ok(new Set(Array.from(cloth).filter((_, i) => i % 4 === 0)).size >= 3, 'cloth woven');
  for (const k of ['plate', 'cloth', 'leather'] as const) assert.ok(finishMean(k) > 0.6 && finishMean(k) < 0.95, `${k}'s mean ${finishMean(k).toFixed(2)}`);
  // Every part drawn in a finish has the UVs to read it, merged or not.
  const finished = new Set([finishTexture('plate'), finishTexture('cloth'), finishTexture('leather')]);
  for (const f of FIGURES) {
    const view = build(f);
    let parts = 0;
    view.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !finished.has((o.material as THREE.MeshStandardMaterial).map as THREE.DataTexture)) return;
      parts++;
      assert.ok((o.geometry as THREE.BufferGeometry).attributes.uv, `${f.name}: a finished part without UVs`);
    });
    if (f.name !== 'skeleton') assert.ok(parts > 0, `${f.name} wears a finish`);
  }
});

// Look 3, no mannequins: a hero wearing no armour (a fresh save wears only a bronze sword) is their
// weapon's class figure holding what they wear; a piece of armour dresses them as before.
ok('a hero in no armour is their class figure, holding what they wear', () => {
  type Inside = { outfit: unknown; outfits: Record<Style, unknown>; dressed: unknown; sword: THREE.Object3D; shield: THREE.Object3D; bow: { group: THREE.Object3D } };
  const inside = (v: HeroView) => v as unknown as Inside;
  const fresh = inside(build({ name: 'fresh', steps: [{ style: 'sword', look: ['bronze-sword'] }] }));
  assert.equal(fresh.outfit, fresh.outfits.sword, 'a fresh save is the knight');
  assert.equal(fresh.dressed, null, 'no mannequin built');
  assert.ok(fresh.sword.visible && !fresh.shield.visible, 'the bronze sword in hand, no shield it does not wear');
  let bronze = false;
  fresh.sword.traverse((o) => {
    if (o instanceof THREE.Mesh && (o.material as THREE.MeshStandardMaterial).color.getHex() !== palette.blade.color.getHex()) bronze = true;
  });
  assert.ok(bronze, 'the sword in its material');
  const archer = inside(build({ name: 'archer', steps: [{ style: 'bow', look: ['ash-shortbow', 'steel-kiteshield'] }] }));
  assert.equal(archer.outfit, archer.outfits.bow, 'a bow alone is the ranger');
  assert.ok(archer.bow.group.visible && archer.shield.visible, 'the bow in hand, the worn shield slung');
  const mage = inside(build({ name: 'mage', steps: [{ style: 'staff', look: ['ash-staff', 'gold-amulet'] }] }));
  assert.equal(mage.outfit, mage.outfits.staff, 'a staff and an amulet is the sorceress');
  const plated = inside(build({ name: 'plated', steps: [{ style: 'sword', look: ['bronze-sword', 'steel-platebody'] }] }));
  assert.ok(plated.dressed && plated.outfit === plated.dressed, 'armour dresses the figure');
  tuning.look.classFigures = false;
  const old = inside(build({ name: 'old', steps: [{ style: 'sword', look: ['bronze-sword'] }] }));
  tuning.look.classFigures = true;
  assert.ok(old.dressed && old.outfit === old.dressed, 'off: the plain-clothed body');
});

// Look 3: the rogue, a crimson hood and mantle over dark leather and a scarf over the face, for daggers
// or knives in no armour; built only when wanted, and no dearer than the ranger.
ok('daggers or knives in no armour are the rogue', () => {
  type Inside = { outfit: unknown; outfits: Record<Style, unknown>; rogue: { head: THREE.Group; chest: THREE.Group } | null; dressed: unknown };
  const inside = (v: HeroView) => v as unknown as Inside;
  for (const f of FIGURES.filter((x) => x.name.startsWith('rogue'))) {
    const view = build(f);
    const h = inside(view);
    assert.ok(h.rogue && h.outfit === h.rogue, `${f.name}: the rogue`);
    const c = count(view);
    assert.ok(c.draws + c.shadows <= 84, `${f.name}: ${c.draws} + ${c.shadows} draws`);
    const mats = new Set<THREE.Material>();
    h.rogue!.head.traverse((o) => o instanceof THREE.Mesh && mats.add(o.material as THREE.Material));
    assert.ok(mats.has(palette.crimson) && mats.has(palette.faceRogue), `${f.name}: the hood, the scarf and her face`);
  }
  assert.equal(inside(build({ name: 'knight', steps: [{ style: 'sword', look: ['bronze-sword'] }] })).rogue, null, 'a sword never builds her');
  const plated = inside(build({ name: 'armoured rogue', steps: [{ style: 'sword', look: ['steel-daggers', 'steel-platebody'] }] }));
  assert.ok(plated.dressed && plated.outfit === plated.dressed, 'armour dresses a dagger hand as before');
  const swapped = inside(build({ name: 'rogue to knight', steps: [{ style: 'sword', look: ['steel-daggers'] }, { look: ['steel-sword'] }] }));
  assert.equal(swapped.outfit, swapped.outfits.sword, 'a sword again: the knight');
});

// Look 3: the knight's helm off in the village, on in a dungeon; his bare head no dearer than the helm.
ok('the knight takes his helm off in the village', () => {
  type Inside = { outfits: Record<Style, { helm?: { on: THREE.Group; off: THREE.Group } }>; head: THREE.Object3D };
  const view = build({ name: 'knight', steps: [{ style: 'sword' }] });
  const helmed = count(view);
  const helm = (view as unknown as Inside).outfits.sword.helm!;
  assert.ok(helm.on.visible && !helm.off.visible, 'helmed in a dungeon');
  view.bareHeaded = true;
  const p = { ...createPlayer('p1', 0, 0, 0), style: 'sword' as const };
  view.update(p, p, 1, 1 / 60);
  assert.ok(!helm.on.visible && helm.off.visible, 'bare-headed in the village');
  const bare = count(view);
  assert.ok(bare.draws + bare.shadows <= helmed.draws + helmed.shadows, `bare ${bare.draws + bare.shadows} against helmed ${helmed.draws + helmed.shadows}`);
  const mats = new Set<THREE.Material>();
  helm.off.traverse((o) => o instanceof THREE.Mesh && mats.add(o.material as THREE.Material));
  assert.ok(mats.has(palette.faceKnight) && mats.has(palette.hairDark), 'his face and dark hair');
  // The beard is in his face's pixels, round the mouth.
  const tex = palette.faceKnight.map as THREE.DataTexture;
  assert.equal(pixelAt(tex.image.data as Uint8Array, FACE_MID - 3, FACE_ROWS.mouth + 1), 0x2e1e14, 'a dark beard');
  tuning.look.helmOffInVillage = false;
  view.update(p, p, 1, 1 / 60);
  tuning.look.helmOffInVillage = true;
  assert.ok(helm.on.visible, 'off: the helm stays on');
});

// Look 3: the sorceress's staff topped with a burning orb, in place of the slice's frost crystal.
ok('the staff is topped with a burning orb', () => {
  type Inside = { staff: { burning: boolean; crystal: THREE.MeshStandardMaterial; group: THREE.Group } };
  const view = build({ name: 'mage', steps: [{ style: 'staff' }] }) as unknown as Inside;
  assert.ok(view.staff.burning, 'burning');
  assert.equal(view.staff.crystal.emissive.getHex(), ORB_FIRE, 'in fire');
  let orb = false;
  view.staff.group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material === view.staff.crystal) orb = o.geometry instanceof THREE.SphereGeometry || (o.geometry.attributes.position.count > 100);
  });
  assert.ok(orb, 'an orb, not the crystal');
  tuning.look.burningOrb = false;
  const old = build({ name: 'mage', steps: [{ style: 'staff' }] }) as unknown as Inside;
  tuning.look.burningOrb = true;
  assert.ok(!old.staff.burning && old.staff.crystal.emissive.getHex() !== ORB_FIRE, 'off: the frost crystal');
});

// Look 3: Keeper Wren as the art's seer, the sorceress's figure in violet with a gold star, her own face.
ok('Keeper Wren is the seer', () => {
  type Inside = { outfits: Record<Style, { chest: THREE.Group; head: THREE.Group }> };
  const p = { ...createPlayer('keeper', 0, 0, 0), style: 'staff' as const };
  const view = new HeroView(palette, { seer: true });
  for (let i = 0; i < 3; i++) view.update(p, p, 1, 1 / 60);
  const mats = new Set<THREE.Material>();
  const staff = (view as unknown as Inside).outfits.staff;
  for (const g of [staff.chest, staff.head]) g.traverse((o) => o instanceof THREE.Mesh && mats.add(o.material as THREE.Material));
  assert.ok(mats.has(palette.robeViolet) && mats.has(palette.capeSeer) && mats.has(palette.faceSeer), 'violet robe and cape, her face');
  assert.ok(!mats.has(palette.robe) && !mats.has(palette.faceDeep), 'not the sorceress');
  const c = count(view);
  assert.ok(c.draws + c.shadows <= 58, `${c.draws} + ${c.shadows}`);
  assert.equal(capeAt(capePixels(0x4a2d78, 'star', 0xe8c868), CAPE_W / 2, 20).colour, 0xe8c868, 'a gold star');
});

// Look 3: Aldous, Old Fenn and Marta dressed for their trades, no weapon in hand, no dearer than the knight.
ok('the keepers are dressed for their trades', () => {
  const knight = count(build({ name: 'knight', steps: [{ style: 'sword' }] }));
  const cases = [
    { trade: 'merchant', style: 'sword', face: palette.faceMerchant, wears: [palette.linen, palette.waistcoatGreen, palette.apron, palette.hairGrey] },
    { trade: 'innkeeper', style: 'sword', face: palette.faceInnkeeper, wears: [palette.linen, palette.waistcoatRed, palette.apron, palette.beard] },
    { trade: 'warden', style: 'bow', face: palette.faceWarden, wears: [palette.dressBlue, palette.kerchief, palette.hairGrey] },
  ] as const;
  for (const k of cases) {
    const view = new HeroView(palette, { trade: k.trade });
    view.bareHeaded = true;
    let p = { ...createPlayer(k.trade, 0, 0, 0), style: k.style };
    for (let i = 0; i < 3; i++) view.update(p, p, 1, 1 / 60);
    const moving = { ...p, vx: 1 };
    for (let i = 0; i < 20; i++) view.update(p, moving, 1, 1 / 60);
    p = moving;
    const mats = new Set<THREE.Material>();
    view.root.traverse((o) => {
      if (o instanceof THREE.Mesh && shown(o)) for (const m of [o.material].flat()) mats.add(m as THREE.Material);
    });
    assert.ok(mats.has(k.face), `${k.trade}: their own face`);
    for (const m of k.wears) assert.ok(mats.has(m), `${k.trade}: wears ${m.uuid}`);
    for (const m of [palette.helm, palette.faceKnight, palette.blade, palette.forest, palette.hairCopper, palette.capeKnight])
      assert.ok(!mats.has(m), `${k.trade}: none of the hero's`);
    const c = count(view);
    if (process.argv.includes('--print')) console.log(`  ${k.trade}: ${c.draws} + ${c.shadows} (knight ${knight.draws} + ${knight.shadows})`);
    assert.ok(c.draws + c.shadows <= knight.draws + knight.shadows, `${k.trade}: ${c.draws} + ${c.shadows} over the knight's ${knight.draws} + ${knight.shadows}`);
  }
  tuning.look.keeperTrades = false;
  const off = new HeroView(palette, { trade: 'merchant' });
  const p = { ...createPlayer('o', 0, 0, 0), style: 'sword' as const };
  for (let i = 0; i < 3; i++) off.update(p, p, 1, 1 / 60);
  tuning.look.keeperTrades = true;
  let blade = false;
  off.root.traverse((o) => {
    if (o instanceof THREE.Mesh && shown(o) && o.material === palette.blade) blade = true;
  });
  assert.ok(blade, 'off: the knight with his sword, as before');
});

// Look 3: armour over the class figure slot by slot; an empty slot is the class figure's, not plain clothes.
ok('armour is drawn over the class figure slot by slot', () => {
  // The plain clothes' tell: the plain face under plain hair (the tunic, trousers and shoes are finished, so tinted).
  const plain = new Set([0x4a3020]);
  const shownMats = (v: HeroView) => {
    const mats = new Set<THREE.Material>();
    v.root.traverse((o) => {
      if (o instanceof THREE.Mesh && shown(o)) for (const m of [o.material].flat()) mats.add(sourceMaterial(m as THREE.Material));
    });
    return mats;
  };
  const noPlain = (mats: Set<THREE.Material>) =>
    !mats.has(palette.facePlain) && ![...mats].some((m) => m instanceof THREE.MeshStandardMaterial && !m.map && plain.has(m.color.getHex()));
  const plate = shownMats(build({ name: 'platebody alone', steps: [{ style: 'sword', look: ['steel-platebody', 'steel-sword'] }] }));
  assert.ok(plate.has(palette.helm) && plate.has(palette.capeKnight) && plate.has(palette.darkSteel), 'the knight\'s helm, cape and greaves round the platebody');
  assert.ok(noPlain(plate), 'no plain head');
  const rogue = shownMats(build({ name: 'jerkin and daggers', steps: [{ style: 'sword', look: ['leather-jerkin', 'steel-daggers'] }] }));
  assert.ok(rogue.has(palette.crimson) && rogue.has(palette.capeRogue) && rogue.has(palette.faceRogue), 'the rogue\'s hood, cape and face over the jerkin');
  const swapped = shownMats(build({ name: 'platebody, sword then staff', steps: [{ style: 'sword', look: ['steel-platebody'] }, { style: 'staff' }] }));
  assert.ok(swapped.has(palette.capeSorceress) && swapped.has(palette.hairWhite) && !swapped.has(palette.helm), 'the staff in hand: the sorceress round it');
  const full = shownMats(build({ name: 'plate', steps: [{ style: 'sword', look: FULL }] }));
  assert.ok(!full.has(palette.helm) && !full.has(palette.capeKnight), 'every slot worn: none of the figure shows');
  tuning.look.armourOverClass = false;
  const old = shownMats(build({ name: 'platebody alone', steps: [{ style: 'sword', look: ['steel-platebody', 'steel-sword'] }] }));
  tuning.look.armourOverClass = true;
  assert.ok(!old.has(palette.helm) && !noPlain(old), 'off: the plain clothes as before');
});

// The classes item, "the look follows the class": with a class, the class picks the figure, not the
// weapon in hand; without one (a henchman, a hero before the class screen) the weapon picks as before.
ok('the figure follows the class', () => {
  type Inside = { outfit: unknown; outfits: Record<Style, unknown>; rogue: unknown; dressed: { chest: THREE.Object3D } | null };
  const inside = (v: HeroView) => v as unknown as Inside;
  const rogue = inside(build({ name: 'bare rogue', steps: [{ style: 'sword', heroClass: 'rogue', look: ['gold-ring'] }] }));
  assert.ok(rogue.rogue && rogue.outfit === rogue.rogue, 'a Rogue with nothing in hand is still the rogue');
  const sorc = inside(build({ name: 'bare sorceress', steps: [{ style: 'sword', heroClass: 'sorceress', look: ['gold-amulet'] }] }));
  assert.equal(sorc.outfit, sorc.outfits.staff, 'a Sorceress fighting bare-handed is the sorceress, not the knight');
  const ranger = inside(build({ name: 'ranger, no look', steps: [{ style: 'sword', heroClass: 'ranger' }] }));
  assert.equal(ranger.outfit, ranger.outfits.bow, 'a Ranger with no look is the ranger');
  const leather = inside(build({ name: 'leathered rogue', steps: [{ style: 'sword', heroClass: 'rogue', look: ['leather-jerkin'] }] }));
  assert.ok(leather.dressed && leather.outfit === leather.dressed, 'armour still dresses the figure');
  const knight = inside(build({ name: 'knight then rogue', steps: [{ style: 'sword', heroClass: 'knight', look: ['gold-ring'] }, { heroClass: 'rogue' }] }));
  assert.ok(knight.rogue && knight.outfit === knight.rogue, 'a new class repicks the figure');
  const old = inside(build({ name: 'classless daggers', steps: [{ style: 'sword', look: ['steel-daggers'] }] }));
  assert.ok(old.rogue && old.outfit === old.rogue, 'no class: daggers still pick the rogue');
});
