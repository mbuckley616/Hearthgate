// A party frame names a down hero's state as their own HUD does (the critic, 3 Dec): out of a run's
// fight a downed hero stands up alone on `downTime` and `bleed` never ticks, so the frame read a frozen
// "down 30s". Run by `npm run check`.
import assert from 'node:assert/strict';
import { downWords } from '../client/src/ui/PartyUi';
import type { PlayerState } from '@hearthgate/shared/sim/types';

const hero = (o: Partial<PlayerState>) => ({ mode: 'down', downTime: 2.4, ...o }) as PlayerState;
assert.equal(downWords(hero({ mode: 'move', bleed: 30 }), false), '');
assert.equal(downWords(hero({ bleed: 30 }), false), ' · up in 3s');
assert.equal(downWords(hero({ bleed: 30, downTime: 0.1 }), false), ' · up in 1s');
assert.equal(downWords(hero({ downTime: -1 }), false), ' · down');
console.log('ok    out of a fight a down hero\'s frame counts down to standing, not a frozen bleed-out');
assert.equal(downWords(hero({ bleed: 12.2 }), true), ' · down 13s');
assert.equal(downWords(hero({ bleed: 0 }), true), ' · out');
assert.equal(downWords(hero({}), true), ' · down');
console.log('ok    in a fight the frame keeps the bleed-out left, out, or the slice\'s plain down');
