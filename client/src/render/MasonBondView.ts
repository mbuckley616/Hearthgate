import * as THREE from 'three';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { EnemyState } from '@hearthgate/shared/sim/types';
import { glowMaterial } from './props';

/** More bonds than the Mason ever raises stones (`mason.wardstones`), so the pool never runs short. */
const POOL = 6;
/** The magic colour of the telegraph language (violet), the Wardstone's own gem. */
const VIOLET = 0xa070ff;
/** Where a bond leaves a stone: its gem (EnemyView's wardstone, 2.5 m). */
const GEM_Y = 2.5;
/** Where it meets the Mason: its chest, two thirds of its height. */
const CHEST = 0.66;

/**
 * The Ossuary Mason's Bound, drawn (Michael, 7 Dec, `?jump=mason`: "glowing or have lines of energy
 * that connect to the boss / give him a shield that goes away after all 3 are destroyed"). A bond of
 * light from each standing Wardstone's gem to the Mason's chest, and a ward round the Mason while
 * any stands; a stone that falls takes its bond, and the last takes the ward. The rule is the sim's
 * (`masonBound`); this only reads the snapshot. Meshes built once, stretched per frame.
 */
export class MasonBondView {
  readonly group = new THREE.Group();
  private bonds: { core: THREE.Mesh; glow: THREE.Mesh }[] = [];
  private ward: THREE.Mesh;
  private wardMat: THREE.MeshBasicMaterial;
  private coreMat: THREE.MeshBasicMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly dir = new THREE.Vector3();

  constructor() {
    // A unit cylinder along y from 0 to 1, stretched and turned onto each bond.
    const beam = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    beam.translate(0, 0.5, 0);
    this.coreMat = glowMaterial(0xd8c4ff, 0.9);
    this.glowMat = glowMaterial(VIOLET, 0.25);
    for (let i = 0; i < POOL; i++) {
      const core = new THREE.Mesh(beam, this.coreMat);
      const glow = new THREE.Mesh(beam, this.glowMat);
      core.visible = glow.visible = false;
      core.frustumCulled = glow.frustumCulled = false;
      this.group.add(core, glow);
      this.bonds.push({ core, glow });
    }
    this.wardMat = glowMaterial(VIOLET, 0.07);
    this.wardMat.side = THREE.DoubleSide;
    this.ward = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.wardMat);
    this.ward.visible = false;
    this.group.add(this.ward);
  }

  /** `prev` and `curr` are the two snapshots the enemies are drawn between, `alpha` the way through. */
  update(prev: readonly EnemyState[], curr: readonly EnemyState[], alpha: number, time: number): void {
    let n = 0;
    let mason: EnemyState | undefined;
    if (tuning.look.masonBonds) {
      // The Bound rule's own reading (`masonBound`): the first Mason standing, every Wardstone standing.
      mason = curr.find((o) => o.kind === 'mason' && o.ai !== 'dead');
      if (mason) {
        const was = prev.find((o) => o.id === mason!.id) ?? mason;
        const h = tuning.mason.height;
        this.to.set(was.x + (mason.x - was.x) * alpha, was.y + (mason.y - was.y) * alpha + h * CHEST, was.z + (mason.z - was.z) * alpha);
        for (const s of curr) {
          if (n >= POOL) break;
          if (s.kind !== 'wardstone' || s.ai === 'dead') continue;
          this.from.set(s.x, s.y + GEM_Y, s.z);
          this.stretch(this.bonds[n++], time + s.id * 0.7);
        }
      }
    }
    for (let i = n; i < POOL; i++) this.bonds[i].core.visible = this.bonds[i].glow.visible = false;
    // Bound while any stone stands: the ward goes with the last bond.
    this.ward.visible = n > 0;
    if (n > 0) {
      const h = tuning.mason.height;
      const r = Math.max(tuning.mason.radius * 1.9, h * 0.62);
      this.ward.position.set(this.to.x, this.to.y - h * 0.16, this.to.z);
      this.ward.scale.set(r, h * 0.68, r);
      this.ward.rotation.y = time * 0.4;
      this.wardMat.opacity = 0.06 + 0.03 * Math.sin(time * 3);
    }
    // The bonds hum together; each one's own flicker is in its width.
    this.glowMat.opacity = 0.22 + 0.08 * Math.sin(time * 5);
  }

  /** How many bonds are drawn, and whether the ward is (for the check in tests/). */
  drawn(): { bonds: number; ward: boolean } {
    return { bonds: this.bonds.filter((b) => b.core.visible).length, ward: this.ward.visible };
  }

  private stretch(b: { core: THREE.Mesh; glow: THREE.Mesh }, phase: number): void {
    this.dir.subVectors(this.to, this.from);
    const len = this.dir.length();
    if (len < 0.01) {
      b.core.visible = b.glow.visible = false;
      return;
    }
    this.dir.divideScalar(len);
    const w = 1 + 0.25 * Math.sin(phase * 7);
    this.lay(b.core, 0.04 * w, len);
    this.lay(b.glow, 0.16 * w, len);
  }

  private lay(m: THREE.Mesh, r: number, len: number): void {
    m.visible = true;
    m.position.copy(this.from);
    m.quaternion.setFromUnitVectors(this.up, this.dir);
    m.scale.set(r, len, r);
  }
}
