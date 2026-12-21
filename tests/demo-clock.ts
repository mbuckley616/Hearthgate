// A jump's demo is clocked by the world's time, not the page's frames (the critic, 20 Dec: in a page
// under 10 fps the frame clamp slowed the demo while the host held its stick in, so the ember lake's
// 2.5 s walk ran about 5 s and the knight walked into the lava). Run by `npm run check`.
import assert from 'node:assert/strict';
import { JUMPS } from '@hearthgate/shared/game/jumps';
import { JumpDemo, type Basis } from '../client/src/game/jumpDemo';
import { emptyFrame } from '../client/src/input/actions';

// A walk-in demo's shape (`WALK_IN_AND_FIGHT`): wait 1 s, walk 2.5 s, then fight.
const walkIn = JUMPS.find((j) => j.id === 'nave')!.demo;
const steps = JUMPS.find((j) => j.id === 'ember-lake')!.demo;
const basisAt = (yaw: number): Basis => {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return { fx, fz, rx: -fz, rz: fx };
};
const still = basisAt(0.4);

/** World seconds the stick is held forward, and the attack presses in the first fight step, at a frame every `frame` s. */
function play(frame: number, from = 3.2) {
  const demo = new JumpDemo(walkIn);
  let walked = 0;
  let presses = 0;
  for (let t = from; t < from + 5; t += frame) {
    const f = demo.frame(t, emptyFrame(), still, null);
    if (f.move.y > 0) walked += frame;
    const into = t - from;
    if (into >= 3.5 && into < 5 && f.pressed.has('attack')) presses++;
  }
  return { walked, presses };
}

for (const fps of [60, 20, 8, 5]) {
  const { walked, presses } = play(1 / fps);
  assert.ok(Math.abs(walked - 2.5) <= 1 / fps + 1e-9, `${fps} fps: walked ${walked.toFixed(2)} s of world time, not 2.5`);
  assert.ok(presses >= 3 && presses <= 4, `${fps} fps: ${presses} attack presses in 1.5 s, not a press each half second`);
}
console.log('ok    a walk-in demo walks 2.5 s of world time at 60, 20, 8 and 5 fps, pressing attack each half second');

// The camera turning in the fight leaves the demo's walk and aim where its first frame pointed (the
// critic, 20 Dec: a stick turned with the real camera walked the knight's strings round into the lava).
{
  const demo = new JumpDemo(walkIn);
  demo.frame(0, emptyFrame(), still, null);
  for (const yaw of [0.4, 1.3, -2, 3]) {
    const b = basisAt(yaw);
    const f = demo.frame(2, emptyFrame(), b, null);
    const wx = b.fx * f.move.y + b.rx * f.move.x, wz = b.fz * f.move.y + b.rz * f.move.x;
    assert.ok(Math.hypot(wx - still.fx, wz - still.fz) < 1e-9, `camera at ${yaw}: walks (${wx.toFixed(2)}, ${wz.toFixed(2)})`);
    assert.deepEqual(demo.aim, { x: still.fx, z: still.fz });
  }
  console.log('ok    a turning camera leaves the walk and the aim on the first frame\'s heading');
}

// A `home` step walks back to where the hero stood as the demo began, and lets go there.
{
  const demo = new JumpDemo(steps);
  const homeAt = steps.findIndex((d) => d.home);
  assert.ok(homeAt > 0, 'the ember lake demo has a home step');
  // The walk onto the causeway holds until the fight begins (Session 538), then home is where it began.
  demo.frame(0, emptyFrame(), still, { x: 2, z: -3 });
  assert.notDeepEqual(demo.frame(6, emptyFrame(), still, { x: 4, z: -1 }).move, { x: 0, y: 0 }, 'still walking in at 6 s with no fight');
  demo.frame(6.5, emptyFrame(), still, { x: 4, z: -1 }, true);
  const f = demo.frame(6.7, emptyFrame(), still, { x: 5, z: -1 }, true);
  const wx = still.fx * f.move.y + still.rx * f.move.x, wz = still.fz * f.move.y + still.rz * f.move.x;
  assert.ok(Math.abs(wx + 1) < 1e-9 && Math.abs(wz) < 1e-9, `walks home (${wx.toFixed(2)}, ${wz.toFixed(2)})`);
  assert.deepEqual(demo.frame(6.8, emptyFrame(), still, { x: 4.2, z: -1 }, true).move, { x: 0, y: 0 });
  console.log('ok    the walk in holds until the fight; a home step walks back to where it began and lets go there');
}

// A key from the person watching still ends it.
const demo = new JumpDemo(steps);
demo.frame(0, emptyFrame(), still, null);
const real = emptyFrame();
real.move = { x: 1, y: 0 };
assert.deepEqual(demo.frame(0.1, real, still, null).move, { x: 1, y: 0 });
assert.equal(demo.running, false);
assert.equal(demo.aim, null);
console.log('ok    a real key takes over');
