import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { CARDS, CARDS_A_CHOICE, cardById, cardsOffered, choiceLevels, knownWithoutCards } from './cards';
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

  it('never offers a card learned, another class\'s, or one left for later (Glide)', () => {
    for (const cls of HERO_CLASSES) {
      const { offers, learned } = climb(cls);
      const all = offers.flat();
      expect(all.some((id) => id === 'shared.glide')).toBe(false);
      for (const id of all) expect(['shared', cls]).toContain(cardById(id)!.owner);
      expect(new Set(learned).size).toBe(learned.length);
      expect(learned).toHaveLength(13);
    }
  });
});
