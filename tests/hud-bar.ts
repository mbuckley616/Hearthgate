// The action bar (the progression cut's HUD item): a blue pip on each ability slot the Magicka bar cannot pay
// for now, the off-hand's third slot only while one is worn. Run by `npm run check`.
import assert from 'node:assert/strict';
import { abilityShort } from '../client/src/ui/Hud';
import { ABILITIES, OFFHAND_ABILITY } from '@hearthgate/shared/config/tuning';
import { magickaCost } from '@hearthgate/shared/sim/magicka';
import { staminaReady } from '@hearthgate/shared/sim/stamina';
import type { PlayerState } from '@hearthgate/shared/sim/types';

const hero = (magicka: number, offhand?: string) => ({ style: 'sword', magicka, mods: { offhand } }) as unknown as PlayerState;
const [first, second] = ABILITIES.sword.map(magickaCost);
assert.equal(abilityShort(hero(1000)), '000');
assert.equal(abilityShort(hero(0)), '110', 'no off-hand, no pip on the third slot');
assert.equal(abilityShort(hero(Math.min(first, second))).slice(0, 2), first <= second ? '01' : '10');
console.log('ok    a pip on each ability the bar cannot pay for, none on an empty third slot');
const off = Object.keys(OFFHAND_ABILITY)[0] as keyof typeof OFFHAND_ABILITY;
const offCost = magickaCost(OFFHAND_ABILITY[off]);
assert.equal(abilityShort(hero(0, off))[2], offCost > 0 ? '1' : '0');
assert.equal(abilityShort(hero(offCost, off))[2], '0');
console.log('ok    the off-hand\'s slot pips on its own cost');

// The refuse rule the HUD flashes on is the sim's own: a dodge needs `staminaReady`, an ability `canPayMagicka`.
assert.equal(staminaReady({ stamina: 10, staminaOut: true } as PlayerState), false);
assert.equal(staminaReady({ stamina: 10, staminaOut: false } as PlayerState), true);
console.log('ok    a dodge pressed while out of stamina is the one the green bar flashes for');
