// The Gravehand's rings' lesson without words (menus 8): over each add with a weakness, the style that hurts it.
// A staff over the armoured, a bow over the warded, none over the rest or with the switch off. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '../shared/src/config/tuning';
import { weaknessIconFor } from '../client/src/render/weaknessIcon';

assert.equal(weaknessIconFor('ironRing'), 'staff', 'Iron shrugs off blades: a staff over it');
assert.equal(weaknessIconFor('silverRing'), 'bow', 'Silver wards the hand: a bow over it');
assert.equal(weaknessIconFor('boneRing'), undefined, 'the Bone Ring has no weakness, so no icon');
assert.equal(weaknessIconFor('mortarGuard'), 'staff', "the Mason's plated guard, armoured as Iron is");
assert.equal(weaknessIconFor('chanter'), 'bow', 'a warded Chanter, as Silver is');
assert.equal(weaknessIconFor('grunt'), undefined, 'a plain enemy carries none');
tuning.look.weaknessIcons = false;
assert.equal(weaknessIconFor('ironRing'), undefined, 'the panel switch turns them off');
tuning.look.weaknessIcons = true;
tuning.bosses.addWeakness = false;
assert.equal(weaknessIconFor('ironRing'), undefined, 'no rule, no icon');
tuning.bosses.addWeakness = true;
console.log('ok    weakness icons: a staff over the armoured, a bow over the warded');
