// Each party frame shows the three bars (the progression cut's HUD item, first part): health, Magicka
// and stamina as whole percents of their bars. Run by `npm run check`.
import assert from 'node:assert/strict';
import { frameBars } from '../client/src/ui/PartyUi';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { PlayerState } from '@hearthgate/shared/sim/types';

const hero = (o: Partial<PlayerState>) => ({ hp: 100, maxHp: 100, magicka: tuning.magicka.max, stamina: tuning.stamina.max, ...o }) as PlayerState;
assert.deepEqual(frameBars(hero({})), { hp: 100, magicka: 100, stamina: 100 });
assert.deepEqual(frameBars(hero({ hp: 33.4, maxHp: 120 })).hp, 28);
assert.equal(frameBars(hero({ magicka: tuning.magicka.max / 2 })).magicka, 50);
assert.equal(frameBars(hero({ stamina: 0 })).stamina, 0);
console.log('ok    a frame\'s red, blue and green read as whole percents of each bar');
assert.equal(frameBars(hero({ hp: -5 })).hp, 0);
assert.equal(frameBars(hero({ magicka: tuning.magicka.max * 2 })).magicka, 100);
console.log('ok    never under empty or over full');

// The frames' class crests (the HUD item, its last part beside the shots): a hero's chosen class, a
// henchman's kit, nothing before a pick.
import { classBadgeHtml, frameClass } from '../client/src/ui/classCrest';
assert.equal(frameClass(hero({ heroClass: 'rogue' })), 'rogue');
assert.equal(frameClass(hero({ style: 'bow', henchman: true } as Partial<PlayerState>)), 'ranger');
assert.equal(frameClass(hero({ style: 'staff', henchman: true } as Partial<PlayerState>)), 'sorceress');
assert.equal(frameClass(hero({ style: 'sword' })), null);
assert.match(classBadgeHtml('knight'), /class-badge class-knight.*aria-label="Knight"/);
assert.equal(classBadgeHtml(null), '');
console.log('ok    each frame\'s crest: the hero\'s class, a henchman\'s kit, none before a pick');
