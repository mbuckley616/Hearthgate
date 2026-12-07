import { heroTitle } from './specs';
import { describe, expect, it } from 'vitest';
import { canWear, classesFor, classFromSave } from './classes';
import type { GearItem } from './catalogue';

const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null }) as GearItem;

describe('classes (the progression cut, the classes item, part one)', () => {
  it('each class wears its table\'s weapons, off-hands and armour', () => {
    expect(classesFor('bronze-sword')).toEqual(['knight']);
    expect(classesFor('iron-kiteshield')).toEqual(['knight']);
    expect(classesFor('iron-platebody')).toEqual(['knight']);
    expect(canWear('sorceress', 'ash-staff')).toBe(true);
    expect(canWear('sorceress', 'linen-robeTop')).toBe(true);
    expect(canWear('knight', 'ash-shortbow')).toBe(false);
    expect(classesFor('ash-shortbow')).toEqual(['ranger']);
    expect(classesFor('leather-jerkin')).toEqual(['ranger', 'rogue']);
    expect(classesFor('bronze-daggers')).toEqual(['rogue']);
    expect(classesFor('bronze-parryingDagger')).toEqual(['rogue']);
    expect(classesFor('leather-boots')).toEqual(['ranger', 'rogue']);
    expect(classesFor('bronze-boots')).toEqual(['knight']);
  });

  it('a cape, an amulet and a ring are anyone\'s', () => {
    for (const id of ['red-cape', 'silver-amulet', 'gold-ring']) expect(classesFor(id)).toEqual(['knight', 'sorceress', 'ranger', 'rogue']);
  });

  it('an old save\'s class comes from its highest weapon, the Rogue from daggers or knives worn', () => {
    expect(classFromSave({ sword: 900, bow: 100, staff: 0 }, {})).toBe('knight');
    expect(classFromSave({ sword: 100, bow: 900, staff: 0 }, {})).toBe('ranger');
    expect(classFromSave({ sword: 100, bow: 0, staff: 900 }, { weapon: item('bronze-sword') })).toBe('sorceress');
    expect(classFromSave({ sword: 900, bow: 0, staff: 0 }, { weapon: item('bronze-daggers') })).toBe('rogue');
    expect(classFromSave({ sword: 500, bow: 500, staff: 0 }, { weapon: item('ash-shortbow') })).toBe('ranger');
  });
});

describe('heroTitle (critic, 7 Dec)', () => {
  it('names the class, not the weapon: a Rogue with daggers is a Rogue, a Ranger no Archer', () => {
    expect(heroTitle('sword', 'rogue')).toBe('Rogue');
    expect(heroTitle('bow', 'ranger')).toBe('Ranger');
    expect(heroTitle('staff', 'sorceress')).toBe('Sorceress');
    expect(heroTitle('sword', 'knight')).toBe('Knight');
  });
  it('keeps the style title for a hero with no class yet', () => {
    expect(heroTitle('bow')).toBe('Archer');
  });
});
