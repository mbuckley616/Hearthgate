// The floor's boss is built with the level (the critic, 19 Dec: the Briar Heart's view, built and first drawn on
// the frame it entered the snapshot, cost a 300 to 417 ms frame). `floorBoss` names the hall's boss only on a floor
// with a boss hall; `EnemiesView.ready` builds its figure for the warm-up, the boss takes that very figure when it
// arrives, and a spare the next level does not want is disposed. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { arena, buildWorld } from '@hearthgate/shared/level/arena';
import { buildFloorWorld, floorLevel } from '@hearthgate/shared/level/floor';
import { createEnemy } from '@hearthgate/shared/sim/enemies';
import { floorBoss } from '@hearthgate/shared/sim/floorRun';
import { createSimState } from '@hearthgate/shared/sim/world';
import { EnemiesView } from '../client/src/render/EnemyView';
import { Palette } from '../client/src/render/props';

// The `briar-stones` hall (a Ruins run's last floor), the floor before it, a Crypt run's last floor, the arena.
const hall = buildFloorWorld(floorLevel({ seed: 1001, floor: 3, floors: 3, pieces: 24, type: 'druidRuins' }));
assert.equal(floorBoss(hall), 'briarHeart', "a Ruins run's last floor wakes the Briar Heart");
assert.equal(floorBoss(buildFloorWorld(floorLevel({ seed: 1001, floor: 2, floors: 3, pieces: 24, type: 'druidRuins' }))), undefined, 'a floor before the last has no boss');
assert.equal(floorBoss(buildFloorWorld(floorLevel({ seed: 303, floor: 3, floors: 3, pieces: 28 }))), 'warden', "a Crypt run's last floor wakes the Warden");
assert.equal(floorBoss(buildWorld(arena)), undefined, 'the arena builds no spare');

const view = new EnemiesView(new Palette(new THREE.Texture()));
const disposed = new Set<THREE.Material>();
const watch = (root: THREE.Object3D) =>
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.material as THREE.Material).addEventListener('dispose', () => disposed.add(o.material as THREE.Material));
  });

const [heart] = view.ready(['briarHeart']);
assert.ok(heart instanceof THREE.Group && heart.children.length > 0, 'the spare is a built figure');
assert.equal(view.ready(['briarHeart'])[0], heart, 'warming the same level again keeps the same spare');
assert.equal(view.group.children.length, 0, 'the spare is not drawn among the enemies before the boss arrives');

const world = buildWorld(arena);
const sim = createSimState(arena, [], world);
const boss = { ...createEnemy(sim, world, 'briarHeart', 0, -9, 0), id: 7 };
view.update([boss], [boss], 1, 1 / 60, 0);
assert.equal(view.group.children[0], heart, 'the boss takes the figure built with the level');
assert.deepEqual(view.spareKinds, [], 'a spare is taken once');

// A second Heart (or the next floor's) builds its own.
const again = { ...boss, id: 8 };
view.update([boss, again], [boss, again], 1, 1 / 60, 0);
assert.notEqual(view.group.children[1], heart, 'a second of the kind is a new figure');

// A spare the next level does not want is given back.
const [warden] = view.ready(['warden']);
watch(warden);
view.ready([]);
assert.deepEqual(view.spareKinds, [], 'the next level drops the old spare');
assert.ok(disposed.size > 0, "the dropped spare's materials are disposed (but for each program's kept one)");
console.log('ok    the boss figure built with its floor: briarHeart on the Ruins hall, taken on arrival, dropped by the next level');
