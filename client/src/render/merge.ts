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
