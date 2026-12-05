// The boss bar's lessons without words (menus 8): a notch at each phase's share of health, so a player sees how
// many phases are left, and the Wardstones standing while the Mason is Bound. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '../shared/src/config/tuning';
import type { EnemyState } from '../shared/src/sim/types';
import { bossPhaseMarks, wardstonesStanding } from '../client/src/ui/bossBar';

for (const kind of ['warden', 'king', 'gravehand', 'grubnose', 'mason'] as const) {
  const marks = bossPhaseMarks(kind);
  assert.equal(marks.length, 2, `${kind}: two notches, one for each phase to come`);
  assert.ok(marks[0] > marks[1] && marks[1] > 0 && marks[0] < 1, `${kind}: inside the bar, phase 2 before phase 3`);
}
assert.deepEqual(bossPhaseMarks('warden'), [tuning.warden.phase2At, tuning.warden.phase3At], "the Warden's own thresholds");
tuning.warden.threePhases = false;
assert.deepEqual(bossPhaseMarks('warden'), [0.5], "the slice's Warden roars once, at half");
tuning.warden.threePhases = true;
assert.deepEqual(bossPhaseMarks('knight'), [], 'a crowned guard has no phases');

const stone = (ai: string) => ({ kind: 'wardstone', ai }) as EnemyState;
assert.equal(wardstonesStanding({ enemies: [stone('idle'), stone('idle'), stone('dead'), { kind: 'mason', ai: 'chase' } as EnemyState] }), 2, 'the stones standing, not the fallen');
assert.equal(wardstonesStanding({ enemies: [] }), 0);

tuning.look.bossBarIcons = false;
assert.deepEqual(bossPhaseMarks('king'), [], 'the switch off: no notches');
assert.equal(wardstonesStanding({ enemies: [stone('idle')] }), 0, 'the switch off: the words come back instead');
tuning.look.bossBarIcons = true;
console.log('ok    boss bar: a notch a phase, the Wardstones counted');
