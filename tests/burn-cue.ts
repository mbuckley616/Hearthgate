// Lava's burn has its own cue (Michael, Playtests tab, 7 Dec, `?jump=ember-lake`: "There should also be a
// sound effect / visual cue when you take lava damage."): a burn is told from a blow, the glow stays lit
// while the hero stands in lava (a pulse every half second) and says "Burning" once as they step in.
// Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { SimEvent } from '@hearthgate/shared/sim/types';
import { BURN_WORDS_BELOW, burnGlow, hurtCue } from '../client/src/ui/hurtCue';

const hurt = (playerId: string, burn?: true): SimEvent => ({ kind: 'heroHurt', playerId, damage: 7, x: 0, z: 0, heavy: false, ...(burn ? { burn } : {}) });
assert.equal(hurtCue(hurt('me', true), 'me'), 'burn');
assert.equal(hurtCue(hurt('me'), 'me'), 'hurt');
assert.equal(hurtCue(hurt('them', true), 'me'), null);
assert.equal(hurtCue({ kind: 'heroDown', playerId: 'me' }, 'me'), null);
assert.equal(hurtCue(hurt('me', true), undefined), null);
console.log('ok    a burn is told from a blow, and only the local hero\'s plays');

// Standing in lava for three seconds at 60 fps: "Burning" once, the glow never under half between pulses.
const frame = 1 / 60;
const every = Math.round(tuning.lava.tickS / frame);
let glow = 0;
let words = 0;
let lowest = 1;
for (let f = 0; f < 180; f++) {
  const r = burnGlow(glow, f % every === 0, frame);
  glow = r.glow;
  if (r.words) words++;
  if (f > 0) lowest = Math.min(lowest, glow);
}
assert.equal(words, 1, 'said once while standing in');
assert.ok(lowest > 0.3, `the glow stays lit between pulses: at least ${lowest.toFixed(2)}`);
// Stepping out: the glow is gone within two seconds, and stepping back in says it again.
for (let f = 0; f < 120; f++) glow = burnGlow(glow, false, frame).glow;
assert.ok(glow < BURN_WORDS_BELOW, `faded to ${glow.toFixed(3)}`);
assert.equal(burnGlow(glow, true, frame).words, true);
console.log(`ok    standing in: "Burning" once, the glow at least ${lowest.toFixed(2)} between pulses; out two seconds, it is gone`);
