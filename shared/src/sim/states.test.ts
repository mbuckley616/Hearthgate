import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { chills, damageEnemy, skewerSets, uprootPays, type HitSpec } from './combat';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { emptyMods, xpForLevel } from './gear';
import { markedMult, scoutMark } from './specs';
import type { EnemyState, PlayerState, SimState } from './types';
import { createSimState } from './world';

// The states (the builds pass, Michael's A, 8 Nov): Shatter first. Frost's slows and freezes leave an
// enemy Chilled from any style, and any style's heavy cashes it in.

const world = buildWorld(arena);

const loadout = (name: string): Loadout => ({
  name,
  xp: { sword: xpForLevel(30), bow: xpForLevel(30), staff: xpForLevel(30) },
  mods: emptyMods(),
  maxHp: 100,
});

function fight(): { s: SimState; a: PlayerState; b: PlayerState } {
  const s = createSimState(arena, [], world);
  const a = addPlayer(s, world, 'p1', loadout('p1'), false);
  const b = addPlayer(s, world, 'p2', loadout('p2'), false);
  return { s, a, b };
}

function grunt(s: SimState): EnemyState {
  const e = createEnemy(s, world, 'grunt', 0, 0, 0);
  e.x = 0;
  e.z = 0;
  e.y = 0;
  e.ai = 'chase';
  e.hp = e.maxHp = 1000;
  e.poise = 1000;
  s.enemies.push(e);
  return e;
}

const hit = (attackerId: string, style: HitSpec['style'], over: Partial<HitSpec> = {}): HitSpec => ({
  attackerId,
  damage: 10,
  poise: 0,
  knockback: 0,
  heavy: false,
  dirX: 0,
  dirZ: 1,
  x: 0,
  y: 1,
  z: 0,
  style,
  ...over,
});

describe('the states: Shatter (the builds pass)', () => {
  it('a frost arrow chills an enemy, and a bow heavy or a staff heavy shatters it', () => {
    for (const payer of ['bow', 'staff', 'sword'] as const) {
      const { s, a, b } = fight();
      const e = grunt(s);
      damageEnemy(s, e, hit(a.id, 'bow', { slowTime: 1 }));
      expect(e.shatterUntil).toBeGreaterThan(s.time);
      const before = e.hp;
      damageEnemy(s, e, hit(b.id, payer, { heavy: true }));
      expect(e.shatterUntil).toBe(-1);
      expect(s.events.some((ev) => ev.kind === 'combo' && ev.combo === 'shatter')).toBe(true);
      expect(before - e.hp).toBeCloseTo(10 * (1 + tuning.combos.shatterDamageBonus), 0);
    }
  });

  it('a light hit leaves the Chill for a heavy', () => {
    const { s, a, b } = fight();
    const e = grunt(s);
    damageEnemy(s, e, hit(a.id, 'staff', { freezeTime: 0.5 }));
    damageEnemy(s, e, hit(b.id, 'bow'));
    expect(e.shatterUntil).toBeGreaterThan(s.time);
  });

  it('a hit chills only if it slows or freezes; a tick with neither, or no hero, does not', () => {
    const { s, a } = fight();
    expect(chills(a, hit(a.id, 'sword', { dot: true }))).toBe(false);
    expect(chills(a, hit(a.id, 'sword', { dot: true, slowTime: 1 }))).toBe(true);
    expect(chills(a, hit(a.id, 'sword'))).toBe(false);
    const e = grunt(s);
    damageEnemy(s, e, hit(a.id, 'sword', { dot: true }));
    expect(e.shatterUntil).toBeLessThan(s.time);
    expect(chills(undefined, hit('p9', 'sword', { dot: true, slowTime: 1 }))).toBe(false);
  });

  it('Skewer: a blade\'s stagger opens it; a staggering bolt does not', () => {
    const { s, a } = fight();
    const e = grunt(s);
    e.poise = 5;
    damageEnemy(s, e, hit(a.id, 'staff', { poise: 50, projectile: true }));
    expect(e.ai).toBe('stagger');
    expect(e.skewerUntil).toBeLessThan(s.time);
    expect(skewerSets(hit(a.id, 'sword'))).toBe(true);
    expect(skewerSets(hit(a.id, 'bow'))).toBe(false);
  });
});

describe('the states: Rooted (the builds pass, Michael\'s A on more states)', () => {
  const rooted = (s: SimState): EnemyState => {
    const e = grunt(s);
    e.rootUntil = s.time + 2;
    return e;
  };
  const uproots = (s: SimState) => s.events.filter((ev) => ev.kind === 'combo' && ev.combo === 'uproot');

  it('an area attack on a Rooted enemy lands harder, spends the root and calls Uproot once', () => {
    const { s, a } = fight();
    const e = rooted(s);
    const o = rooted(s);
    damageEnemy(s, e, hit(a.id, 'staff', { area: true, projectile: true }));
    damageEnemy(s, o, hit(a.id, 'staff', { area: true, projectile: true }));
    expect(1000 - e.hp).toBeCloseTo(10 * (1 + tuning.combos.rootedAreaBonus), 0);
    expect(1000 - o.hp).toBeCloseTo(10 * (1 + tuning.combos.rootedAreaBonus), 0);
    expect(e.rootUntil).toBeUndefined();
    expect(o.rootUntil).toBeUndefined();
    // One call and one Flow tier for the burst, however many roots it spent.
    expect(uproots(s)).toHaveLength(1);
    // The root is spent: the next area hit lands plain.
    const before = e.hp;
    damageEnemy(s, e, hit(a.id, 'staff', { area: true, projectile: true }));
    expect(before - e.hp).toBeCloseTo(10, 5);
  });

  it('a single-target hit, a tick of ground or poison, or an unrooted enemy pays nothing', () => {
    const { s, a } = fight();
    const e = rooted(s);
    damageEnemy(s, e, hit(a.id, 'sword'));
    expect(1000 - e.hp).toBeCloseTo(10, 5);
    expect(e.rootUntil).toBeGreaterThan(s.time);
    expect(uprootPays(s, e, hit(a.id, 'bow', { area: true, dot: true }))).toBe(false);
    const free = grunt(s);
    expect(uprootPays(s, free, hit(a.id, 'staff', { area: true }))).toBe(false);
    // A root that has run out is not a state.
    const old = grunt(s);
    old.rootUntil = s.time - 0.1;
    expect(uprootPays(s, old, hit(a.id, 'staff', { area: true }))).toBe(false);
    expect(uproots(s)).toHaveLength(0);
  });

  it('the Uproot is the area attacker\'s, and each player\'s area attack calls its own', () => {
    const { s, a, b } = fight();
    damageEnemy(s, rooted(s), hit(b.id, 'staff', { area: true }));
    damageEnemy(s, rooted(s), hit(a.id, 'sword', { area: true }));
    expect(uproots(s).map((ev) => ev.kind === 'combo' && ev.playerId)).toEqual([b.id, a.id]);
  });
});

describe('the states: Marked for everyone (the builds pass, Michael\'s A on more states)', () => {
  it('any hero\'s charged shot marks, and the whole party\'s hits pay the plain bonus', () => {
    const { s, a, b } = fight();
    const e = grunt(s);
    scoutMark(s, a, e, false);
    expect(e.scoutMark).toBeUndefined();
    scoutMark(s, a, e, true);
    expect(e.scoutMark).toMatchObject({ by: a.id });
    expect(e.scoutMark!.until).toBeCloseTo(s.time + tuning.combos.huntMarkSeconds, 5);
    expect(s.events.some((ev) => ev.kind === 'scoutMarked' && ev.playerId === a.id)).toBe(true);
    // Plain: the Scout's Exposed would make it more, and no Flow is the marker's to gain.
    expect(markedMult(s, e, b, false)).toBeCloseTo(1 + tuning.specs.markDamageBonus, 5);
    expect(markedMult(s, e, b, true)).toBe(1);
  });

  it('a hunter\'s mark never overwrites a live Scout\'s; with element states off nobody but a Marked Ranger marks', () => {
    const { s, a, b } = fight();
    b.heroClass = 'ranger';
    b.cards = ['ranger.marked'];
    const e = grunt(s);
    scoutMark(s, b, e);
    scoutMark(s, a, e, true);
    expect(e.scoutMark?.by).toBe(b.id);
  });
});
