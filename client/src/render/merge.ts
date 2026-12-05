import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Join a figure's rigid parts into one mesh per parent and material (the backlog's "regular graphics
 * cost too much frame rate"). On a GTX 1660 Super the frame was draw calls, not pixels: every part of
 * an enemy figure was its own draw and its own shadow draw, about 2,800 a frame with 20 enemies
 * (29 Nov, `tests/frame-cost.ts`). Parts that ride one bone in one material never move apart, so they
 * cost one draw as well as fifty.
 *
 * Only leaves are joined: a mesh with no children, shown, under the same parent, with the same
 * material, shadow flags and render order as its partners. Anything the view keeps a handle on
 * (`keep`: a limb it poses, a glint it lights, a sack it shows) stays its own mesh, as does anything
 * invisible at build time, since only the view knows when it shows. The joined mesh takes the first
 * part's place among its parent's children, so a view that reads `children[0]` reads the same part's
 * group. Call it once, after the figure is built and before its first draw.
 */
export function mergeRigidParts(root: THREE.Object3D, keep: Set<THREE.Object3D>): void {
  const parents: THREE.Object3D[] = [];
  root.traverse((o) => parents.push(o));
  for (const parent of parents) {
    const groups = new Map<string, THREE.Mesh[]>();
    for (const c of parent.children) {
      if (!joinable(c, keep)) continue;
      const m = c as THREE.Mesh;
      const mat = m.material as THREE.Material;
      const key = `${mat.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}|${attributeKey(m.geometry)}`;
      const list = groups.get(key);
      if (list) list.push(m);
      else groups.set(key, [m]);
    }
    for (const parts of groups.values()) if (parts.length > 1) join(parent, parts);
  }
}

/**
 * Joins the loose meshes straight under `parent` a material at a time, in two holders by `near` (the
 * village's square and its far-off interiors), so a join never spans both. Groups, meshes with children,
 * hidden meshes and those in `keep` (shown, hidden or moved on their own) stay where they are.
 */
export function joinLoose(parent: THREE.Object3D, keep: Set<THREE.Object3D>, near: (o: THREE.Object3D) => boolean): THREE.Group[] {
  const holders = [new THREE.Group(), new THREE.Group()];
  for (const o of [...parent.children]) {
    if (!(o instanceof THREE.Mesh) || o.type !== 'Mesh' || keep.has(o) || o.children.length > 0 || !o.visible) continue;
    holders[near(o) ? 0 : 1].add(o);
  }
  for (const g of holders) {
    mergeRigidParts(g, new Set());
    parent.add(g);
  }
  return holders;
}

function joinable(o: THREE.Object3D, keep: Set<THREE.Object3D>): boolean {
  if (!(o instanceof THREE.Mesh) || o.type !== 'Mesh') return false;
  if (keep.has(o) || o.children.length > 0 || !o.visible || Array.isArray(o.material)) return false;
  const g = o.geometry as THREE.BufferGeometry;
  return !!g.attributes.position && Object.keys(g.morphAttributes).length === 0;
}

/** The attributes a part carries; only parts with the same set join, so none is dropped or invented. */
function attributeKey(g: THREE.BufferGeometry): string {
  return Object.keys(g.attributes)
    .sort()
    .map((k) => `${k}${g.attributes[k].itemSize}`)
    .join(',');
}

function join(parent: THREE.Object3D, parts: THREE.Mesh[]): void {
  const baked = parts.map((m) => {
    m.updateMatrix();
    const g = (m.geometry as THREE.BufferGeometry).index ? (m.geometry as THREE.BufferGeometry).toNonIndexed() : (m.geometry as THREE.BufferGeometry).clone();
    g.applyMatrix4(m.matrix);
    // A mirrored part (a negative scale) is drawn by three with its front face flipped; baked into the
    // vertices, the mirror would turn it inside out, so its triangles are wound the other way.
    if (m.matrix.determinant() < 0) rewind(g);
    g.clearGroups();
    return g;
  });
  const merged = mergeGeometries(baked, false);
  for (const g of baked) g.dispose();
  if (!merged) return;
  const first = parts[0];
  const joined = new THREE.Mesh(merged, first.material);
  joined.castShadow = first.castShadow;
  joined.receiveShadow = first.receiveShadow;
  joined.renderOrder = first.renderOrder;
  joined.name = 'merged';
  const at = parent.children.indexOf(first);
  for (const m of parts) parent.remove(m);
  parent.children.splice(Math.min(at, parent.children.length), 0, joined);
  joined.parent = parent;
}

function rewind(g: THREE.BufferGeometry): void {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute;
    const n = a.itemSize;
    const arr = a.array as Float32Array;
    for (let t = 0; t + 3 * n <= arr.length; t += 3 * n) {
      for (let k = 0; k < n; k++) {
        const i = t + n + k;
        const j = t + 2 * n + k;
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    }
  }
}

/**
 * Every object a view holds a handle on: its fields, and what lies in its fields' arrays, records and
 * helpers (a Bow's limbs, an arm's elbow) a few levels down, but never an object's children, which are
 * the parts being joined.
 */
export function handles(owner: object, depth = 3): Set<THREE.Object3D> {
  const found = new Set<THREE.Object3D>();
  const seen = new Set<unknown>();
  const walk = (v: unknown, d: number): void => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (v instanceof THREE.Object3D) {
      found.add(v);
      return;
    }
    if (d <= 0 || v instanceof THREE.Material || v instanceof THREE.BufferGeometry || ArrayBuffer.isView(v)) return;
    for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x, d - 1);
  };
  for (const x of Object.values(owner)) walk(x, depth);
  return found;
}

const scratch = new THREE.Vector3();

/**
 * The moon's shadow from a figure's large parts only: a part whose bounding sphere, at the size it is
 * drawn, is under `minRadius` metres (an elbow, a knuckle, an eye) casts none. Its shadow is a few
 * pixels inside a limb's, and each one was a second draw call. Call it after `mergeRigidParts`, so a
 * joined part is judged whole.
 */
export function shadowFromLargeParts(root: THREE.Object3D, minRadius: number): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.castShadow) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    o.getWorldScale(scratch);
    const s = Math.max(Math.abs(scratch.x), Math.abs(scratch.y), Math.abs(scratch.z));
    if (g.boundingSphere!.radius * s < minRadius) o.castShadow = false;
  });
}

/**
 * Draw posed parts (a figure's limbs) as one skinned mesh a parent and material, each part a bone of
 * its own. The view keeps posing the parts as before; they are hidden and their world matrices move
 * the skinned mesh's vertices, so sixteen limb draws become about five. A part's vertices stay in its
 * own space, with identity bind and inverse matrices, so a vertex lands where its part would have
 * drawn it. Parts hidden at build time (a Wraith's legs) are left as they are. Returns the skinned
 * meshes made, for a view that shows and hides its figure (a hero's outfits) to show and hide them.
 */
export function skinParts(parts: THREE.Mesh[]): THREE.SkinnedMesh[] {
  const made: THREE.SkinnedMesh[] = [];
  const groups = new Map<string, THREE.Mesh[]>();
  for (const m of parts) {
    if (!m.parent || !m.visible || m.children.length > 0 || Array.isArray(m.material)) continue;
    const mat = m.material as THREE.Material;
    const key = `${m.parent.uuid}|${mat.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}|${attributeKey(m.geometry)}`;
    const list = groups.get(key);
    if (list) list.push(m);
    else groups.set(key, [m]);
  }
  for (const bones of groups.values()) {
    if (bones.length < 2) continue;
    const pieces = bones.map((m, i) => {
      const src = m.geometry as THREE.BufferGeometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      g.clearGroups();
      const n = g.attributes.position.count;
      const index = new Uint16Array(n * 4);
      const weight = new Float32Array(n * 4);
      for (let v = 0; v < n; v++) {
        index[v * 4] = i;
        weight[v * 4] = 1;
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
      return g;
    });
    const merged = mergeGeometries(pieces, false);
    for (const g of pieces) g.dispose();
    if (!merged) continue;
    const first = bones[0];
    const skinned = new THREE.SkinnedMesh(merged, skinMaterial(first.material as THREE.Material));
    skinned.customDepthMaterial = skinDepth;
    skinned.castShadow = first.castShadow;
    skinned.receiveShadow = first.receiveShadow;
    skinned.renderOrder = first.renderOrder;
    // Its bounds move with the pose; a figure is small and always near its root, so it is never culled.
    skinned.frustumCulled = false;
    skinned.name = 'skinned';
    // A skeleton reads only its bones' world matrices, so the posed parts serve as bones as they are.
    skinned.bind(new THREE.Skeleton(bones as unknown as THREE.Bone[], bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    first.parent!.add(skinned);
    for (const m of bones) m.visible = false;
    made.push(skinned);
  }
  return made;
}

/**
 * A skinned limb's material: its own object, so three does not choose a shader program again on every
 * draw. three keeps one compiled program a material, and on each draw checks it was compiled for that
 * kind of mesh; a material drawn by a figure's rigid parts and by its skinned limbs alike flipped
 * between the two programs on every draw (the 1 Dec desktop profile: the program lookup, about 14% of
 * the crowded frame, though no material changed between frames). Every property but the material's
 * own identity reads and writes the original's, so a hit's flash, a tint, a fade or a `needsUpdate`
 * on the original reaches the limbs as it always did. One a source material, shared by every figure.
 */
export function skinMaterial(source: THREE.Material): THREE.Material {
  const known = skinOf.get(source);
  if (known) return known;
  const m = source.clone();
  for (const k of Object.keys(source)) {
    if (OWN.has(k)) continue;
    Object.defineProperty(m, k, {
      configurable: true,
      enumerable: false,
      get: () => (source as unknown as Record<string, unknown>)[k],
      set: (v: unknown) => {
        (source as unknown as Record<string, unknown>)[k] = v;
      },
    });
  }
  m.name = source.name;
  skinOf.set(source, m);
  sourceOf.set(m, source);
  return m;
}

/** The material a skinned limb's stands for (itself for any other). */
export function sourceMaterial(m: THREE.Material): THREE.Material {
  return sourceOf.get(m) ?? m;
}

/** What stays the limb material's own: its identity, and what three keeps on it about its listeners. */
const OWN = new Set(['uuid', 'id', 'name', 'type', 'userData', '_listeners']);
const skinOf = new WeakMap<THREE.Material, THREE.Material>();
const sourceOf = new WeakMap<THREE.Material, THREE.Material>();

/**
 * The moon's shadow pass draws every caster with one depth material of three's own, which flipped
 * program between the skinned limbs and everything else on every draw just as above; the limbs cast
 * through this one instead.
 */
const skinDepth = new THREE.MeshDepthMaterial();
