import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, type Loadout } from './coop';
import { damageEnemy, type HitSpec } from './combat';
import { brainFor, createEnemy, raisable, shieldNumbers } from './enemies';
import { emptyMods } from './gear';
import { MINIBOSS_NAMES, RUIN_FOLK, attackType, dressing, eliteNumbers, minibossNames, roleOf, roomKindIn } from './roles';
import { createSimState } from './world';

// Towns 6 (Michael's A, 14 Dec): the Thorn Warden is the Ruins' elite, the Barrow Knight's brain with
// its own numbers behind a shield of bark and thorn, and a Ruins mini-boss is a named one.

const world = buildWorld(arena);
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

describe('the Thorn Warden (towns 6)', () => {
  it('is the Ruins’ elite on the Knight’s brain and numbers of its own, and no Bone Priest raises it', () => {
    expect(roleOf('thornWarden')).toBe('elite');
    expect(brainFor('thornWarden')).toBe(brainFor('knight'));
    expect(eliteNumbers({ kind: 'thornWarden' })).toBe(tuning.thornWarden);
    expect(shieldNumbers({ kind: 'thornWarden' })).toBe(tuning.thornWarden);
    expect(attackType({ kind: 'thornWarden', attack: 'bash' })).toBe('blunt');
    expect(dressing('thornWarden', 'druidRuins').name).toBe('Thorn Warden');
    expect(RUIN_FOLK.has('thornWarden')).toBe(true);
    expect(roomKindIn('knight', 'druidRuins')).toBe('thornWarden');
    expect(roomKindIn('knight', 'hauntedCrypt')).toBe('knight');
    // Wood, not plate: heavier and slower to start than the Knight, a wider guard, harder to shift.
    expect(tuning.thornWarden.maxHp).toBeGreaterThan(tuning.knight.maxHp);
    expect(tuning.thornWarden.moveSpeed).toBeLessThan(tuning.knight.moveSpeed);
    expect(tuning.thornWarden.chargeTelegraphMs).toBeGreaterThan(tuning.knight.chargeTelegraphMs);
    expect(tuning.thornWarden.guardArcDeg).toBeGreaterThan(tuning.knight.guardArcDeg);
    expect(tuning.thornWarden.knockbackTaken).toBeLessThan(tuning.knight.knockbackTaken);
    const state = { enemies: [{ kind: 'priest', ai: 'chase' }], floor: null } as never;
    expect(raisable(state, { kind: 'thornWarden', ai: 'dead' } as never)).toBe(false);
  });

  it('goes by a Ruins name as a mini-boss, as many names as the Crypt’s', () => {
    const names = minibossNames('druidRuins');
    expect(names).toBe(MINIBOSS_NAMES.druidRuins);
    expect(names.length).toBe(MINIBOSS_NAMES.hauntedCrypt!.length);
    expect(names.some((n) => MINIBOSS_NAMES.hauntedCrypt!.includes(n))).toBe(false);
  });

  it('turns a blow from the front with its shield and takes one in the back', () => {
    const s = createSimState(arena, [], world);
    const p = addPlayer(s, world, 'p1', loadout, false);
    const e = createEnemy(s, world, 'thornWarden', 0, 0, 0);
    Object.assign(e, { x: 0, z: 0, yaw: 0, ai: 'chase', aiTime: 0 });
    const hit = (dz: number): HitSpec => ({ attackerId: p.id, damage: 10, poise: 1, knockback: 0, heavy: false, dirX: 0, dirZ: dz, x: 0, y: 1, z: 0, style: 'sword' });
    const full = e.hp;
    damageEnemy(s, e, hit(-1));
    expect(e.hp).toBe(full);
    damageEnemy(s, e, hit(1));
    expect(e.hp).toBe(full - 10);
  });
});
