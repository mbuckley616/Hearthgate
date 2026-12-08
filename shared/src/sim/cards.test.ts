import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { readLoadout } from '../net/validate';
import { CARDS, CARDS_A_CHOICE, cardById, cardsOffered, cardsProblem, choiceLevels, keepableCards, knownWithoutCards, nextChoice } from './cards';
import { emptyMods, xpForLevel } from './gear';
import { HERO_CLASSES, type HeroClass } from './classes';

/** Play every choice to the cap, always taking the first card offered. */
function climb(cls: HeroClass, pick = 0): { learned: string[]; offers: string[][] } {
  const learned: string[] = [];
  const offers: string[][] = [];
  for (const level of choiceLevels(50)) {
    const offer = cardsOffered(cls, level, learned);
    offers.push(offer.map((c) => c.id));
    const chosen = offer[Math.min(pick, offer.length - 1)];
    if (chosen) learned.push(chosen.id);
  }
  return { learned, offers };
}

describe('the cards (the progression note, "The cards")', () => {
  it('is twenty cards a class and six shared, each id once', () => {
    for (const cls of HERO_CLASSES) expect(CARDS.filter((c) => c.owner === cls)).toHaveLength(20);
    expect(CARDS.filter((c) => c.owner === 'shared')).toHaveLength(6);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
  });

  it('offers a choice at 2, 4, 6, 8, 10 and every 5 after: 13 to 50', () => {
    expect(choiceLevels(50)).toEqual([2, 4, 6, 8, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(tuning.progression.maxLevel).toBe(50);
  });

  it('has every upgrade wait on something the class can come to know', () => {
    for (const c of CARDS) {
      if (!c.needs) continue;
      const cls = c.owner as HeroClass;
      const card = cardById(c.needs);
      if (card) {
        expect(card.owner, c.id).toBe(cls);
        expect(card.level, c.id).toBeLessThanOrEqual(c.level);
      } else expect(knownWithoutCards(cls), c.id).toContain(c.needs);
    }
  });

  it('offers cards at level 2, at most three, none an upgrade before its ability', () => {
    for (const cls of HERO_CLASSES) {
      const offer = cardsOffered(cls, 2, []);
      expect(offer.length).toBeGreaterThanOrEqual(2);
      expect(offer.length).toBeLessThanOrEqual(CARDS_A_CHOICE);
      for (const pick of [0, 1, 2]) {
        const { offers } = climb(cls, pick);
        const learned: string[] = [];
        for (const ids of offers) {
          for (const id of ids) {
            const needs = cardById(id)!.needs;
            if (needs && cardById(needs)) expect(learned, `${cls} ${id}`).toContain(needs);
          }
          const chosen = ids[Math.min(pick, ids.length - 1)];
          if (chosen) learned.push(chosen);
        }
      }
    }
  });

  it('brings an unpicked card back at the next choice', () => {
    const first = cardsOffered('knight', 2, []).map((c) => c.id);
    expect(first).toContain('knight.shield-rush');
    expect(first).toContain('shared.full-chain');
    const next = cardsOffered('knight', 4, ['shared.full-chain']).map((c) => c.id);
    expect(next).toContain('knight.shield-rush');
  });

  it('shows the cards new at the level first, then the oldest left over', () => {
    const offer = cardsOffered('knight', 4, []).map((c) => c.id);
    expect(offer.slice(0, 2)).toEqual(['knight.consecrate', 'knight.blazing-charge']);
    expect(['shared.full-chain', 'knight.shield-rush']).toContain(offer[2]);
  });

  it('never offers a card learned or another class\'s, and offers Glide now floors have height', () => {
    for (const cls of HERO_CLASSES) {
      const { offers, learned } = climb(cls);
      const all = offers.flat();
      expect(all.some((id) => id === 'shared.glide')).toBe(true);
      for (const id of all) expect(['shared', cls]).toContain(cardById(id)!.owner);
      expect(new Set(learned).size).toBe(learned.length);
      expect(learned).toHaveLength(13);
    }
  });
});

describe('the cards on a loadout (the cards item: the save and the server)', () => {
  const at = (level: number) => {
    const x = xpForLevel(level);
    return { name: 'Ann', xp: { sword: x, bow: x, staff: x }, mods: emptyMods(), maxHp: 100 };
  };

  it('takes cards the class could have learned by its level', () => {
    expect(cardsProblem('knight', 4, ['knight.shield-rush', 'knight.consecrate'])).toBeNull();
    expect(readLoadout({ ...at(4), heroClass: 'knight', cards: ['knight.shield-rush', 'shared.full-chain'] })?.cards).toEqual(['knight.shield-rush', 'shared.full-chain']);
    expect(readLoadout({ ...at(4), heroClass: 'knight', cards: [] })?.cards).toBeUndefined();
  });

  it('refuses another class\'s card, one past the level, one twice, more than the choices, or an upgrade before its need', () => {
    expect(cardsProblem('knight', 10, ['rogue.smoke-bomb'])).toMatch(/another class/);
    expect(cardsProblem('knight', 2, ['knight.consecrate'])).toMatch(/opens at level 4/);
    expect(cardsProblem('knight', 10, ['knight.mercy', 'knight.mercy'])).toMatch(/twice/);
    expect(cardsProblem('knight', 3, ['knight.shield-rush', 'shared.full-chain'])).toMatch(/more cards/);
    expect(cardsProblem('knight', 20, ['knight.wide-rush'])).toMatch(/needs/);
    expect(cardsProblem('knight', 20, ['knight.shield-rush', 'knight.wide-rush'])).toBeNull();
    // A need the class has without a card: the Rogue's Shadowstep.
    expect(cardsProblem('rogue', 8, ['rogue.long-shadow'])).toBeNull();
    expect(cardsProblem('knight', 50, ['shared.glide'])).toBeNull();
    expect(cardsProblem('knight', 14, ['shared.glide'])).toMatch(/opens at level 15/);
    expect(cardsProblem('knight', 50, ['shared.soar'])).toMatch(/no card/);
    expect(readLoadout({ ...at(2), heroClass: 'knight', cards: ['knight.consecrate'] })).toBeNull();
    expect(readLoadout({ ...at(10), cards: ['shared.full-chain'] })).toBeNull();
    expect(readLoadout({ ...at(10), heroClass: 'knight', cards: [7] })).toBeNull();
  });

  it('keeps what an outgrown or edited save may still have, an upgrade read before its need included', () => {
    expect(keepableCards('knight', 20, ['knight.wide-rush', 'rogue.smoke-bomb', 'knight.shield-rush', 'shared.full-chain'])).toEqual(['knight.shield-rush', 'shared.full-chain', 'knight.wide-rush']);
    expect(keepableCards('sorceress', 20, ['knight.shield-rush', 'shared.full-chain'])).toEqual(['shared.full-chain']);
  });
});

describe('the choice waiting (the card screen)', () => {
  it('has none at level 1, one at 2, and none once it is made', () => {
    expect(nextChoice('knight', 1, [])).toBeNull();
    const first = nextChoice('knight', 2, []);
    expect(first?.level).toBe(2);
    expect(first?.cards.map((c) => c.id)).toEqual(cardsOffered('knight', 2, []).map((c) => c.id));
    expect(nextChoice('knight', 3, [first!.cards[0]!.id])).toBeNull();
  });

  it('walks an old save\'s missed choices one at a time, each as at its own level', () => {
    for (const cls of HERO_CLASSES) {
      const learned: string[] = [];
      for (let n = 0; n < choiceLevels(20).length; n++) {
        const c = nextChoice(cls, 20, learned);
        expect(c?.level).toBe(choiceLevels(20)[n]);
        for (const card of c!.cards) expect(card.level).toBeLessThanOrEqual(c!.level);
        learned.push(c!.cards[c!.cards.length - 1]!.id);
        expect(cardsProblem(cls, 20, learned)).toBeNull();
      }
      expect(nextChoice(cls, 20, learned)).toBeNull();
    }
  });
});
