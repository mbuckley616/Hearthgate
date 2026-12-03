import * as THREE from 'three';

/**
 * Stop three recomposing the transforms of a level's parts that never move (the backlog's "regular
 * graphics cost too much frame rate"). On the GTX 1660 Super the crowded room's frame was three's
 * per-object work on the CPU, `updateMatrixWorld` the largest of it (1 Dec): every one of the scene's
 * 3,800 objects composed its matrix from position, rotation and scale and multiplied it by its
 * parent's, every frame, and a generated floor is about 1,850 of them, all stone.
 *
 * Everything under `root` but `moving` (what the view's update writes a transform to: a gate it
 * drops, a light it carries, a flame it flickers) keeps the matrix it has now and is skipped by the
 * walk. A moving object's own children may be frozen: their place on it never changes, and a moving
 * parent still carries them. Call it once, at the end of the view's constructor; a transform set on a
 * frozen object after that is not drawn.
 */
export function freezeStatic(root: THREE.Object3D, moving: Iterable<THREE.Object3D | null>): void {
  const keep = new Set(moving);
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!keep.has(o)) o.matrixAutoUpdate = false;
  });
}

/**
 * The scene itself never moves; left to update, its matrix would be composed each frame and mark
 * every object under it to multiply its world matrix again, frozen or not.
 */
export function freezeScene(scene: THREE.Scene): void {
  scene.updateMatrix();
  scene.updateMatrixWorld(true);
  scene.matrixAutoUpdate = false;
}
