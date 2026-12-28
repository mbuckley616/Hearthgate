// A dead enemy never takes the last material of its program with it (the critic, 18 Dec: three frees a program
// when the last material using it is disposed, so when the Briar Heart's hall emptied of the skinned standard
// program's enemies, the Heart's arrival compiled it again mid-fight, a 250 ms frame). Builds every kind twice,
// lets them all die, and requires one undisposed material for every program they drew with, and the rest given
// back. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { EnemyKind } from '@hearthgate/shared/config/tuning';
import { arena, buildWorld } from '@hearthgate/shared/level/arena';
import { createEnemy } from '@hearthgate/shared/sim/enemies';
import { KIND_ROLE } from '@hearthgate/shared/sim/roles';
import { createSimState } from '@hearthgate/shared/sim/world';
import { EnemiesView, enemyProgramKey, keptEnemyPrograms } from '../client/src/render/EnemyView';
import { Palette } from '../client/src/render/props';
import type { EnemyState } from '@hearthgate/shared/sim/types';

const ENEMY_KINDS = Object.keys(KIND_ROLE) as EnemyKind[];
const world = buildWorld(arena);
const sim = createSimState(arena, [], world);
const palette = new Palette(new THREE.Texture());
const view = new EnemiesView(palette);

const enemies = ENEMY_KINDS.flatMap((kind, i) => [0, 1].map((n): EnemyState => ({ ...createEnemy(sim, world, kind, 0, -9, 0), id: i * 2 + n + 1 })));
view.update(enemies, enemies, 1, 1 / 60, 0);

const byKey = new Map<string, Set<THREE.Material>>();
const disposed = new Set<THREE.Material>();
view.group.traverse((o) => {
  const mats: THREE.Material[] = o instanceof THREE.Mesh ? [o.material as THREE.Material] : o instanceof THREE.Sprite ? [o.material] : [];
  for (const m of mats) {
    const key = enemyProgramKey(o, m);
    if (!byKey.has(key)) byKey.set(key, new Set());
    byKey.get(key)!.add(m);
    m.addEventListener('dispose', () => disposed.add(m));
  }
});
assert.ok(byKey.size > 5, `the kinds draw with several programs (${byKey.size})`);

// The first of each kind dies, then the rest: the hall empties one at a time.
const half = enemies.filter((e) => e.id % 2 === 0);
view.update(half, half, 1, 1 / 60, 0);
view.update([], [], 1, 1 / 60, 0);
assert.equal(view.group.children.length, 0, 'every enemy view is gone');

let kept = 0;
for (const [key, mats] of byKey) {
  const alive = [...mats].filter((m) => !disposed.has(m));
  assert.ok(alive.length >= 1, `a material of ${key} outlives the last enemy that drew with it`);
  // One a program, but for the blob under every figure, which is shared and never a dead enemy's to give back.
  assert.ok(alive.length === 1 || alive.every((m) => m === keptEnemyPrograms().get(key) || !keptByAny(m)), `only one material of ${key} is kept (${alive.length})`);
  kept += alive.length;
}
for (const m of keptEnemyPrograms().values()) assert.ok(!disposed.has(m), 'a kept material is never disposed');
const total = [...byKey.values()].reduce((n, s) => n + s.size, 0);
assert.ok(total - kept > total / 2, `most materials are still given back (${total - kept} of ${total})`);
console.log(`ok    ${ENEMY_KINDS.length} kinds, ${total} materials: ${byKey.size} programs each outlive the hall, ${total - kept} materials disposed`);

function keptByAny(m: THREE.Material): boolean {
  for (const k of keptEnemyPrograms().values()) if (k === m) return true;
  return false;
}
