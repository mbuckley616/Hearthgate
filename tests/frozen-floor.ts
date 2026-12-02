// The floor's stone keeps the matrices it was built with (render/freeze.ts, `look.freezeStatic`; the
// backlog's "regular graphics cost too much frame rate": on the GTX 1660 Super the crowded room's
// frame was three's per-object work, `updateMatrixWorld` first, 1 Dec). Builds generated floors (a
// treasure room's gate, lava, the Warden's hall) frozen and not, each with its props, in a scene as
// the game's, steps them through a room shutting and opening, the light pool following a hero across
// the floor and the flames flickering, and asks that every object sits in the same place in both on
// every frame, and that the frozen scene leaves few objects for three to recompose. Run by `npm run check`.
import './canvas-stub';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tuning } from '@hearthgate/shared/config/tuning';
import { buildFloorWorld, floorLevel } from '@hearthgate/shared/level/floor';
import type { FloorSpec } from '@hearthgate/shared/level/generate';
import { FloorView } from '../client/src/render/FloorView';
import { freezeScene } from '../client/src/render/freeze';
import { PropView } from '../client/src/render/PropView';

const SPECS: FloorSpec[] = [
  { seed: 11, pieces: 24, floor: 1, floors: 3 },
  { seed: 303, pieces: 28, floor: 3, floors: 3 },
  { seed: 505, pieces: 50, floor: 5, floors: 5 },
];

function build(spec: FloorSpec, frozen: boolean) {
  tuning.look.freezeStatic = frozen;
  const world = buildFloorWorld(floorLevel(spec));
  const floor = new FloorView(world);
  const smash = world.level.dungeon?.smashable;
  const props = smash ? new PropView(smash) : null;
  const scene = new THREE.Scene();
  if (frozen) freezeScene(scene);
  scene.add(floor.group);
  if (props) scene.add(props.group);
  tuning.look.freezeStatic = true;
  return { world, floor, props, scene };
}

let checked = 0;
for (const spec of SPECS) {
  const a = build(spec, false);
  const b = build(spec, true);
  const rooms = [...(a.floor as unknown as { gates: Map<number, unknown> }).gates.keys()];
  // Each fire flickers from its own random phase; both floors take the first's.
  const firesA = (a.floor as unknown as { fires: { phase: number }[] }).fires;
  (b.floor as unknown as { fires: { phase: number }[] }).fires.forEach((x, i) => (x.phase = firesA[i].phase));
  const pieces = a.world.level.dungeon!.pieces;
  const objsA: THREE.Object3D[] = [];
  const objsB: THREE.Object3D[] = [];
  a.scene.traverse((o) => objsA.push(o));
  b.scene.traverse((o) => objsB.push(o));
  assert.equal(objsA.length, objsB.length);
  const autoA = objsA.filter((o) => o.matrixAutoUpdate).length;
  const autoB = objsB.filter((o) => o.matrixAutoUpdate).length;
  // A room shut, then open; the hero walking piece to piece so the eight lights move from fire to fire.
  for (let f = 0; f < 240; f++) {
    const shut = f < 120 ? (rooms[0] ?? -1) : -1;
    const p = pieces[Math.floor(f / 20) % pieces.length];
    const at = new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0);
    for (const s of [a, b]) {
      s.floor.sync(shut, at, f < 60 ? 2 : 0, f < 180 ? [] : rooms);
      s.floor.update(1 / 60, f / 60, new Set());
      s.props?.update(undefined, f / 60, f / 60);
      s.scene.updateMatrixWorld();
    }
    for (let i = 0; i < objsA.length; i++) {
      const x = objsA[i].matrixWorld.elements;
      const y = objsB[i].matrixWorld.elements;
      for (let k = 0; k < 16; k++) assert.ok(Math.abs(x[k] - y[k]) < 1e-9, `seed ${spec.seed}, frame ${f}: ${objsB[i].type} ${i} is drawn elsewhere frozen`);
      assert.equal(objsA[i].visible, objsB[i].visible);
    }
    checked++;
  }
  const gateMoved = rooms.length > 0;
  if (process.argv.includes('--print')) console.log(`seed ${spec.seed}: ${objsA.length} objects, recomposed a frame ${autoA} to ${autoB}${gateMoved ? '' : ' (no fight room)'}`);
  // What is left to recompose is the gates, the lights and the flames.
  assert.ok(autoB < objsB.length * 0.25, `seed ${spec.seed}: ${autoB} of ${objsB.length} objects still recomposed every frame`);
}

// Taken out, the gates would stay up when frozen: the check above must see that.
{
  const spec = SPECS[0];
  const b = build(spec, true);
  const rooms = [...(b.floor as unknown as { gates: Map<number, { group: THREE.Group }[]> }).gates.entries()];
  assert.ok(rooms.length > 0);
  const gate = rooms[0][1][0].group;
  assert.equal(gate.matrixAutoUpdate, true, 'a gate the view drops must keep updating');
  gate.matrixAutoUpdate = false;
  const before = gate.matrixWorld.elements[13];
  for (let f = 0; f < 60; f++) {
    b.floor.sync(rooms[0][0], new THREE.Vector3(), 0, []);
    b.floor.update(1 / 60, f / 60, new Set());
    b.scene.updateMatrixWorld();
  }
  assert.equal(gate.matrixWorld.elements[13], before, 'a frozen gate does not drop, so the frame comparison would catch one');
}

console.log(`frozen floor: ${SPECS.length} floors drawn the same frozen over ${checked} frames`);
