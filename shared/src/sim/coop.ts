import { magickaMax } from './magicka';
import { staminaMax } from './stamina';
import { tuning, type Style } from '../config/tuning';
import { groundHeight, type World } from '../level/arena';
import { hurtHero } from './combat';
import type { BagRoom } from './bagRoom';
import type { Mods } from './gear';
import { createPlayer, levelHealth } from './player';
import { reflectFromHero } from './projectiles';
import type { TalentRanks } from './talents';
import type { SpecElements, Specs, SpecTree } from './specs';
import type { ComboMastery } from './mastery';
import type { HeroClass } from './classes';
import { championHealth, championRevive, slotted, type ChampionState } from './champion';
import type { PlayerCommand, PlayerState, SimState } from './types';

/**
 * Party plumbing (brief: "Co-op"): heroes joining and leaving, revives, and
 * the lag grace that makes remote dodges and parries fair. Solo is a party of
 * one, so all of this runs in single player too.
 */

/** Who a hero is: what each player brings from their own saved profile. */
export interface Loadout {
  name: string;
  xp: Record<Style, number>;
  talents: Record<Style, TalentRanks>;
  mods: Mods;
  maxHp: number;
  /** The catalogue ids of what the hero wears (T5c), so every player draws it. Absent in the slice. */
  look?: string[];
  /** The player's champion points (T6b). Absent in the slice. */
  champion?: ChampionState;
  /** Health potions on the belt (D4), kept in the browser's save between rooms; taken on joining only. */
  potions?: number;
  /** Blue (Magicka) potions on the belt, the same way. */
  bluePotions?: number;
  /** The bag's room for lumber, stone and finds (Michael, 31 Oct, A); absent, the hero is not limited. */
  bagRoom?: BagRoom;
  /** Specializations (the builds pass), one a style, each earned by that style's level. */
  spec?: Specs;
  /** The element chosen for a specialization that offers more than one; each must be its specialization's. */
  elements?: SpecElements;
  /** A specialization's tree picks (Michael's A, 8 Nov); each its specialization's, one a row, opened by level. */
  tree?: SpecTree;
  /** Payoffs landed per combo (combo mastery), counted on from here by the server. */
  mastery?: ComboMastery;
  /** The hero's class (the progression cut's classes item); absent on a save from before the class screen. */
  heroClass?: HeroClass;
  /** The cards learned (the cards item), by id; checked against the class and the level in `readLoadout`. */
  cards?: string[];
  /** Slots 1 and 2 (the cards item): each the class's own or an ability card learned; absent, the class's two. */
  slotted?: [string, string];
  /** The attunement worn (the Sorceress's bolts): an attunement card learned. */
  attunement?: string;
}

/** Put a loadout on a hero; refill = full health (between runs). */
export function applyLoadout(p: PlayerState, l: Loadout, refill: boolean): void {
  p.name = l.name;
  p.xp = { ...l.xp };
  p.talents = structuredClone(l.talents);
  p.mods = structuredClone(l.mods);
  // Vitality is applied here, on the server's numbers, so its ceiling holds whatever the browser sends.
  const base = l.champion ? Math.round(l.maxHp * (1 + championHealth(l.champion))) : l.maxHp;
  // Each level's health (healthPerLevel) comes on top, here and each tick after (refreshLevelHealth).
  if (tuning.progression.healthPerLevel > 0) {
    p.hpBase = base;
    p.maxHp = levelHealth(p, base);
  } else {
    delete p.hpBase;
    p.maxHp = base;
  }
  if (l.look) p.look = [...l.look];
  else delete p.look;
  if (l.heroClass) p.heroClass = l.heroClass;
  else delete p.heroClass;
  if (l.heroClass && l.slotted) p.slotted = [l.slotted[0], l.slotted[1]];
  else delete p.slotted;
  if (l.heroClass && l.attunement) p.attunement = l.attunement;
  else delete p.attunement;
  if (l.heroClass && l.cards?.length) p.cards = [...l.cards];
  else delete p.cards;
  if (l.champion) p.champion = structuredClone(l.champion);
  else delete p.champion;
  if (l.bagRoom) p.bagRoom = { ...l.bagRoom };
  else delete p.bagRoom;
  if (l.spec && Object.keys(l.spec).length > 0) p.spec = { ...l.spec };
  else delete p.spec;
  if (p.spec && l.elements && Object.keys(l.elements).length > 0) p.elements = { ...l.elements };
  else delete p.elements;
  if (p.spec && l.tree && Object.keys(l.tree).length > 0) p.tree = structuredClone(l.tree);
  else delete p.tree;
  if (l.mastery && Object.keys(l.mastery).length > 0) p.mastery = { ...l.mastery };
  else delete p.mastery;
  p.hp = refill ? p.maxHp : Math.min(p.hp, p.maxHp);
  // The blue and green bars grow with the hero's level; a refill (a join, between runs) fills them to it.
  if (refill) {
    p.magicka = magickaMax(p);
    p.stamina = staminaMax(p);
  }
}

/**
 * Whether slotted perks may change here (plan 3a; Michael, 28 Oct): in the village, in a floor's rest
 * room once the party has reached it, and in the arena's antechamber. Elsewhere a hero keeps its four.
 */
export function slotsOpen(state: SimState, village: boolean): boolean {
  if (village) return true;
  if (state.floor) return state.floor.rested;
  return state.run.phase === 'ante';
}

/** A friend joins: beside the first standing hero, briefly invulnerable (brief: 2 s). */
export function addPlayer(state: SimState, world: World, id: string, loadout: Loadout, remote: boolean): PlayerState {
  const anchor = state.players.find((p) => p.mode !== 'down') ?? state.players[0];
  const level = world.level;
  const x = anchor ? anchor.x + Math.cos(anchor.yaw) * 1.5 : level.spawn.x;
  const z = anchor ? anchor.z - Math.sin(anchor.yaw) * 1.5 : level.spawn.z;
  const p = createPlayer(id, x, z, anchor ? anchor.yaw : (level.spawn.yawDeg * Math.PI) / 180);
  p.y = groundHeight(world, x, z);
  applyLoadout(p, loadout, true);
  p.invulnTime = tuning.coop.joinInvulnMs / 1000;
  p.lagGrace = remote ? tuning.coop.lagGraceMs / 1000 : 0;
  p.draughts = Math.round(tuning.coop.draughtsPerFloor);
  // The belt comes with the hero into each room; later loadouts (gear changes) leave it as the fight has it.
  if (loadout.potions) p.potions = Math.min(tuning.loop.potionMax, loadout.potions);
  if (loadout.bluePotions) p.bluePotions = Math.min(tuning.loop.potionMax, loadout.bluePotions);
  state.players.push(p);
  state.events.push({ kind: 'playerJoined', playerId: id, name: p.name });
  return p;
}

export function removePlayer(state: SimState, id: string): void {
  const p = state.players.find((pl) => pl.id === id);
  if (!p) return;
  state.players = state.players.filter((pl) => pl.id !== id);
  state.drops = state.drops.filter((d) => d.owner !== id);
  // Leaving mid-floor gives up what was not banked; the next to take this id starts with nothing.
  if (state.floor) delete state.floor.carried[id];
  state.pendingHits = state.pendingHits.filter((h) => h.playerId !== id);
  state.events.push({ kind: 'playerLeft', playerId: id, name: p.name });
}

/**
 * Hold interact next to a downed ally for coop.reviveMs to bring them back. With Hearthgate's downs
 * (T5) an ally who has bled out needs the helper's Revive Draught, used when the revive completes.
 */
export function stepRevives(state: SimState, commands: Record<string, PlayerCommand>, dt: number): void {
  const c = tuning.coop;
  // Cursed (P8): no revives on this run; a downed hero waits for the room to be cleared.
  if (state.floor?.modifier === 'cursed') return;
  for (const down of state.players) {
    if (down.mode !== 'down') {
      down.reviveProgress = 0;
      continue;
    }
    const helper = state.players.find(
      (p) =>
        p !== down &&
        (p.mode === 'move' || p.mode === 'guard') &&
        commands[p.id]?.interact &&
        (down.bleed === undefined || down.bleed > 0 || (p.draughts ?? 0) > 0) &&
        Math.hypot(p.x - down.x, p.z - down.z) <= c.reviveRadius &&
        Math.abs(p.y - down.y) < 1.2,
    );
    if (!helper) {
      // Letting go loses progress quickly but not instantly.
      down.reviveProgress = Math.max(0, down.reviveProgress - dt * 2);
      continue;
    }
    down.reviveProgress += dt;
    if (down.reviveProgress * 1000 >= c.reviveMs * (1 - championRevive(helper))) {
      const draught = down.bleed !== undefined && down.bleed <= 0;
      if (draught) helper.draughts = (helper.draughts ?? 1) - 1;
      delete down.bleed;
      down.mode = 'move';
      down.hp = Math.max(1, down.maxHp * (slotted(helper, 'lifeline') ? Math.min(1, c.reviveHpFrac * tuning.champion.lifelineHpMult) : c.reviveHpFrac));
      down.invulnTime = tuning.combat.reviveInvulnMs / 1000;
      down.reviveProgress = 0;
      down.downTime = 0;
      state.events.push(draught ? { kind: 'revived', playerId: down.id, by: helper.id, draught } : { kind: 'revived', playerId: down.id, by: helper.id });
    }
  }
}

/**
 * Hits on remote players land after their lag grace, or straight away once
 * they dodge or guard. A dodge that started in time is then invulnerable, and
 * a guard raised in time parries: what was on time on their screen counts.
 */
export function stepPendingHits(state: SimState): void {
  if (state.pendingHits.length === 0) return;
  const keep: typeof state.pendingHits = [];
  for (const ph of state.pendingHits) {
    const p = state.players.find((pl) => pl.id === ph.playerId);
    if (!p) continue;
    const due = state.time - ph.at >= p.lagGrace || p.mode === 'dodge' || p.mode === 'guard' || p.mode === 'down';
    if (!due) {
      keep.push(ph);
      continue;
    }
    const result = hurtHero(state, p, { ...ph.hit, late: true });
    if (result === 'parried' && ph.hit.arrow && ph.hit.enemyId !== undefined) reflectFromHero(state, p, ph.hit.damage, ph.hit.enemyId);
  }
  state.pendingHits = keep;
}
