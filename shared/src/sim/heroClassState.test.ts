import { describe, expect, it } from 'vitest';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, applyLoadout, type Loadout } from './coop';
import { emptyMods } from './gear';
import { restartRun } from './run';
import { emptyTalents } from './talents';
import { createSimState } from './world';
import { packState, unpackState } from '../net/pack';

const world = buildWorld(arena);
const loadout = (o: Partial<Loadout> = {}): Loadout => ({
  name: 'p',
  xp: { sword: 0, bow: 0, staff: 0 },
  talents: emptyTalents(),
  mods: emptyMods(),
  maxHp: 100,
  ...o,
});

describe('the class on the hero (the HUD item: the frames\' class crests)', () => {
  it('comes from the loadout and goes with a loadout that has none', () => {
    const s = createSimState(arena, [], world);
    const p = addPlayer(s, world, 'p1', loadout({ heroClass: 'rogue' }), false);
    expect(p.heroClass).toBe('rogue');
    applyLoadout(p, loadout(), false);
    expect(p.heroClass).toBeUndefined();
  });

  it('outlives a restart and travels in a snapshot', () => {
    const s = createSimState(arena, [], world);
    addPlayer(s, world, 'p1', loadout({ heroClass: 'sorceress' }), false);
    restartRun(s, world);
    expect(s.players[0].heroClass).toBe('sorceress');
    const back = unpackState(JSON.parse(JSON.stringify(packState(s))));
    expect(back.players[0].heroClass).toBe('sorceress');
  });
});
