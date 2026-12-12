// The Ossuary Mason's Bound drawn (Michael, 7 Dec, `?jump=mason`: "glowing or have lines of energy that
// connect to the boss / give him a shield that goes away after all 3 are destroyed"): a bond from each
// standing Wardstone to the Mason and a ward round it, the last stone taking the ward. Run by `npm run check`.
import assert from 'node:assert/strict';
import { MasonBondView } from '../client/src/render/MasonBondView';
import { tuning } from '../shared/src/config/tuning';
import { arena, buildWorld } from '../shared/src/level/arena';
import { createEnemy } from '../shared/src/sim/enemies';
import { masonBound } from '../shared/src/sim/mason';
import { createSimState } from '../shared/src/sim/world';

const world = buildWorld(arena);
const s = createSimState(arena, [], world);
const mason = createEnemy(s, world, 'mason', 0, 0, 0);
const stones = [-6, 0, 6].map((x) => createEnemy(s, world, 'wardstone', x, 8, 0));
const view = new MasonBondView();
const draw = () => {
  view.update(s.enemies, s.enemies, 1, 1);
  return view.drawn();
};

assert.deepEqual(draw(), { bonds: 3, ward: true }, 'three stones: three bonds and the ward');
// Each bond runs from a stone's gem up to the Mason's chest.
const beam = view.group.children[0];
assert.ok(Math.abs(beam.position.x - stones[0].x) < 1e-6 && Math.abs(beam.position.y - 2.5) < 1e-6, 'a bond leaves the stone at its gem');
assert.ok(beam.scale.y > 8, 'and reaches the Mason');
stones[1].ai = 'dead';
assert.deepEqual(draw(), { bonds: 2, ward: true }, 'a stone broken takes its bond');
stones[0].ai = 'dead';
stones[2].ai = 'dead';
assert.equal(masonBound(s), false);
assert.deepEqual(draw(), { bonds: 0, ward: false }, 'the last stone takes the ward: the Mason is not Bound');
stones[2].ai = 'guard';
assert.equal(masonBound(s), true);
assert.deepEqual(draw(), { bonds: 1, ward: true }, 'the view follows the rule');
mason.ai = 'dead';
assert.deepEqual(draw(), { bonds: 0, ward: false }, 'a fallen Mason is bound to nothing');
mason.ai = 'chase';
tuning.look.masonBonds = false;
assert.deepEqual(draw(), { bonds: 0, ward: false }, 'the switch off draws nothing');
tuning.look.masonBonds = true;
console.log('ok    mason bonds: one a standing stone, the ward while Bound, gone with the last stone');
