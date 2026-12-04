// The frame clock counts wall time once when the keep-alive worker and a late
// animation frame both step it (critic, 4 Dec).
import { stepFrameClock } from '../client/src/game/frameClock';

let last = 0;
let sum = 0;
let wall = 0;
// The rule before: negative steps clamped to 0 but the clock set to the earlier stamp.
let oldLast = 0;
let oldSum = 0;
const oldStep = (now: number) => {
  oldSum += Math.max(0, (now - oldLast) / 1000);
  oldLast = now;
};
// A page whose frames run 150 to 470 ms. A frame's callback starts at its stamp
// and blocks the page for its length; the worker's queued message then steps at
// the moment it ends; the next frame is stamped with the vsync it was due at,
// up to a frame earlier than that (Chrome, when rendering is overdue).
let stamp = 0;
for (let i = 0; i < 400; i++) {
  oldStep(stamp);
  const r = stepFrameClock(last, stamp);
  sum += r.dt;
  last = r.last;
  const end = stamp + 150 + ((i * 97) % 321);
  oldStep(end);
  const s = stepFrameClock(last, end);
  sum += s.dt;
  last = s.last;
  stamp = end - ((i * 7) % 17);
}
wall = last / 1000;
const over = sum / wall - 1;
if (Math.abs(over) > 1e-9) {
  console.error(`frame-clock: counted ${sum.toFixed(3)} s over ${wall.toFixed(3)} s of wall time (${(over * 100).toFixed(2)}%)`);
  process.exit(1);
}
if (oldSum / wall - 1 < 0.01) {
  console.error('frame-clock: the old rule no longer overcounts here, so this check proves nothing');
  process.exit(1);
}
const back = stepFrameClock(1000, 900);
if (back.dt !== 0 || back.last !== 1000) {
  console.error('frame-clock: an earlier stamp moved the clock back');
  process.exit(1);
}
console.log(`frame-clock: ${wall.toFixed(1)} s of stalled frames counted once (the old rule: +${((oldSum / wall - 1) * 100).toFixed(1)}%)`);
