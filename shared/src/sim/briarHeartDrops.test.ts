import { describe, expect, it } from 'vitest';
import { tuning, type EnemyKind } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { readGearItem, readLoadout } from '../net/validate';
import { entryOf, wornMods } from './catalogue';
import { damageEnemy, hurtHero } from './combat';
import { addPlayer, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { emptyMods, type Mods } from './gear';
import { rootHero } from './rooted';
import { SIGNATURES, offerFor, signatureItem } from './signatures';
import { createSimState } from './world';

// Towns 6, the Briar Heart's drops (`docs/bosses.md` 2.6): the Heartwood Tower against edge for the
// tank, the Rootbreaker Boots (a root holds half as long) for the mage who broke the Bark Elder, and
// the Pruning Bow, a bane to the Heart and every Ruins kind, for the archer who broke the singers.

const world = buildWorld(arena);
const list = SIGNATURES.briarHeart!;
const piece = (name: string) => list.find((p) => p.name === name)!;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

function hero(mods: Partial<Mods>) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', { ...loadout, mods: { ...emptyMods(), ...mods } }, false);
  return { s, p };
}

/** Damage one arrow of 10 does to `kind`, its archer holding the Pruning Bow's bane or not. */
function arrowOn(kind: EnemyKind, worn: boolean): number {
  const { s } = hero(worn ? { bane: 'briarHeart' } : {});
  const e = createEnemy(s, world, kind, 6, 6, 0);
  Object.assign(e, { ai: 'chase', aiTime: 0, maxHp: 1e5, hp: 1e5 });
  damageEnemy(s, e, { attackerId: 'p1', damage: 10, poise: 0, knockback: 0, heavy: false, dirX: 0, dirZ: 1, x: e.x, y: 1, z: e.z, style: 'bow', projectile: true });
  return 1e5 - e.hp;
}

describe("the Briar Heart's drops (towns 6)", () => {
  it('offers each job its piece: the tank the Tower, the mage the Boots, the archer the Bow', () => {
    expect(offerFor(list, { tank: 50, armoured: 10 })).toMatchObject({ name: 'Heartwood Tower', signature: { resist: 'edge' } });
    expect(offerFor(list, { armoured: 80, warded: 10 })?.name).toBe('Rootbreaker Boots');
    expect(offerFor(list, { warded: 80, boss: 200 })?.name).toBe('Pruning Bow');
    // Nobody's job scored: the list's first.
    expect(offerFor(list, {})?.name).toBe('Heartwood Tower');
  });

  it('each piece is the catalogue slot it promises and comes back whole from the server', () => {
    expect(entryOf(signatureItem(piece('Heartwood Tower'), 't')).slot).toBe('shield');
    expect(entryOf(signatureItem(piece('Rootbreaker Boots'), 'b')).slot).toBe('feet');
    const bow = entryOf(signatureItem(piece('Pruning Bow'), 'w'));
    expect(bow.slot).toBe('weapon');
    expect(bow.shape.style).toBe('bow');
    expect(bow.material.id).toBe('heartwood');
    for (const p of list) expect(readGearItem(signatureItem(p, 'x'))?.signature).toEqual(p.signature);
    // The boots' property only on boots.
    expect(readGearItem({ ...signatureItem(piece('Pruning Bow'), 'y'), signature: { rootBreak: true } })).toBeNull();
    expect(readLoadout({ ...loadout, mods: { ...emptyMods(), rootBreak: true } })?.mods.rootBreak).toBe(true);
    expect(readLoadout({ ...loadout, mods: { ...emptyMods(), rootBreak: 1 } })).toBeNull();
  });

  it('the Tower takes 20% off an edge blow and nothing off a blunt one', () => {
    const tower = wornMods({ shield: signatureItem(piece('Heartwood Tower'), 't') });
    expect(tower.resist).toEqual(['edge']);
    const took = (mods: Partial<Mods>, type: 'edge' | 'blunt') => {
      const { s, p } = hero(mods);
      Object.assign(p, { hp: 1000, maxHp: 1000, invulnTime: 0, lagGrace: 0 });
      hurtHero(s, p, { damage: 50, heavy: false, push: 0, fromX: p.x, fromZ: p.z - 2, enemyId: 1, late: true, type });
      return 1000 - p.hp;
    };
    expect(took({ resist: ['edge'] }, 'edge')).toBeCloseTo(took({}, 'edge') * (1 - tuning.bosses.resist), 5);
    expect(took({ resist: ['edge'] }, 'blunt')).toBeCloseTo(took({}, 'blunt'), 5);
  });

  it("the Boots' wearer is Rooted half as long", () => {
    expect(wornMods({ feet: signatureItem(piece('Rootbreaker Boots'), 'b') }).rootBreak).toBe(true);
    const held = (worn: boolean) => {
      const { s, p } = hero(worn ? { rootBreak: true } : {});
      rootHero(s, p);
      return p.rooted ?? 0;
    };
    expect(held(false)).toBeCloseTo(tuning.rooted.durationS, 5);
    expect(held(true)).toBeCloseTo(tuning.rooted.durationS * tuning.rooted.rootbreakerScale, 5);
  });

  it("the Pruning Bow bites the Heart and every Ruins kind 1.25x, not a skeleton or a goblin", () => {
    expect(wornMods({ weapon: signatureItem(piece('Pruning Bow'), 'w') }).bane).toBe('briarHeart');
    for (const kind of ['briarHeart', 'thornling', 'mossbackTreant', 'stoneSinger', 'barkElder'] as EnemyKind[]) {
      expect(arrowOn(kind, true)).toBeCloseTo(arrowOn(kind, false) * tuning.bosses.baneMult, 5);
    }
    for (const kind of ['grunt', 'cutter'] as EnemyKind[]) expect(arrowOn(kind, true)).toBeCloseTo(arrowOn(kind, false), 5);
  });
});
