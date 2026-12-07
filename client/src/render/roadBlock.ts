import * as THREE from 'three';

/** What closes a road's ambush (towns.md, "The road"): a fallen tree or an overturned cart, not a portcullis. */
export type Blockade = 'tree' | 'cart';

/**
 * Which blockade a shut way gets: by its room and side, so every browser draws the same one and the two
 * ways out of one clearing tend to differ. Only the look: the collider is the gate's as below ground.
 */
export function blockadeFor(gateId: string): Blockade {
  let h = 0;
  for (let i = 0; i < gateId.length; i++) h = (Math.imul(h, 31) + gateId.charCodeAt(i)) | 0;
  return (h >>> 0) % 3 === 0 ? 'cart' : 'tree';
}

/**
 * A blockade across a doorway `len` long, lying along x (or z), centred on its group's origin at the
 * ground; built once. Low enough to read as a thing in the way, longer than the doorway so it meets the
 * walls on either side.
 */
export function buildBlockade(kind: Blockade, len: number, alongX: boolean, bark: THREE.Material, leaves: THREE.Material, wood: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const span = len + 0.8;
  if (kind === 'tree') {
    // The trunk on its side, a root plate at one end and a crown of leaves spilling past the other.
    const r = 0.45;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r, span, 9), bark);
    trunk.rotation.z = Math.PI / 2;
    trunk.position.y = r;
    g.add(trunk);
    const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 9), bark);
    roots.rotation.z = Math.PI / 2;
    roots.position.set(-span / 2, 0.95, 0);
    g.add(roots);
    [
      [span / 2 + 0.2, 1.1, 0.3, 1.1],
      [span / 2 - 0.6, 0.95, -0.5, 0.9],
      [span / 2 - 0.3, 1.3, 0.6, 0.8],
    ].forEach(([x, y, z, s]) => {
      const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), leaves);
      tuft.position.set(x, y, z);
      g.add(tuft);
    });
    // Two snapped branches standing up from the trunk, so it reads as a tree and not a log.
    [
      [-0.6, 0.35],
      [0.9, -0.4],
    ].forEach(([x, lean]) => {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.1, 6), bark);
      branch.position.set(x, r * 2 + 0.4, 0);
      branch.rotation.x = lean;
      g.add(branch);
    });
  } else {
    // The cart on its side: its bed standing as a wall of planks, a wheel up in the air, one under it.
    const bed = new THREE.Mesh(new THREE.BoxGeometry(span, 1.3, 0.35), wood);
    bed.position.set(0, 0.65, 0);
    bed.rotation.x = 0.12;
    g.add(bed);
    for (const x of [-span / 4, span / 4]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 12), bark);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.75, 0.3);
      g.add(wheel);
    }
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.0), wood);
    shaft.position.set(span / 2 - 0.3, 0.15, -0.9);
    shaft.rotation.y = 0.4;
    g.add(shaft);
    for (const [x, z] of [[-1.0, -0.7], [0.6, -0.8]]) {
      const sack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), bark);
      sack.position.set(x, 0.3, z);
      g.add(sack);
    }
  }
  if (!alongX) g.rotation.y = Math.PI / 2;
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}
