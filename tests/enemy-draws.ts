// What an enemy figure costs the renderer (the backlog's "regular graphics cost too much frame
// rate"): on a GTX 1660 Super the frame was draw calls, about 55 meshes a figure drawn once for the
// scene and once for the moon's shadow (29 Nov, `tests/frame-cost.ts`). Builds every kind's figure in
// Node, steps it a few frames through idle, a wind-up and a stagger, and counts the meshes three would
// draw (visible all the way up) and those that cast a shadow. Fails when a kind draws more than its
// bar, so the merge of rigid parts and the skinned limbs (render/merge.ts) cannot quietly come undone. Run by `npm run check`.
//   npx tsx tests/enemy-draws.ts --print   lists every kind's count.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tuning, type EnemyKind } from '@hearthgate/shared/config/tuning';
import { arena, buildWorld } from '@hearthgate/shared/level/arena';
import { createEnemy } from '@hearthgate/shared/sim/enemies';
import type { EnemyState } from '@hearthgate/shared/sim/types';
import { createSimState } from '@hearthgate/shared/sim/world';
import { EnemyView } from '../client/src/render/EnemyView';
import { mergeRigidParts, skinMaterial, sourceMaterial } from '../client/src/render/merge';
import { Palette } from '../client/src/render/props';

const KINDS: EnemyKind[] = ['grunt', 'archer', 'brute', 'warden', 'shieldbearer', 'hound', 'priest', 'knight', 'wraith', 'king', 'gravehand', 'ironRing', 'silverRing', 'boneRing', 'mason', 'wardstone', 'mortarGuard', 'chanter', 'crownbearer', 'cantor', 'skirmisher', 'cutter', 'slinger', 'potlid', 'warPig', 'shaman', 'ogre', 'packLeader', 'chieftain', 'grubnose', 'nestSlinger', 'potlidCrew', 'lootPile', 'ghoul', 'cultist', 'rats', 'wolf', 'bandit', 'thornling', 'briarSpitter', 'barkshield', 'tuskedBoar', 'rootedCultist', 'mossbackTreant', 'thornWarden', 'groveSpeaker', 'stoneSinger', 'barkElder', 'knotling', 'briarHeart', 'banditArcher', 'banditGuard', 'banditCaptain', 'hedgeWitch', 'hornblower'];

const world = buildWorld(arena);
const palette = new Palette(new THREE.Texture());

function count(view: EnemyView): { draws: number; shadows: number; tris: number } {
  let draws = 0;
  let shadows = 0;
  let tris = 0;
  view.root.updateMatrixWorld(true);
  view.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (let a: THREE.Object3D | null = o; a; a = a.parent) if (!a.visible) return;
    draws++;
    if (o.castShadow) shadows++;
    const g = o.geometry as THREE.BufferGeometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return { draws, shadows, tris: Math.round(tris) };
}

function figure(kind: EnemyKind): { view: EnemyView; e: EnemyState } {
  const s = createSimState(arena, [], world);
  const e = createEnemy(s, world, kind, 0, -9, 0);
  const view = new EnemyView(kind, palette);
  view.update(e, e, 1, 1 / 60, 0);
  return { view, e };
}

/**
 * What a figure draws, by material: triangles, the box round them and their signed volume (which a
 * part turned inside out would flip), all in the root's space.
 */
function drawn(view: EnemyView): Map<THREE.Material, { tris: number; box: THREE.Box3; volume: number }> {
  const out = new Map<THREE.Material, { tris: number; box: THREE.Box3; volume: number }>();
  view.root.updateMatrixWorld(true);
  const inv = view.root.matrixWorld.clone().invert();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  view.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const g = (o.geometry as THREE.BufferGeometry).index ? (o.geometry as THREE.BufferGeometry).toNonIndexed() : (o.geometry as THREE.BufferGeometry);
    const pos = g.attributes.position;
    const r = out.get(sourceMaterial(o.material as THREE.Material)) ?? { tris: 0, box: new THREE.Box3(), volume: 0 };
    // three draws a mirrored mesh with its front face flipped, so its volume counts the other way round.
    const flip = m.determinant() < 0 ? -1 : 1;
    // A skinned limb's vertex is placed by its bone, as the shader would, then by the mesh.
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
    out.set(sourceMaterial(o.material as THREE.Material), r);
  });
  return out;
}

const near = (x: number, y: number) => Math.abs(x - y) < 1e-4 + 1e-4 * Math.abs(y);

const print = process.argv.includes('--print');
let total = { draws: 0, shadows: 0, tris: 0 };
for (const kind of KINDS) {
  const { view, e } = figure(kind);
  const c = count(view);
  // Through a wind-up and a stagger, nothing the merge joined may be needed apart.
  for (const ai of ['windup', 'stagger', 'chase', 'idle'] as const) {
    const next = { ...e, ai, aiTime: 0.2 } as EnemyState;
    view.update(e, next, 1, 1 / 60, 0.2);
  }
  if (print) console.log(`${kind.padEnd(12)} ${String(c.draws).padStart(3)} draws  ${String(c.shadows).padStart(3)} shadow  ${c.tris} tris`);
  total = { draws: total.draws + c.draws, shadows: total.shadows + c.shadows, tris: total.tris + c.tris };
  view.dispose();
}
if (print) console.log(`all ${KINDS.length}: ${total.draws} draws, ${total.shadows} shadow, ${total.tris} tris`);

function ok(name: string, fn: () => void): void {
  fn();
  console.log(`ok    ${name}`);
}

ok('every kind draws the same triangles, where it drew them, the same way out, merged or not', () => {
  for (const kind of KINDS) {
    tuning.look.mergeFigures = false;
    const apart = figure(kind).view;
    tuning.look.mergeFigures = true;
    const joined = figure(kind).view;
    const before = drawn(apart);
    const after = drawn(joined);
    // Materials are made per figure, so pair them by their place in the view's own list.
    const key = (d: Map<THREE.Material, unknown>) => [...d.keys()].map((m) => `${m.type}:${(m as THREE.MeshStandardMaterial).color?.getHexString()}`);
    assert.deepEqual(key(after).sort(), key(before).sort(), `${kind}: the same materials are drawn`);
    const sum = (d: typeof before) => [...d.values()].reduce((s, r) => ({ tris: s.tris + r.tris, volume: s.volume + r.volume }), { tris: 0, volume: 0 });
    assert.equal(sum(after).tris, sum(before).tris, `${kind}: triangles`);
    assert.ok(near(sum(after).volume, sum(before).volume), `${kind}: volume ${sum(after).volume} against ${sum(before).volume}`);
    const box = (d: typeof before) => [...d.values()].reduce((bx, r) => bx.union(r.box), new THREE.Box3());
    const [x, y] = [box(after), box(before)];
    for (const k of ['x', 'y', 'z'] as const) assert.ok(near(x.min[k], y.min[k]) && near(x.max[k], y.max[k]), `${kind}: bounds on ${k}`);
    apart.dispose();
    joined.dispose();
  }
});

ok('a mirrored part joined is still wound outward', () => {
  const volume = (root: THREE.Object3D) => {
    let v = 0;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = (o.geometry as THREE.BufferGeometry).toNonIndexed();
      const p = g.attributes.position;
      const flip = o.matrixWorld.determinant() < 0 ? -1 : 1;
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i + 2 < p.count; i += 3) {
        a.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(p, i + 1).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(p, i + 2).applyMatrix4(o.matrixWorld);
        v += (flip * a.dot(b.clone().cross(c))) / 6;
      }
    });
    return v;
  };
  const m = new THREE.MeshStandardMaterial();
  const group = new THREE.Group();
  const left = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
  const right = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), m);
  left.position.x = -2;
  right.scale.x = -1;
  group.add(left, right);
  const before = volume(group);
  mergeRigidParts(group, new Set());
  assert.equal(group.children.length, 1);
  assert.ok(near(volume(group), before) && before > 2.9, `${volume(group)} against ${before}`);
});

// three keeps one program a material and checks on each draw it was built for that kind of mesh; a
// material drawn by rigid parts and skinned limbs alike chose its program again on every draw (the
// 1 Dec desktop profile, about 14% of the crowded frame), and so did the shadow pass's one depth material.
ok('no material is drawn by a skinned limb and a rigid part alike, in the scene or the shadow pass', () => {
  const skinned = new Set<THREE.Material>();
  const rigid = new Set<THREE.Material>();
  const views = KINDS.map((k) => figure(k).view);
  for (const v of views)
    v.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible) return;
      (o instanceof THREE.SkinnedMesh ? skinned : rigid).add(o.material as THREE.Material);
      if (o instanceof THREE.SkinnedMesh && o.castShadow) assert.ok(o.customDepthMaterial, 'a skinned limb casts through its own depth material');
    });
  assert.ok(skinned.size > 0);
  for (const m of skinned) assert.ok(!rigid.has(m), `${m.type} ${(m as THREE.MeshStandardMaterial).color?.getHexString()} drawn both ways`);
  for (const v of views) v.dispose();
});

ok("a limb's material follows its source's flash, tint, fade and recompile", () => {
  const src = new THREE.MeshStandardMaterial({ color: 0x336699 });
  const limb = skinMaterial(src) as THREE.MeshStandardMaterial;
  assert.notEqual(limb, src);
  assert.equal(skinMaterial(src), limb, 'one a source');
  assert.equal(sourceMaterial(limb), src);
  assert.notEqual(limb.uuid, src.uuid);
  src.emissive.setScalar(0.5);
  src.color.setHex(0xff0000);
  src.opacity = 0.4;
  src.transparent = true;
  const v = limb.version;
  src.needsUpdate = true;
  assert.equal(limb.emissive.r, 0.5);
  assert.equal(limb.color.getHex(), 0xff0000);
  assert.equal(limb.opacity, 0.4);
  assert.equal(limb.transparent, true);
  assert.equal(limb.version, v + 1);
  limb.opacity = 0.9;
  assert.equal(src.opacity, 0.9, 'and writes reach the source');
});

// Bars from 29 Nov: apart, a grunt cost 43 draws and 42 shadow draws, an archer 70 and 69. Rigid parts
// joined and the limbs skinned, 19 and 15, 38 and 20 (and since 4 Dec no shadow draws, one blob). A little room for a new part; a figure that comes
// apart again fails.
ok('a grunt and an archer cost under half the draws they did apart', () => {
  const grunt = count(figure('grunt').view);
  const archer = count(figure('archer').view);
  assert.ok(grunt.draws + grunt.shadows <= 40, `grunt ${grunt.draws} + ${grunt.shadows}`);
  assert.ok(archer.draws + archer.shadows <= 64, `archer ${archer.draws} + ${archer.shadows}`);
});

// The 3 Dec desktop rerun: the moon's shadow pass was a third of the crowded frame (97 to 103 fps
// with it off against 62 to 78), and enemy shadows alone were most of it. Enemies cast nothing now
// and draw one blob each, the crowd's blobs on one material.
ok('an enemy casts no shadow and draws one shared blob under its feet', () => {
  const blobs = new Set<THREE.Material>();
  let total = 0;
  for (const kind of KINDS) {
    const { view, e } = figure(kind);
    const c = count(view);
    assert.equal(c.shadows, 0, `${kind} casts ${c.shadows}`);
    let n = 0;
    view.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry) {
        n++;
        blobs.add(o.material as THREE.Material);
      }
    });
    assert.equal(n, 1, `${kind}: one blob`);
    total += c.shadows;
    // Under a hop the blob stays on the floor.
    view.update(e, { ...e, y: 1.2 }, 1, 1 / 60, 0.1);
    view.root.updateMatrixWorld(true);
    view.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry) {
        const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
        assert.ok(Math.abs(p.y - 0.02) < 1e-6, `${kind}: blob at ${p.y}`);
      }
    });
    view.dispose();
  }
  assert.equal(blobs.size, 1, 'one material for every blob');
  assert.equal(total, 0);
  tuning.look.enemyBlobShadows = false;
  const old = count(figure('grunt').view);
  tuning.look.enemyBlobShadows = true;
  assert.ok(old.shadows > 0, 'with the switch off a grunt casts its own shadow again');
});
