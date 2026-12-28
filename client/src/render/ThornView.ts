import * as THREE from 'three';
import { tuning } from '@hearthgate/shared/config/tuning';
import { thornPosts } from '@hearthgate/shared/sim/briarHeart';
import type { ThornRing } from '@hearthgate/shared/sim/types';

/** The most posts drawn at once: a wall of the panel's widest ring at its closest spacing. */
const POSTS = 160;
/** A wall bursts up out of the floor this fast, and withers over its last half second. */
const RISE_S = 0.2;
const SINK_S = 0.5;
const BARK = 0x3d4a22;
const THORN = 0x7a5a2e;

/**
 * The Briar Heart's bramble walls (towns 6): a ring of thorn clumps, built once as two instanced
 * meshes and placed where the snapshot's wall has its posts (`thornPosts`, the sim's own), so what is
 * drawn is the wall the server and prediction collide with, gaps and all.
 */
export class ThornView {
  readonly group = new THREE.Group();
  private clumps: THREE.InstancedMesh;
  private spikes: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  /** The wall the posts were worked out for, so a snapshot's copy of the same wall reuses them. */
  private shownId = -1;
  private posts: { x: number; z: number }[] = [];

  constructor() {
    const clump = new THREE.CylinderGeometry(0.75, 1, 1, 7);
    clump.translate(0, 0.5, 0);
    const spike = new THREE.ConeGeometry(0.16, 1, 5);
    spike.translate(0, 0.5, 0);
    this.clumps = new THREE.InstancedMesh(clump, new THREE.MeshStandardMaterial({ color: BARK, roughness: 0.95 }), POSTS);
    this.spikes = new THREE.InstancedMesh(spike, new THREE.MeshStandardMaterial({ color: THORN, roughness: 0.7 }), POSTS * 2);
    this.clumps.count = 0;
    this.spikes.count = 0;
    this.group.add(this.clumps, this.spikes);
  }

  update(thorns: readonly ThornRing[] | undefined, time: number): void {
    const b = tuning.briarHeart;
    const r = thorns?.find((w) => w.until > time);
    if (!r) {
      this.clumps.count = 0;
      this.spikes.count = 0;
      this.shownId = -1;
      return;
    }
    if (r.id !== this.shownId) {
      this.posts = thornPosts(r).slice(0, POSTS);
      this.shownId = r.id;
    }
    const age = time - (r.until - b.thornLifeMs / 1000);
    const up = Math.min(1, Math.max(0, age / RISE_S), Math.max(0, (r.until - time) / SINK_S));
    const h = Math.max(0.01, b.thornHeightM * up);
    const w = b.thornPostRadius * 1.1;
    const d = this.dummy;
    this.posts.forEach((p, i) => {
      // Each clump a little different (by its place in the ring), so the wall reads as growth, not a fence.
      const jig = Math.sin(i * 12.9898) * 0.5 + 0.5;
      d.position.set(p.x, r.y, p.z);
      d.rotation.set(0, i * 1.7, 0);
      d.scale.set(w, h * (0.85 + jig * 0.25), w);
      d.updateMatrix();
      this.clumps.setMatrixAt(i, d.matrix);
      for (let k = 0; k < 2; k++) {
        const a = i * 2.3 + k * Math.PI;
        d.position.set(p.x + Math.sin(a) * w * 0.6, r.y + h * (0.3 + 0.35 * k), p.z + Math.cos(a) * w * 0.6);
        d.rotation.set(Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1);
        d.scale.set(1, 0.6 * up, 1);
        d.updateMatrix();
        this.spikes.setMatrixAt(i * 2 + k, d.matrix);
      }
    });
    this.clumps.count = this.posts.length;
    this.spikes.count = this.posts.length * 2;
    this.clumps.instanceMatrix.needsUpdate = true;
    this.spikes.instanceMatrix.needsUpdate = true;
  }
}
