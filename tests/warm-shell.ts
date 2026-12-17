// The frost shell is readied with the level whether or not an enemy is built yet (the critic, 17 Dec: in
// `briar-stones` the warm-up ran before the first snapshot built the hall's enemies, and the first freeze
// compiled the shell's program mid-fight, a 283 to 300 ms frame). The warm-up's own shell must be shown and
// built exactly as every kind's, so the program it compiles is the one a freeze draws. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { EnemyKind } from '@hearthgate/shared/config/tuning';
import { EnemyView, frostShellWarm } from '../client/src/render/EnemyView';
import { Palette } from '../client/src/render/props';

const KINDS: EnemyKind[] = ['grunt', 'archer', 'brute', 'warden', 'thornling', 'briarSpitter', 'tuskedBoar', 'mossbackTreant', 'thornWarden', 'groveSpeaker', 'stoneSinger', 'barkElder', 'briarHeart'];
const palette = new Palette(new THREE.Texture());

/** What three keys a program on, of a mesh and its material: the material whole but its id, and the mesh's kind. */
function programOf(m: THREE.Mesh): string {
  const mat = (m.material as THREE.Material).toJSON() as Record<string, unknown>;
  delete mat.uuid;
  delete mat.metadata;
  const geo = Object.keys(m.geometry.attributes).sort().join(',');
  return JSON.stringify({ mat, geo, skinned: (m as THREE.SkinnedMesh).isSkinnedMesh === true, instanced: (m as THREE.InstancedMesh).isInstancedMesh === true });
}

const warm = frostShellWarm();
assert.equal(warm.name, 'frost-shell');
assert.ok(warm.visible, 'the warm-up draws only what is shown');
assert.equal(frostShellWarm(), warm, 'one for the page, so its program is never disposed');
console.log('ok    the warm-up has a shown frost shell of its own, one for the page');

for (const kind of KINDS) {
  const view = new EnemyView(kind, palette);
  const shells: THREE.Mesh[] = [];
  view.root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.name === 'frost-shell') shells.push(o);
  });
  assert.equal(shells.length, 1, `${kind} has one frost shell`);
  assert.equal(programOf(shells[0]), programOf(warm), `${kind}'s shell draws with the warm-up's program`);
  assert.equal(shells[0].castShadow, warm.castShadow, `${kind}'s shell casts a shadow as the warm-up's does`);
}
console.log(`ok    ${KINDS.length} kinds' frost shells are the warm-up's, program for program`);
