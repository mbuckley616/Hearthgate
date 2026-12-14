// Towns 8: the Hearthgate's seals in the Keeper's portal menu header and on the gate-warden's road map, one mark
// a town, each named under it (nothing hangs on hover), dark, an ember or lit in the skyline's colours. Run by `npm run check`.
import assert from 'node:assert/strict';
import { SEAL_COLOUR, SEAL_EMBER } from '@hearthgate/shared/game/seals';
import { sealRowHtml } from '../client/src/ui/sealRow';

const dark = sealRowHtml({});
assert.equal((dark.match(/class="seal seal-dark"/g) ?? []).length, 4, 'four dark seals on a new world');
for (const name of ['Hearthwick', 'Mossford', 'Cinderholt', 'Rimeholm']) assert.ok(dark.includes(`<small>${name}</small>`), `${name} named under its seal`);
assert.ok(!dark.includes('--seal'), 'a dark seal has no light');
console.log('ok    four seals, each named, dark on a new world');

const lit = sealRowHtml({ hearthwick: 'full', mossford: 'ember' });
assert.ok(lit.includes(`class="seal seal-full" style="--seal:#${SEAL_COLOUR.hearthwick.toString(16).padStart(6, '0')}"`), "Hearthwick's full in its gold");
assert.ok(lit.includes(`class="seal seal-ember" style="--seal:#${SEAL_EMBER.toString(16).padStart(6, '0')}"`), "Mossford's an ember");
assert.equal((lit.match(/seal-dark/g) ?? []).length, 2, 'the other two dark');
assert.ok(lit.includes('aria-label="The Hearthgate\'s seals: Hearthwick lit, Mossford an ember, Cinderholt dark, Rimeholm dark"'), 'read aloud whole');
assert.ok(!/<button|onclick|title=/.test(lit), 'read, never pressed, nothing on hover');
console.log('ok    an ember and a full seal in the skyline\'s colours, said whole for a screen reader');
