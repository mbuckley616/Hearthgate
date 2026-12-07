import { describe, expect, it } from 'vitest';
import { ABILITIES, tuning, type Style } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { wornMods, type GearItem } from './catalogue';
import { CLASS_ABILITIES, heroAbilities, type HeroClass } from './classes';
import { addPlayer, applyLoadout, type Loadout } from './coop';
import { createEnemy } from './enemies';
import { abilityTitle } from './specs';
import { emptyTalents } from './talents';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from './types';
import { createSimState, stepSim } from './world';

const world = buildWorld(arena);
const item = (id: string): GearItem => ({ uid: id, id, rarity: 'common', perk: null, bonus: null });
const XP = 1e6;

/** Each class's weapons, with the style each fights in underneath. */
const WEAPONS: Record<HeroClass, [string, Style][]> = {
  knight: [['iron-sword', 'sword'], ['iron-mace', 'sword'], ['iron-axe', 'sword'], ['iron-warhammer', 'sword']],
  sorceress: [['oak-staff', 'staff'], ['oak-wand', 'staff'], ['oak-sceptre', 'staff']],
  ranger: [['oak-shortbow', 'bow'], ['oak-longbow', 'bow'], ['oak-crossbow', 'bow']],
  rogue: [['iron-daggers', 'sword'], ['iron-knives', 'bow']],
};

function loadout(cls: HeroClass, weapon: string): Loadout {
  return {
    name: 'p',
    xp: { sword: XP, bow: XP, staff: XP },
    talents: emptyTalents(),
    mods: wornMods({ weapon: item(weapon) }),
    maxHp: 100,
    heroClass: cls,
    look: [weapon],
  };
}

function scene(cls: HeroClass, weapon: string, style: Style) {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout(cls, weapon), false);
  p.style = style;
  p.invulnTime = 0;
  // The arena's far wall is close ahead of the start, so everything plays toward -z.
  const e = createEnemy(s, world, 'grunt', p.x, p.z - 4, 0);
  e.x = p.x;
  e.z = p.z - 4;
  e.y = p.y;
  e.hp = e.maxHp = 10000;
  if (!s.enemies.includes(e)) s.enemies.push(e);
  return { s, p, e };
}

const press = (over: Partial<PlayerCommand>): PlayerCommand => ({ ...idleCommand(), aimX: 0, aimZ: -1, ...over });

/** Press a slot once and play it out; the kinds of ability the hero started. */
function fire(s: SimState, p: PlayerState, slot: 0 | 1): string[] {
  const seen: string[] = [];
  for (let i = 0; i < 120; i++) {
    stepSim(s, { p1: press(i === 0 ? (slot === 0 ? { ability1: true } : { ability2: true }) : {}) }, 1 / 60, world);
    for (const ev of s.events) if (ev.kind === 'ability' && ev.playerId === p.id) seen.push(ev.ability);
  }
  return seen;
}

describe('class abilities (the progression note, 7)', () => {
  it('gives each class its two with every weapon it may hold', () => {
    for (const cls of Object.keys(WEAPONS) as HeroClass[]) {
      for (const [weapon, style] of WEAPONS[cls]) {
        const { s, p } = scene(cls, weapon, style);
        expect(heroAbilities(p)).toEqual(CLASS_ABILITIES[cls]);
        expect(fire(s, p, 0), `${cls} ${weapon} slot 1`).toEqual([CLASS_ABILITIES[cls][0]]);
        p.magicka = 100;
        expect(fire(s, p, 1), `${cls} ${weapon} slot 2`).toEqual([CLASS_ABILITIES[cls][1]]);
      }
    }
  });

  it('keeps the style pair for a hero with no class (a henchman, a hero before the class screen)', () => {
    for (const style of ['sword', 'bow', 'staff'] as Style[]) expect(heroAbilities({ style })).toEqual(ABILITIES[style]);
    expect(abilityTitle({ heroClass: 'rogue' }, 'bow', 0)).toBe('Shadowstep');
    expect(abilityTitle({ heroClass: 'rogue' }, 'sword', 1)).toBe('Fan of Knives');
    expect(abilityTitle({}, 'sword', 0)).toBe('Charge');
  });

  it('Shadowstep steps behind a target in reach and strikes it there, with daggers and knives alike', () => {
    for (const [weapon, style] of WEAPONS.rogue) {
      const { s, e } = scene('rogue', weapon, style);
      e.ai = 'chase';
      let stepped: { z: number; behind: number } | null = null;
      for (let i = 0; i < 60 && !stepped; i++) {
        // Facing the Rogue, so behind it is the far side.
        e.yaw = 0;
        stepSim(s, { p1: press(i === 0 ? { ability1: true } : {}) }, 1 / 60, world);
        for (const ev of s.events) if (ev.kind === 'shadowstep') stepped = { z: ev.z, behind: e.z };
      }
      expect(stepped, weapon).not.toBeNull();
      expect(stepped!.z, weapon).toBeLessThan(stepped!.behind);
      expect(e.hp, weapon).toBeLessThan(e.maxHp);
    }
  });

  it('Shadowstep with nothing in reach is a dash', () => {
    const { s, p, e } = scene('rogue', 'iron-daggers', 'sword');
    s.enemies = [];
    const z0 = p.z;
    fire(s, p, 0);
    expect(z0 - p.z).toBeGreaterThan(tuning.abilities.shadowstepDistance * 0.8);
    expect(e.hp).toBe(e.maxHp);
  });

  it('Fan of Knives throws its knives all round, with daggers and knives alike', () => {
    for (const [weapon, style] of WEAPONS.rogue) {
      const { s, p } = scene('rogue', weapon, style);
      let thrown = 0;
      stepSim(s, { p1: press({ ability2: true }) }, 1 / 60, world);
      for (let i = 0; i < 30 && thrown === 0; i++) {
        stepSim(s, { p1: press({}) }, 1 / 60, world);
        thrown = s.projectiles.filter((q) => q.owner === p.id).length;
      }
      expect(thrown, weapon).toBe(tuning.abilities.fanOfKnivesKnives);
    }
  });

  it('plays the same twice and from a JSON copy halfway, a Rogue switching daggers for knives between floors', () => {
    const fired: string[] = [];
    const script = (s: SimState, from: number, to: number) => {
      for (let t = from; t < to; t++) {
        if (t === 300) {
          // Between floors: the knives on, the bow's style underneath.
          applyLoadout(s.players[0], loadout('rogue', 'iron-knives'), false);
          s.players[0].style = 'bow';
        }
        const k = t % 300;
        const cmd = press({ ability1: k === 5, ability2: k === 100, attack: k > 200 && k < 210, moveX: k > 250 ? 1 : 0 });
        stepSim(s, { p1: cmd }, 1 / 60, world);
        for (const ev of s.events) if (ev.kind === 'ability') fired.push(`${s.players[0].style} ${ev.ability}`);
      }
    };
    const play = () => {
      const { s } = scene('rogue', 'iron-daggers', 'sword');
      const hashes: string[] = [];
      for (let t = 0; t < 600; t += 50) {
        script(s, t, t + 50);
        hashes.push(JSON.stringify(s));
      }
      return { s, hashes };
    };
    const a = play();
    // Both of the Rogue's fired on each weapon.
    expect(fired).toEqual(['sword shadowstep', 'sword fanOfKnives', 'bow shadowstep', 'bow fanOfKnives']);
    const b = play();
    expect(b.hashes).toEqual(a.hashes);
    // Taken up halfway from a JSON copy, as a browser takes up a snapshot.
    const { s } = scene('rogue', 'iron-daggers', 'sword');
    script(s, 0, 300);
    const copy = JSON.parse(JSON.stringify(s)) as SimState;
    script(copy, 300, 600);
    expect(JSON.stringify(copy)).toBe(a.hashes[a.hashes.length - 1]);
  });
});

