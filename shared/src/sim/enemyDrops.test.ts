import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { arena, buildWorld } from '../level/arena';
import { floorLevel } from '../level/floor';
import { PROTOCOL_VERSION } from '../net/protocol';
import { CATALOGUE, type GearItem } from './catalogue';
import { killEnemy } from './combat';
import { enemyDropRule } from './drops';
import { createEnemy } from './enemies';
import { emptyMods } from './gear';
import { emptyTalents } from './talents';
import { smashProp } from './smash';

const loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, talents: emptyTalents(), mods: emptyMods(), maxHp: 100 };
const kept = { ...tuning.gear };
afterEach(() => Object.assign(tuning.gear, kept));

function fell(floor: boolean, kind: Parameters<typeof createEnemy>[2], n: number) {
  const world = buildWorld(floor ? floorLevel({ seed: 202, pieces: 18, floor: 1, floors: 3 }) : arena);
  const host = new HostSession(world, () => {}, true);
  host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  host.onMessage('b', { k: 'hello', version: PROTOCOL_VERSION, loadout });
  const before = host.sim.drops.length;
  for (let i = 0; i < n; i++) {
    const e = createEnemy(host.sim, world, kind, host.sim.players[0].x + 40, host.sim.players[0].z + 40, 0);
    host.sim.enemies.push(e);
    killEnemy(host.sim, e, 0);
    host.tick();
  }
  return host.sim.drops.slice(before).map((d) => d.item as GearItem);
}

// Michael, 4 Dec: "make item drops more common... a % chance depending on the enemy difficulty...
// rangers drop ranged equipment/weapons, mages drop magical gear, melee mobs drop melee gear".
describe('enemies drop gear of their kind', () => {
  it('each role has its kind, tiers and chance; bosses and scenery none', () => {
    expect(enemyDropRule('archer')).toMatchObject({ gear: 'ranged', minTier: 1, maxTier: 2, chance: tuning.gear.enemyDropChance });
    expect(enemyDropRule('wraith')).toMatchObject({ gear: 'magic' });
    expect(enemyDropRule('grunt')).toMatchObject({ gear: 'melee', maxTier: 2 });
    expect(enemyDropRule('brute')).toMatchObject({ gear: 'melee', minTier: 2, maxTier: 3, chance: tuning.gear.enemyDropChanceStrong });
    expect(enemyDropRule('knight')).toMatchObject({ minTier: 3, chance: tuning.gear.enemyDropChanceElite });
    expect(enemyDropRule('warden')).toBeNull();
    expect(enemyDropRule('wardstone')).toBeNull();
  });

  it('a fallen archer on a floor drops ranged gear in tiers 1 to 2, one piece for each player', () => {
    tuning.gear.enemyDropChance = 1;
    const items = fell(true, 'archer', 3);
    expect(items).toHaveLength(6);
    for (const it of items) {
      const e = CATALOGUE.get(it.id)!;
      expect(e.kind).toBe('ranged');
      expect(e.tier).toBeGreaterThanOrEqual(1);
      expect(e.tier).toBeLessThanOrEqual(2);
    }
  });

  it('a Barrow Knight drops tier 3 melee gear', () => {
    tuning.gear.enemyDropChanceElite = 1;
    for (const it of fell(true, 'knight', 2)) expect(CATALOGUE.get(it.id)).toMatchObject({ kind: 'melee', tier: 3 });
  });

  it('about the chance: 5% of 400 grunts is near 20', () => {
    const n = fell(true, 'grunt', 400).length / 2;
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThan(40);
  });

  it('nothing in the slice\'s arena, and nothing with the switch off', () => {
    tuning.gear.enemyDropChance = 1;
    expect(fell(false, 'grunt', 3)).toHaveLength(0);
    tuning.gear.enemyDrops = false;
    expect(fell(true, 'grunt', 3)).toHaveLength(0);
  });

  it('a smashed crate, barrel or urn may hold a piece of gear, tier 1 or 2 (Michael, 4 Dec)', () => {
    tuning.gear.propDropChance = 1;
    const world = buildWorld(floorLevel({ seed: 202, pieces: 18, floor: 1, floors: 3 }));
    const host = new HostSession(world, () => {}, true);
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    host.tick();
    const pr = world.level.dungeon!.props[0];
    smashProp(host.sim, pr, host.sim.players[0].id);
    host.tick();
    const mine = host.sim.drops.filter((d) => Math.hypot(d.x - pr.x, d.z - pr.z) < 0.1);
    expect(mine).toHaveLength(1);
    expect(CATALOGUE.get((mine[0].item as GearItem).id)!.tier).toBeLessThanOrEqual(2);
  });
});
