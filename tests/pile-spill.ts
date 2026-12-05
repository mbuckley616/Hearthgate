// Grubnose's loot pile seen to pay his goblins (menus 8): each Nest Slinger the pile raises gets a spill of
// coins from the pile; the horn's own adds, raised with the pile, get none. Driven by the sim. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '../shared/src/config/tuning';
import { arena, buildWorld } from '../shared/src/level/arena';
import { addPlayer, type Loadout } from '../shared/src/sim/coop';
import { killEnemy } from '../shared/src/sim/combat';
import { createEnemy, stepEnemies } from '../shared/src/sim/enemies';
import { emptyMods } from '../shared/src/sim/gear';
import { emptyTalents } from '../shared/src/sim/talents';
import type { SimEvent } from '../shared/src/sim/types';
import { createSimState } from '../shared/src/sim/world';
import { pileSpills } from '../client/src/render/pileSpill';

const world = buildWorld(arena);
const DT = 1 / 60;
const EDGE = arena.floorSize / 2;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const s = createSimState(arena, [], world);
const p = addPlayer(s, world, 'p1', loadout, false);
Object.assign(p, { x: 0, z: EDGE - 3, yaw: Math.PI, invulnerable: false, invulnTime: 0, lagGrace: 0, hp: 1e4, maxHp: 1e4 });
const boss = createEnemy(s, world, 'grubnose', 0, EDGE - 11, 0);
Object.assign(boss, { x: 0, z: EDGE - 11, yaw: 0, ai: 'chase', aiTime: 0, cooldown: 0 });

/** Steps until `done`, keeping the hero still; returns every spill drawn on the way, tick by tick. */
function until(done: () => boolean, max: number): ReturnType<typeof pileSpills> {
  const at = { x: p.x, z: p.z };
  const spills: ReturnType<typeof pileSpills> = [];
  for (let i = 0; i < max && !done(); i++) {
    s.events = [] as SimEvent[];
    stepEnemies(s, DT, world);
    Object.assign(p, at);
    spills.push(...pileSpills(s.events, s.enemies));
  }
  return spills;
}

boss.hp = boss.maxHp * tuning.grubnose.phase2At - 1;
const horn = until(() => s.enemies.some((e) => e.kind === 'lootPile'), 600);
assert.ok(s.enemies.some((e) => e.kind === 'nestSlinger'), 'the horn raised a Nest with the pile');
assert.equal(horn.length, 0, 'the horn raises the pile and its first Nest together: no spill for that one');

const nests = () => s.enemies.filter((e) => e.kind === 'nestSlinger' && e.ai !== 'dead');
killEnemy(s, nests()[0], 0);
boss.hp = boss.maxHp;
const paid = until(() => nests().length > 0, 60 * 12);
const pile = s.enemies.find((e) => e.kind === 'lootPile')!;
const nest = nests()[0];
assert.equal(paid.length, 1, 'the pile pays for the Nest it raises: one spill');
assert.equal(paid[0].from, pile, 'from the pile');
assert.ok(Math.hypot(paid[0].x - nest.x, paid[0].z - nest.z) < 0.5, 'to where the Nest rose');

tuning.look.pileSpill = false;
killEnemy(s, nests()[0], 0);
assert.equal(until(() => nests().length > 0, 60 * 12).length, 0, 'the panel switch turns it off');
tuning.look.pileSpill = true;
console.log('ok    the loot pile spills coin to each Nest it pays for, none to the horn\'s');
