import { CLASS_NAMES, heroAbilities, type HeroClass } from './classes';
import { cardById } from './cards';
import { ABILITIES, ABILITY_NAMES, enemyStats, tuning, type Style } from '../config/tuning';
import { sphereCast, type Collider } from '../level/geometry';
import { damageEnemy, isTargetable, type HitSpec } from './combat';
import { spawnArrow } from './projectiles';
import { levelFor } from './gear';
import { roleOf, type EnemyRole } from './roles';
import { skeletonCap } from './summons';
import type { BrambleGround, EnemyState, PlayerState, ProjectileState, SimState, TrailGround } from './types';

/**
 * The cards' mechanics (the cards item), which began as the specializations' (the builds pass, 6 Nov
 * 2026). The specializations, their trees and their elements came out with the progression cut's
 * removal item; what a card does is here, read by the sim from the hero's learned and slotted cards.
 */

export type Element = 'holy' | 'fire' | 'frost' | 'earth' | 'air' | 'shadow' | 'nature';

/** A hero's title in a style: the slice's names. */
export const STYLE_TITLES: Record<Style, string> = { sword: 'Knight', bow: 'Archer', staff: 'Mage' };

/** The hero's title: its class's name (a Rogue with daggers is a Rogue, not a Knight), the style's for a hero with none yet. */
export function heroTitle(style: Style, heroClass?: HeroClass): string {
  return heroClass ? CLASS_NAMES[heroClass] : STYLE_TITLES[style];
}

/** The name of a style's ability on slot 1 or 2: a card's on the slot, else the class's own. */
export function abilityTitle(p: Pick<PlayerState, 'heroClass' | 'slotted'>, style: Style, slot: 0 | 1): string {
  const card = p.heroClass && p.slotted ? cardById(p.slotted[slot]) : undefined;
  if (card) return card.name;
  const own = heroAbilities({ heroClass: p.heroClass, style, ...(p.slotted ? { slotted: p.slotted } : {}) })[slot];
  if (own !== ABILITIES[style][slot]) return ABILITY_NAMES[own];
  return ABILITY_NAMES[ABILITIES[style][slot]];
}

/** The colour each element tints a hero's attacks (the combat builds page's swatches). */
export const ELEMENT_COLOUR: Record<Element, number> = {
  holy: 0xffd35a,
  fire: 0xff6b3d,
  frost: 0x6cc8ff,
  earth: 0xb08a4e,
  air: 0xf4f8fb,
  shadow: 0xa274ff,
  nature: 0x7fd36b,
};

export const ELEMENT_NAMES: Record<Element, string> = {
  holy: 'Holy',
  fire: 'Fire',
  frost: 'Frost',
  earth: 'Earth',
  air: 'Air',
  shadow: 'Shadow',
  nature: 'Nature',
};

export const ELEMENT_IDS = Object.keys(ELEMENT_COLOUR) as Element[];

/** Whether a hero with a class learned this card (the cards item): its passives and upgrades act on it. */
export function hasCard(p: Pick<PlayerState, 'heroClass' | 'cards'>, id: string): boolean {
  return !!p.heroClass && !!p.cards?.includes(id);
}

/** Whether the ability under way was started from this card on its slot. */
export function firing(p: Pick<PlayerState, 'abilityCard'>, id: string): boolean {
  return p.abilityCard === id;
}

/**
 * Cataclysm (the Sorcerer's Crescendo): every standing enemy within `specs.cataclysmRadius` takes
 * `specs.cataclysmDamage` of a Charge's hit, shaped by the Sorcerer's element as an Attuned bolt's
 * is (Fire `specs.novaFireDamage` as hard, Frost freezing `specs.attuneFreezeS`, Earth staggering,
 * Air throwing them outward). Only the server's hits count.
 */
function cataclysm(state: SimState, p: PlayerState): void {
  const s = tuning.specs;
  // A Sorceress's worn attunement (the Cataclysm card), else the Sorcerer's element.
  const el = (p.heroClass && p.attunement ? ATTUNEMENT_ELEMENT[p.attunement] : undefined) ?? 'fire';
  state.events.push({ kind: 'attune', playerId: p.id, element: el, x: p.x, y: p.y + 1.1, z: p.z, radius: s.cataclysmRadius });
  for (const e of state.enemies) {
    if (!isTargetable(e) || Math.abs(e.y - p.y) > 1.2) continue;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > s.cataclysmRadius + enemyStats(e.kind).radius) continue;
    const hit: HitSpec = {
      attackerId: p.id,
      damage: tuning.abilities.chargeDamage * tuning.combat.baseDamage * s.cataclysmDamage * (el === 'fire' ? s.novaFireDamage : 1),
      poise: el === 'earth' ? 1000 : 0.5,
      knockback: el === 'air' ? s.attuneAirKnockback * 2 : 0.3,
      heavy: el === 'earth',
      dirX: d > 0 ? dx / d : 0,
      dirZ: d > 0 ? dz / d : 1,
      x: e.x,
      y: e.y + 1,
      z: e.z,
      style: 'staff',
      area: true,
      ...(el === 'frost' ? { freezeTime: s.attuneFreezeS } : {}),
    };
    damageEnemy(state, e, hit);
  }
}

/**
 * The Crescendo cards (the cards item): on its slot each fires its specialization's capstone as the
 * ability it rides on goes off, so a hero with no specialization and Flow off still has it. Called
 * from the ability's fire, on the server and in prediction alike, as the capstones always were.
 */
export function cardCrescendo(state: SimState, p: PlayerState): void {
  const card = p.abilityCard;
  if (!card || !p.heroClass) return;
  const s = tuning.specs;
  if (card === 'knight.judgement') judgement(state, p);
  else if (card === 'knight.blade-tempest') bladeTempest(state, p);
  else if (card === 'sorceress.cataclysm') cataclysm(state, p);
  else if (card === 'sorceress.army-of-the-dead') armyOfTheDead(p);
  else if (card === 'ranger.wildwood') seedBrambles(state, p, p.x, p.z, s.brambleRadius * s.wildwoodRadiusMult * (hasCard(p, 'ranger.thicket') ? s.treeThicketMult : 1));
  else if (card === 'ranger.stormcaller') {
    // A charged shot's mark on each, or a Scout's with the Marked card.
    for (const e of state.enemies) {
      if (isTargetable(e) && Math.abs(e.y - p.y) < 1.2 && Math.hypot(e.x - p.x, e.z - p.z) <= s.stormcallRadius) scoutMark(state, p, e, true);
    }
  } else if (card === 'rogue.thousand-cuts') {
    // A second fan on the class's own, and the priming a roll through an enemy would give.
    fanOfKnives(state, p, true);
    primeShadow(state, p);
  }
}

/**
 * Blade Tempest (the Spellblade's Crescendo): a trail of their element `specs.tempestTrailLength`
 * long, centred on the hero along their facing, and every standing enemy within the Whirlwind's
 * reach plus the blades' band takes each blade's hit at once, as a spin's would. Prediction lays the
 * trail; the hits are judged against the enemies it has, and only the server's count.
 */
function bladeTempest(state: SimState, p: PlayerState): void {
  const s = tuning.specs;
  const a = tuning.abilities;
  const half = s.tempestTrailLength / 2;
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  const charge = a.chargeDamage * tuning.combat.baseDamage;
  const kept = (state.trails ?? []).filter((g) => g.by !== p.id && g.until > state.time);
  state.trails = kept;
  layTrail(state, p, p.x - fx * half, p.z - fz * half, charge, 'sword');
  const mine = state.trails.find((g) => g.by === p.id)!;
  mine.x1 = p.x + fx * half;
  mine.z1 = p.z + fz * half;
  const blades = bladeCount(p);
  const whirl = a.whirlwindDamage * tuning.combat.baseDamage;
  const reach = a.whirlwindRadius + s.spectralBladeReach;
  if (blades <= 0) return;
  for (const e of state.enemies) {
    if (!isTargetable(e) || Math.abs(e.y - p.y) > 1.2) continue;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const d = Math.max(Math.hypot(dx, dz), 1e-3);
    if (d > reach + enemyStats(e.kind).radius) continue;
    damageEnemy(state, e, {
      attackerId: p.id,
      damage: whirl * bladeDamage(p) * blades,
      poise: 0.4 * blades,
      knockback: 0,
      heavy: false,
      style: p.style,
      dirX: dx / d,
      dirZ: dz / d,
      x: e.x - (dx / d) * enemyStats(e.kind).radius,
      y: e.y + 1,
      z: e.z - (dz / d) * enemyStats(e.kind).radius,
    });
  }
}

/** How many spectral blades circle this Spellblade's spin: `specs.spectralBlades`, one more with Third Blade, four at most. */
export function bladeCount(p: PlayerState): number {
  return Math.min(4, Math.round(tuning.specs.spectralBlades) + (hasCard(p, 'knight.third-blade') ? 1 : 0));
}

/** Whether this hero's spins conjure spectral blades: a Spellblade's, or a hero with the Spectral Blades card (the cards item). */
export function hasSpectralBlades(p: PlayerState): boolean {
  return hasCard(p, 'knight.spectral-blades');
}

/** The share of a Whirlwind's hit each blade deals: `specs.spectralBladeDamage`, or Keen Edges'. */
function bladeDamage(p: PlayerState): number {
  return hasCard(p, 'knight.keen-edges') ? tuning.specs.treeKeenBladeDamage : tuning.specs.spectralBladeDamage;
}

/**
 * Judgement (the Paladin's Crescendo): consecrate where they stand and taunt every standing enemy
 * the new ring reaches. Enemies act on a taunt only on the server, so prediction's copy is drawn and dropped.
 */
function judgement(state: SimState, p: PlayerState): void {
  consecrate(state, p);
  const ring = state.consecrated?.find((g) => g.by === p.id);
  if (!ring) return;
  for (const e of state.enemies) {
    if (isTargetable(e) && Math.hypot(e.x - ring.x, e.z - ring.z) <= ring.radius) taunt(state, p, e, true);
  }
}

/**
 * Shield Rush (the Paladin's Charge): the enemy it hits turns on the Paladin for `specs.tauntSeconds`,
 * whoever is nearer. Called where the Charge lands, on the server and in prediction alike; enemies are
 * only stepped on the server, so only the server's copy acts on it.
 */
export function taunt(state: SimState, p: PlayerState, e: EnemyState, alone = false): void {
  const s = tuning.specs;
  // A Paladin's Charge, or the Shield Rush card's (the cards item).
  if ((!firing(p, 'knight.shield-rush') && !firing(p, 'knight.judgement')) || s.tauntSeconds <= 0) return;
  const seconds = hasCard(p, 'knight.long-grudge') ? s.treeTauntSeconds : s.tauntSeconds;
  e.taunt = { by: p.id, until: state.time + seconds };
  state.events.push({ kind: 'taunt', playerId: p.id, enemyId: e.id, x: e.x, z: e.z });
  // Wide Rush (the tree's third row): the enemies about the one hit turn too.
  if (alone || !(hasCard(p, 'knight.wide-rush'))) return;
  for (const o of state.enemies) {
    if (o !== e && isTargetable(o) && Math.hypot(o.x - e.x, o.z - e.z) <= s.treeWideRushRadius) taunt(state, p, o, true);
  }
}

/** The hero a taunt holds this enemy to, while it lasts and they stand; null otherwise (and a spent taunt is dropped). */
export function tauntedBy(state: SimState, e: EnemyState): PlayerState | null {
  const t = e.taunt;
  if (!t) return null;
  const p = t.until > state.time ? state.players.find((o) => o.id === t.by) : undefined;
  if (!p || p.mode === 'down') {
    delete e.taunt;
    return null;
  }
  return p;
}

/**
 * Consecrate (the Paladin's Whirlwind): where the spin ends it leaves a holy ring, one a Paladin (a
 * new one replaces their last), for `specs.consecrateSeconds`. Stepped in stepAbility, so prediction
 * draws its own at once and the server's copy replaces it with the next snapshot.
 */
export function consecrate(state: SimState, p: PlayerState): void {
  // A Paladin's Whirlwind, or the Consecrate card's (the cards item).
  if ((!firing(p, 'knight.consecrate') && !firing(p, 'knight.judgement')) || tuning.specs.consecrateSeconds <= 0) return;
  const s = tuning.specs;
  const kept = (state.consecrated ?? []).filter((g) => g.by !== p.id && g.until > state.time);
  // Hallowed Ground the card is the tree's Hallowed Ground and Sanctuary together.
  const hallowed = hasCard(p, 'knight.hallowed-ground');
  const radius = s.consecrateRadius * (hallowed ? s.treeHallowedRadiusMult : 1);
  const seconds = hallowed ? s.treeSanctuarySeconds : s.consecrateSeconds;
  kept.push({ by: p.id, x: p.x, y: p.y, z: p.z, radius, until: state.time + seconds });
  state.consecrated = kept;
}

/** What share of a hit a hero standing on consecrated ground takes: `specs.consecrateDamageTaken` inside a live ring, else 1. */
export function consecratedMult(state: SimState, p: PlayerState): number {
  const rings = state.consecrated;
  if (!rings) return 1;
  for (const g of rings) {
    if (g.until > state.time && Math.hypot(p.x - g.x, p.z - g.z) <= g.radius) return tuning.specs.consecrateDamageTaken;
  }
  return 1;
}

/** Spent rings leave the state, so a snapshot carries only live ones (and none once all have faded). */
export function fadeConsecrated(state: SimState): void {
  const live = state.consecrated!.filter((g) => g.until > state.time);
  if (live.length > 0) state.consecrated = live;
  else delete state.consecrated;
}

/** Bulwark (the Paladin's signature): whether this hero's guard holds against a heavy hit instead of breaking. */
export function guardHoldsHeavy(p: PlayerState): boolean {
  return tuning.specs.bulwarkHolds && (hasCard(p, 'knight.bulwark'));
}

/**
 * The tank's stance (B8, Michael's A, 17 Nov): a guard with a shield or a buckler in the off-hand walks
 * at `guard.stanceMoveFrac` and is pushed back by a heavy instead of broken. Read from the hero's own
 * mods, so prediction walks the same speed the server does.
 */
export function inStance(p: PlayerState): boolean {
  return p.mods.offhand === 'shield' || p.mods.offhand === 'buckler';
}

/**
 * Bulwark's pulse: a Paladin's perfect parry heals every standing hero within `specs.bulwarkRadius`,
 * the Paladin too, by `specs.bulwarkHeal` of their health. Parries are judged as a hit lands, which
 * is the server's alone, so this never runs in prediction.
 */
export function holyPulse(state: SimState, p: PlayerState): void {
  const s = tuning.specs;
  // A Paladin's, or a hero with the Mercy card (the cards item).
  if (!hasCard(p, 'knight.mercy')) return;
  // B8: the pulse also gives the Paladin a short reduction, the tank's breath after a perfect parry.
  if (s.bulwarkReduction > 0) p.bulwarkUntil = state.time + s.bulwarkReductionMs / 1000;
  if (s.bulwarkHeal <= 0) return;
  let healed = 0;
  const reach = hasCard(p, 'knight.rallying-light') ? s.treeRallyingRadius : s.bulwarkRadius;
  const heal = s.bulwarkHeal * (hasCard(p, 'knight.oath-of-mercy') ? s.treeMercyMult : 1);
  for (const o of state.players) {
    // Self-heals only (Michael, 15 Nov, A): the pulse heals the Paladin alone.
    if (o !== p) continue;
    if (o.mode === 'down' || o.hp <= 0 || Math.hypot(o.x - p.x, o.z - p.z) > reach) continue;
    const before = o.hp;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * heal);
    if (o.hp > before) healed++;
  }
  state.events.push({ kind: 'holyPulse', playerId: p.id, x: p.x, y: p.y, z: p.z, healed });
}

/** The roles Blade Storm can draw in: everything but the shielded, the heavy, the elite and bosses. */
const LIGHT_ROLES: ReadonlySet<EnemyRole> = new Set(['fodder', 'archer', 'caster', 'leader', 'charger']);

/** Whether this enemy is rooted to the spot this tick: it still turns and strikes, but does not walk. */
export function isRooted(state: SimState, e: EnemyState): boolean {
  if (e.rootUntil === undefined) return false;
  if (e.rootUntil > state.time) return true;
  delete e.rootUntil;
  return false;
}

/**
 * Thornshot (the Ranger's signature): a Ranger's charged shot roots a light enemy it hits for
 * `specs.thornRootS` and slows a heavier one (the shielded, heavies, elites, bosses) for
 * `specs.thornSlowS`. Called as the arrow lands; enemies are the server's, so only its copy holds.
 */
export function thornshot(state: SimState, owner: PlayerState | undefined, e: EnemyState): void {
  if (!owner || !hasCard(owner, 'ranger.thornshot') || e.ai === 'dead') return;
  const s = tuning.specs;
  const grasp = hasCard(owner, 'ranger.grasping-thorns') && roleOf(e.kind) !== 'boss';
  if (LIGHT_ROLES.has(roleOf(e.kind)) || grasp) {
    const hold = hasCard(owner, 'ranger.deep-roots') ? s.treeThornRootS : s.thornRootS;
    if (hold <= 0) return;
    const fresh = !isRooted(state, e);
    e.rootUntil = Math.max(e.rootUntil ?? 0, state.time + hold);
    if (fresh) state.events.push({ kind: 'rooted', playerId: owner.id, enemyId: e.id, x: e.x, z: e.z });
  } else if (s.thornSlowS > 0) {
    e.slowTime = Math.max(e.slowTime, s.thornSlowS);
  }
}

/**
 * Bramble Rain (the Ranger's Volley): with the arrows, a patch of brambles takes root
 * `specs.brambleRange` ahead (short of a wall), `specs.brambleRadius` across, for
 * `specs.brambleSeconds`; one a Ranger, a new one replacing their last. Fired with the ability, so
 * prediction draws its own at once and the server's copy replaces it with the next snapshot.
 */
export function brambleRain(state: SimState, p: PlayerState, colliders: readonly Collider[]): void {
  const s = tuning.specs;
  if (!firing(p, 'ranger.bramble-rain') || s.brambleSeconds <= 0) return;
  const dir = { x: Math.sin(p.yaw), y: 0, z: Math.cos(p.yaw) };
  const free = sphereCast({ x: p.x, y: p.y + 1, z: p.z }, dir, s.brambleRange, 0.3, colliders, (c) => c.blocksMovement);
  const d = free >= s.brambleRange ? s.brambleRange : Math.max(0, free - 0.3);
  seedBrambles(state, p, p.x + dir.x * d, p.z + dir.z * d, s.brambleRadius * (hasCard(p, 'ranger.thicket') ? s.treeThicketMult : 1));
}

/** A Ranger's bramble patch at (x, z), replacing their last; Overgrowth's lasts longer. */
function seedBrambles(state: SimState, p: PlayerState, x: number, z: number, radius: number): void {
  const s = tuning.specs;
  const kept = (state.brambles ?? []).filter((g) => g.by !== p.id && g.until > state.time);
  const element: Element = 'nature';
  // Thicket the card is the tree's Thicket and Overgrowth together.
  const seconds = hasCard(p, 'ranger.thicket') ? s.treeBrambleSeconds : s.brambleSeconds;
  kept.push({ by: p.id, x, y: p.y, z, radius, until: state.time + seconds, element });
  state.brambles = kept;
}

/** How long each tick in a bramble patch holds an enemy: a little past the tick, so stepping out lets go at once. */
const BRAMBLE_HOLD_S = 0.1;

/**
 * Each tick, a light enemy standing in a live bramble patch is rooted and a heavier one slowed, for as
 * long as it stays; spent patches leave the state. The server's enemies alone act on it.
 */
export function stepBrambles(state: SimState): void {
  const live: BrambleGround[] = state.brambles!.filter((g) => g.until > state.time);
  if (live.length === 0) {
    delete state.brambles;
    return;
  }
  state.brambles = live;
  for (const e of state.enemies) {
    if (!isTargetable(e)) continue;
    const er = enemyStats(e.kind).radius;
    if (!live.some((g) => Math.abs(e.y - g.y) < 1.2 && Math.hypot(e.x - g.x, e.z - g.z) <= g.radius + er)) continue;
    if (LIGHT_ROLES.has(roleOf(e.kind))) e.rootUntil = Math.max(e.rootUntil ?? 0, state.time + BRAMBLE_HOLD_S);
    else e.slowTime = Math.max(e.slowTime, BRAMBLE_HOLD_S);
  }
}

/**
 * Snare Trap (the Ranger's Disengage): where the Ranger stood as they leapt away, a trap
 * `specs.snareRadius` across waits `specs.snareSeconds`; one a Ranger, a new one replacing their last.
 */
export function snareTrap(state: SimState, p: PlayerState): void {
  const s = tuning.specs;
  if (!firing(p, 'ranger.snare-trap') || s.snareSeconds <= 0) return;
  const live = (state.snares ?? []).filter((g) => g.until > state.time);
  // One a Ranger, or two with Twin Snares: the newest of the old ones stays.
  const mine = live.filter((g) => g.by === p.id);
  // Iron Jaws the card is the tree's Twin Snares and Iron Jaws together.
  const keep = hasCard(p, 'ranger.iron-jaws') ? mine.slice(-1) : [];
  const kept = [...live.filter((g) => g.by !== p.id), ...keep];
  const element: Element = 'nature';
  kept.push({ by: p.id, x: p.x, y: p.y, z: p.z, radius: s.snareRadius, until: state.time + s.snareSeconds, element });
  state.snares = kept;
}

/**
 * The first enemy to step into a live Snare Trap springs it: a light one is rooted for
 * `specs.snareRootS`, a heavier one slowed as long, and the trap is spent. The server's alone.
 */
export function stepSnares(state: SimState): void {
  const live: BrambleGround[] = [];
  for (const g of state.snares!) {
    if (g.until <= state.time) continue;
    const e = state.enemies.find(
      (o) => isTargetable(o) && Math.abs(o.y - g.y) < 1.2 && Math.hypot(o.x - g.x, o.z - g.z) <= g.radius + enemyStats(o.kind).radius,
    );
    if (!e) {
      live.push(g);
      continue;
    }
    const owner = state.players.find((o) => o.id === g.by);
    const hold = owner && hasCard(owner, 'ranger.iron-jaws') ? tuning.specs.treeSnareRootS : tuning.specs.snareRootS;
    if (LIGHT_ROLES.has(roleOf(e.kind))) e.rootUntil = Math.max(e.rootUntil ?? 0, state.time + hold);
    else e.slowTime = Math.max(e.slowTime, hold);
    state.events.push({ kind: 'rooted', playerId: g.by, enemyId: e.id, x: e.x, z: e.z });
  }
  if (live.length > 0) state.snares = live;
  else delete state.snares;
}

/**
 * Marked (the Scout's signature): every arrow a Scout lands marks its enemy for `specs.markSeconds`,
 * after the arrow's own damage. Called as the arrow lands, so prediction marks its own copy too.
 * Marked for everyone (the states, Michael's A on more states, 10 Nov; the design doc's Marked:
 * Hunter abilities apply it, any party member consumes it): any hero's
 * charged shot marks for `combos.huntMarkSeconds`, a plain mark (the party's bonus, none of the
 * Scout's Flow or tree), and never over a live Scout's mark, which is the stronger.
 */
export function scoutMark(state: SimState, owner: PlayerState | undefined, e: EnemyState, charged = false): void {
  if (!owner || tuning.specs.markSeconds <= 0 || !isTargetable(e)) return;
  if (!marksLikeScout(owner)) {
    huntMark(state, owner, e, charged);
    return;
  }
  const fresh = !e.scoutMark || e.scoutMark.until <= state.time;
  e.scoutMark = { by: owner.id, until: state.time + tuning.specs.markSeconds };
  if (fresh) state.events.push({ kind: 'scoutMarked', playerId: owner.id, enemyId: e.id, x: e.x, z: e.z });
}

/** Whether every arrow this hero lands marks (a Scout's, or a hero with the Marked card), not only a charged shot. */
export function marksLikeScout(p: PlayerState): boolean {
  return hasCard(p, 'ranger.marked');
}

function huntMark(state: SimState, owner: PlayerState, e: EnemyState, charged: boolean): void {
  const c = tuning.combos;
  if (!charged || c.huntMarkSeconds <= 0) return;
  const m = e.scoutMark;
  const live = !!m && m.until > state.time;
  const marker = state.players.find((p) => p.id === m?.by);
  if (live && m!.by !== owner.id && marker && marksLikeScout(marker)) return;
  e.scoutMark = { by: owner.id, until: Math.max(live ? m!.until : 0, state.time + c.huntMarkSeconds) };
  if (!live) state.events.push({ kind: 'scoutMarked', playerId: owner.id, enemyId: e.id, x: e.x, z: e.z });
}

/**
 * What a party hit on a marked enemy is multiplied by: `1 + specs.markDamageBonus` while the mark
 * lasts, the Scout's own hits too, each also filling the Scout's Flow by `specs.markFlowGain`. A
 * bleed's tick neither gains nor pays; a spent mark is dropped.
 */
export function markedMult(state: SimState, e: EnemyState, hero: PlayerState | undefined, dot: boolean | undefined): number {
  const m = e.scoutMark;
  if (!m) return 1;
  if (m.until <= state.time) {
    delete e.scoutMark;
    return 1;
  }
  if (!hero || dot) return 1;
  const s = tuning.specs;
  const marker = state.players.find((p) => p.id === m.by);
  // A hunter's mark (anyone's charged shot) pays the party and nothing more: the Flow and the tree are the Scout's.
  if (!marker || !marksLikeScout(marker)) return 1 + s.markDamageBonus;
  const scout = marker;
  return 1 + (scout && hasCard(scout, 'ranger.exposed') ? s.treeExposedBonus : s.markDamageBonus);
}

/**
 * What any hit on a hexed enemy is multiplied by: `1 + specs.hexDamageBonus` while the Warlock's hex
 * lasts, everyone's hits alike. A tick of damage over time takes nothing; a spent hex is dropped.
 */
export function hexedMult(state: SimState, e: EnemyState, hero: PlayerState | undefined, dot: boolean | undefined): number {
  const h = e.hex;
  if (!h) return 1;
  if (h.until <= state.time) {
    delete e.hex;
    return 1;
  }
  if (!hero || dot) return 1;
  return 1 + tuning.specs.hexDamageBonus;
}

/**
 * Leech (the card), after a hit's damage: a Sorceress's staff hit on an enemy a Curse Ring hexed
 * drains `specs.treeHexDrain` of its damage back as her health. Bolts and bursts are the server's,
 * so the drain is too.
 */
export function warlockHex(hero: PlayerState | undefined, hit: HitSpec, damage: number, wasHexed: boolean): void {
  const s = tuning.specs;
  if (!hero || hit.style !== 'staff' || hit.dot || s.hexSeconds <= 0) return;
  // The Leech card (the cards item) drains from a hex anyone's Curse Ring left, and hexes nothing itself.
  if (wasHexed && hasCard(hero, 'sorceress.leech') && hero.mode !== 'down' && s.treeHexDrain > 0) hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, damage) * s.treeHexDrain);
}

/** Hex an enemy for the Warlock's `specs.hexSeconds` (Lasting Hex's, with it), never cutting short a longer one. */
function hexOn(state: SimState, hero: PlayerState, e: EnemyState): void {
  const s = tuning.specs;
  const fresh = !e.hex || e.hex.until <= state.time;
  const seconds = s.hexSeconds;
  // An orb never cuts short a longer hex a Curse Ring left.
  e.hex = { by: hero.id, until: Math.max(fresh ? 0 : e.hex!.until, state.time + seconds) };
  if (fresh) state.events.push({ kind: 'hexed', playerId: hero.id, enemyId: e.id, x: e.x, y: e.y, z: e.z });
}

/** Whether this hero's frost ring is a Warlock's Curse Ring: it hexes, and freezes nothing. */
export function isCurseRing(p: PlayerState): boolean {
  return firing(p, 'sorceress.curse-ring') && tuning.specs.curseRingHexS > 0;
}

/**
 * Curse Ring (the Warlock's frost ring): every enemy the ring reaches is hexed for `specs.curseRingHexS`
 * (longer than an orb's), whether the ring's own hit got through a shield or not. The ring is shadow,
 * not frost, so it freezes nothing (and so sets up no Shatter). Stepped where the ring fires, both sides.
 */
export function curseRing(state: SimState, p: PlayerState, e: EnemyState): void {
  if (!isCurseRing(p) || !isTargetable(e)) return;
  const until = state.time + tuning.specs.curseRingHexS;
  if (!e.hex || e.hex.until < until) e.hex = { by: p.id, until };
}

/**
 * Shadow Swap (the Warlock's Blink): with an enemy targeted as the Blink starts, no further than the
 * Blink would go plus `specs.swapReach` and on the same level, the Warlock and it change places, the
 * enemy turned about; a boss is too heavy to move and the Blink goes as ever. Both sides step it, so
 * prediction swaps at once and the server's copy of the enemy settles where it lands.
 */
export function shadowSwap(state: SimState, p: PlayerState, blinkDistance: number): boolean {
  if (!firing(p, 'sorceress.shadow-swap') || tuning.specs.swapReach < 0 || p.attackTarget < 0) return false;
  const e = state.enemies.find((o) => o.id === p.attackTarget);
  if (!e || !isTargetable(e) || roleOf(e.kind) === 'boss' || Math.abs(e.y - p.y) > 1.2) return false;
  if (Math.hypot(e.x - p.x, e.z - p.z) > blinkDistance + tuning.specs.swapReach) return false;
  const from = { x: p.x, z: p.z };
  p.x = e.x;
  p.z = e.z;
  e.x = from.x;
  e.z = from.z;
  e.yaw += Math.PI;
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
  state.events.push({ kind: 'blink', playerId: p.id, fromX: from.x, fromZ: from.z, toX: p.x, toZ: p.z, swap: true });
  if (hasCard(p, 'sorceress.binding-swap')) hexOn(state, p, e);
  return true;
}

/**
 * Bloom with self-heals only (Michael, 15 Nov, A): a Druid's bolt that lands on an enemy heals the
 * Druid `heal.bloomSelf` of their health, once a bolt (Rich Bloom twice that), instead of the allies
 * it passes. Projectiles are the server's, so the heal is too.
 */
export function bloomSelfHeal(state: SimState, owner: PlayerState | undefined, pr: ProjectileState): void {
  const h = tuning.heal;
  if (h.bloomSelf <= 0 || !owner || !hasCard(owner, 'sorceress.bloom') || pr.kind !== 'bolt' || pr.style !== 'staff' || pr.hostile) return;
  if (owner.mode === 'down' || owner.hp <= 0 || pr.healedIds?.includes(owner.id)) return;
  (pr.healedIds ??= []).push(owner.id);
  const share = h.bloomSelf;
  const healed = Math.min(owner.maxHp - owner.hp, owner.maxHp * share);
  if (healed <= 0) return;
  owner.hp += healed;
  state.events.push({ kind: 'bloom', playerId: owner.id, healedId: owner.id, x: owner.x, y: owner.y, z: owner.z, healed });
}

/** Whether this hero's frost ring is a Druid's Thorn Ring: it roots, and freezes nothing. */
export function isThornRing(p: PlayerState): boolean {
  return firing(p, 'sorceress.thorn-ring') && tuning.specs.thornRingRootS > 0;
}

/**
 * Thorn Ring (the Druid's frost ring): thorns burst up where the ring reaches, rooting every light
 * enemy there for `specs.thornRingRootS` and slowing a heavier one as long; nothing freezes (so no
 * Shatter is set up). Stepped where the ring fires, both sides.
 */
export function thornRing(state: SimState, p: PlayerState, e: EnemyState): void {
  if (!isThornRing(p) || !isTargetable(e)) return;
  const t = hasCard(p, 'sorceress.strangling-thorns') ? tuning.specs.treeThornRingRootS : tuning.specs.thornRingRootS;
  if (LIGHT_ROLES.has(roleOf(e.kind))) {
    const fresh = !isRooted(state, e);
    e.rootUntil = Math.max(e.rootUntil ?? 0, state.time + t);
    if (fresh) state.events.push({ kind: 'rooted', playerId: p.id, enemyId: e.id, x: e.x, z: e.z });
  } else {
    e.slowTime = Math.max(e.slowTime, t);
  }
}

/**
 * Storm Volley (the Scout's Volley): each Volley arrow a Scout lands arcs lightning on to the nearest
 * other enemy within `specs.stormChainRange` it has not already hit, for `specs.stormChainDamage` of
 * the arrow's damage, at once. Called as the arrow lands, a projectile's hit, so the server's alone.
 */
export function stormChain(state: SimState, owner: PlayerState | undefined, pr: ProjectileState, from: EnemyState): void {
  const s = tuning.specs;
  // A Scout's Volley arrows, or the Storm Volley card's (the cards item, carried on the arrow).
  if (!owner || pr.card !== 'ranger.storm-volley' || !pr.marks || s.stormChainDamage <= 0) return;
  // Forked Lightning hops on from each enemy it reaches; never back to one the arrow or a hop has hit.
  // Forked Lightning the card is the tree's Forked Lightning and Long Arc together.
  const hops = 1 + (hasCard(owner, 'ranger.forked-lightning') ? Math.round(s.treeForkHops) : 0);
  const range = hasCard(owner, 'ranger.forked-lightning') ? s.treeArcRange : s.stormChainRange;
  const struck = [from];
  let at = from;
  for (let h = 0; h < hops; h++) {
    let best: EnemyState | null = null;
    let bestD = range;
    for (const e of state.enemies) {
      if (struck.includes(e) || !isTargetable(e) || pr.hitIds.includes(e.id) || Math.abs(e.y - at.y) > 1.2) continue;
      const d = Math.hypot(e.x - at.x, e.z - at.z);
      if (d <= bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) return;
    const len = bestD || 1;
    const dirX = (best.x - at.x) / len;
    const dirZ = (best.z - at.z) / len;
    state.events.push({ kind: 'stormChain', playerId: owner.id, fromX: at.x, fromZ: at.z, toX: best.x, toZ: best.z, y: at.y + 1.1 });
    damageEnemy(state, best, {
      attackerId: owner.id,
      damage: pr.damage * s.stormChainDamage,
      poise: 0.3,
      knockback: 0,
      heavy: false,
      dirX,
      dirZ,
      x: best.x,
      y: best.y + 1.1,
      z: best.z,
      style: 'bow',
      projectile: true,
    });
    struck.push(best);
    at = best;
  }
}

/**
 * Gale Step (the Scout's Disengage): as a Scout's Disengage fires, a second press is open until the
 * backflip ends and `specs.galeWindowS` after; stepPlayer takes it as a free full roll. Both sides
 * step it, so prediction rolls at once.
 */
export function galeStep(state: SimState, p: PlayerState, activeS: number): void {
  if (!firing(p, 'ranger.gale-step') || tuning.specs.galeWindowS <= 0) return;
  p.galeUntil = state.time + activeS + (hasCard(p, 'ranger.tailwind') ? tuning.specs.treeGaleWindowS : tuning.specs.galeWindowS);
}

/** Whether this hero's second Gale Step press would roll now; a spent window is dropped. */
export function galeReady(state: SimState, p: PlayerState): boolean {
  if (p.galeUntil === undefined) return false;
  if (p.galeUntil > state.time && hasCard(p, 'ranger.gale-step')) return true;
  delete p.galeUntil;
  return false;
}

/**
 * Deadeye (the Assassin's signature): an Assassin's charged shot (which already pierces) that strikes
 * an enemy in the back, flying the way it faces within `specs.deadeyeBackDeg` either side, deals
 * `specs.deadeyeCritMult` and shows as a crit. Returns the multiplier, 1 when it does not apply.
 */
export function deadeye(owner: PlayerState | undefined, pr: ProjectileState, e: EnemyState, dirX: number, dirZ: number): number {
  const s = tuning.specs;
  // An Assassin's charged shot, or any knife a Rogue with the Deadeye card throws (the cards item).
  const card = pr.style === 'bow' && hasCard(owner ?? {}, 'rogue.deadeye');
  if (!owner || !card) return 1;
  const len = Math.hypot(dirX, dirZ) || 1;
  const along = (dirX / len) * Math.sin(e.yaw) + (dirZ / len) * Math.cos(e.yaw);
  const arc = hasCard(owner, 'rogue.cold-eye') ? s.treeDeadeyeBackDeg : s.deadeyeBackDeg;
  const crit = hasCard(owner, 'rogue.killing-blow') ? s.treeDeadeyeCritMult : s.deadeyeCritMult;
  return along >= Math.cos((arc * Math.PI) / 180) ? crit : 1;
}

/**
 * Venom Volley (the Assassin's Volley): each Volley arrow an Assassin lands adds a stack of poison to
 * its enemy, up to `specs.venomMaxStacks`, and keeps it going `specs.venomSeconds` from now. Called as
 * the arrow lands, a projectile's hit, so the server's alone; `stepVenom` ticks it. A poison already
 * running keeps its beat, so a fresh arrow never makes a tick come early.
 */
export function venomVolley(state: SimState, owner: PlayerState | undefined, pr: ProjectileState, e: EnemyState): void {
  if (!owner || pr.card !== 'ranger.venom-volley' || !pr.marks) return;
  addVenom(state, owner, e);
}

/**
 * Venom Blades (the Rogue's card): every blow of a Rogue's daggers and every knife that lands adds a
 * stack of Venom Volley's poison. Called after a hit's damage; a poison's own tick adds nothing.
 */
export function venomBlade(state: SimState, e: EnemyState, hero: PlayerState | undefined, hit: HitSpec): void {
  if (!hero || hit.dot || (hit.style !== 'sword' && hit.style !== 'bow') || e.hp <= 0 || !hasCard(hero, 'rogue.venom-blades')) return;
  addVenom(state, hero, e);
}

/** A stack of poison from this hero on this enemy, up to the cap, kept going `specs.venomSeconds` from now. */
function addVenom(state: SimState, owner: PlayerState, e: EnemyState): void {
  const s = tuning.specs;
  if (s.venomSeconds <= 0 || s.venomDamage <= 0 || !isTargetable(e)) return;
  const v = e.venom && e.venom.until > state.time ? e.venom : undefined;
  // Lingering Venom the card is the tree's Virulence and Lingering Venom together.
  const lingering = hasCard(owner, 'rogue.lingering-venom');
  const cap = hasCard(owner, 'ranger.lingering-venom') || lingering ? s.treeVenomStacks : s.venomMaxStacks;
  const stacks = Math.min(Math.max(1, Math.round(cap)), (v?.stacks ?? 0) + 1);
  const seconds = hasCard(owner, 'ranger.lingering-venom') || lingering ? s.treeVenomSeconds : s.venomSeconds;
  e.venom = { by: owner.id, stacks, until: state.time + seconds, next: v ? v.next : state.time + s.venomTickMs / 1000 };
  state.events.push({ kind: 'venom', playerId: owner.id, enemyId: e.id, stacks, x: e.x, y: e.y, z: e.z });
}

/**
 * A poisoned enemy's tick, from the enemy step: `specs.venomDamage` a stack every `specs.venomTickMs`,
 * as damage over time (no hitstop, flinch or poise, as a bleed's), credited to the Assassin's bow.
 * The poison ends with its time, or with the enemy.
 */
export function stepVenom(state: SimState, e: EnemyState, height: number): void {
  const v = e.venom;
  if (!v) return;
  if (e.ai === 'dead' || v.next > v.until) {
    delete e.venom;
    return;
  }
  if (state.time < v.next) return;
  v.next += Math.max(0.05, tuning.specs.venomTickMs / 1000);
  const owner = state.players.find((o) => o.id === v.by);
  const bite = owner && (hasCard(owner, 'ranger.toxic-bite') || hasCard(owner, 'rogue.toxic-bite')) ? tuning.specs.treeVenomMult : 1;
  damageEnemy(state, e, {
    attackerId: v.by,
    damage: tuning.specs.venomDamage * v.stacks * bite,
    poise: 0,
    knockback: 0,
    heavy: false,
    dirX: 0,
    dirZ: 0,
    x: e.x,
    y: e.y + height * 0.6,
    z: e.z,
    style: 'bow',
    dot: true,
  });
  if ((e.ai as string) === 'dead') delete e.venom;
}

/**
 * Smoke Bomb (the Assassin's Disengage): as it fires, smoke bursts where the Assassin stood and they
 * vanish for `specs.smokeSeconds`: no enemy picks them as a target, so a fight turns to whoever else
 * stands (and stops, if no one does). Their hits and a strike already swinging still land.
 */
export function smokeBomb(state: SimState, p: PlayerState): void {
  if (!firing(p, 'rogue.smoke-bomb') || tuning.specs.smokeSeconds <= 0) return;
  // Smoke Step (the cards item): the smoke readies From the Shadows.
  if (hasCard(p, 'rogue.smoke-step')) primeShadow(state, p);
  p.hiddenUntil = state.time + (hasCard(p, 'rogue.thick-smoke') ? tuning.specs.treeSmokeSeconds : tuning.specs.smokeSeconds);
  state.events.push({ kind: 'smokeBomb', playerId: p.id, x: p.x, y: p.y, z: p.z });
}

/**
 * Vanish (the Rogue's card): as a dodge starts, a puff of smoke hides him `specs.vanishSeconds`, never
 * cutting short a Smoke Bomb's. Stepped in stepPlayer, both sides; only the server's enemies read it.
 */
export function vanishOnDodge(state: SimState, p: PlayerState): void {
  const t = tuning.specs.vanishSeconds;
  if (t <= 0 || !hasCard(p, 'rogue.vanish')) return;
  p.hiddenUntil = Math.max(p.hiddenUntil ?? 0, state.time + t);
  state.events.push({ kind: 'smokeBomb', playerId: p.id, x: p.x, y: p.y, z: p.z });
}

/** Whether enemies have lost this hero in their smoke; a spent smoke is dropped. */
export function isHidden(state: SimState, p: PlayerState): boolean {
  if (p.hiddenUntil === undefined) return false;
  if (p.hiddenUntil > state.time) return true;
  delete p.hiddenUntil;
  return false;
}

/**
 * Blade Storm (the Spellblade's Whirlwind): each tick of the spin, light enemies within
 * `specs.bladeStormRadius` are drawn toward the hero, as a knockback the enemy step slides along
 * walls, and let go `specs.bladeStormHold` from them so the spin's edge still finds them.
 */
export function bladeStorm(state: SimState, p: PlayerState): void {
  // A Spellblade's Whirlwind, or the Blade Storm card's (the cards item).
  if (!firing(p, 'knight.blade-storm')) return;
  const s = tuning.specs;
  const v = s.bladeStormPull;
  for (const e of state.enemies) {
    if (e.ai === 'dead' || e.ai === 'spawn' || !LIGHT_ROLES.has(roleOf(e.kind)) || Math.abs(e.y - p.y) > 1.2) continue;
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const d = Math.hypot(dx, dz);
    if (d > (hasCard(p, 'knight.eye-of-the-storm') ? s.treeStormRadius : s.bladeStormRadius) || d <= s.bladeStormHold) continue;
    // Set, not add: a pull is a steady draw, never a launch that grows tick on tick.
    e.kbx = (dx / d) * v;
    e.kbz = (dz / d) * v;
  }
}

/**
 * Where the first of a Spellblade's spectral blades is, as a yaw about the hero, `u` of the way
 * through the Whirlwind's spin (0 to 1): once round from where the hero faces. The others are evenly
 * spaced behind it. Shared by the sim's hits and the view, so a blade lands where it is drawn.
 */
export function spectralBladeYaw(yaw: number, u: number, blade: number, blades: number): number {
  return yaw + u * Math.PI * 2 + (blade * Math.PI * 2) / Math.max(1, blades);
}

/** The angle from a to b, wrapped to (-π, π]. */
function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  return a - Math.round(a / t) * t;
}

/**
 * Spectral blades (the Spellblade's signature; Michael, 6 Nov, A), each tick of the spin: each of
 * `specs.spectralBlades` swords sweeps from where it was at `u0` to `u1` of the spin, and every
 * standing enemy in the band from the Whirlwind's `reach` to `specs.spectralBladeReach` past it that
 * the sweep crosses takes `specs.spectralBladeDamage` of `whirl`, the Whirlwind's damage, once a
 * blade a spin (kept in `abilityHitIds` as id times eight plus the blade, so it never meets a
 * Charge's). Stepped in stepAbility, so prediction swings the blades as the spin does.
 */
export function spectralBlades(state: SimState, p: PlayerState, u0: number, u1: number, reach: number, whirl: number): void {
  const s = tuning.specs;
  const blades = bladeCount(p);
  const share = bladeDamage(p);
  if (!hasSpectralBlades(p) || blades <= 0 || share <= 0 || u1 <= u0) return;
  for (const e of state.enemies) {
    if (!isTargetable(e) || Math.abs(e.y - p.y) > 1.2) continue;
    const er = enemyStats(e.kind).radius;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < reach || d > reach + s.spectralBladeReach + er) continue;
    const at = Math.atan2(dx, dz);
    // The enemy's body covers this much of the circle, so a blade grazing it still counts.
    const tol = Math.asin(Math.min(1, er / Math.max(d, 1e-3)));
    for (let b = 0; b < blades; b++) {
      const key = e.id * 8 + b;
      if (p.abilityHitIds.includes(key)) continue;
      const from = spectralBladeYaw(p.yaw, u0, b, blades);
      const sweep = (u1 - u0) * Math.PI * 2;
      const off = wrapAngle(at - from);
      const ahead = off < -tol ? off + Math.PI * 2 : off;
      if (ahead > sweep + tol) continue;
      p.abilityHitIds.push(key);
      damageEnemy(state, e, {
        attackerId: p.id,
        damage: whirl * share,
        poise: 0.4,
        knockback: 0,
        heavy: false,
        style: p.style,
        dirX: dx / Math.max(d, 1e-3),
        dirZ: dz / Math.max(d, 1e-3),
        x: e.x - (dx / Math.max(d, 1e-3)) * er,
        y: e.y + 1,
        z: e.z - (dz / Math.max(d, 1e-3)) * er,
      });
    }
  }
}

/**
 * Blazing Charge (the Spellblade's Charge; Michael, 6 Nov, A): each tick of the dash lengthens a
 * strip `specs.blazingTrailWidth` wide from where it began to where the hero is now, lasting
 * `specs.blazingTrailSeconds` from the dash's last tick; one a Spellblade, a new Charge's replacing
 * their last. `charge` is the Charge's damage, of which the trail deals `specs.blazingTrailDamage` a
 * second. Laid in stepAbility, so prediction draws its own at once; only the server's burns.
 */
export function blazingTrail(state: SimState, p: PlayerState, fromX: number, fromZ: number, charge: number): void {
  // A Spellblade's Charge, or the Blazing Charge or Frost Charge card's (the cards item).
  if ((!firing(p, 'knight.blazing-charge') && !firing(p, 'knight.frost-charge')) || tuning.specs.blazingTrailSeconds <= 0) return;
  const mine = state.trails?.find((g) => g.by === p.id && g.seq === p.abilitySeq);
  if (mine) {
    mine.x1 = p.x;
    mine.z1 = p.z;
    mine.until = state.time + trailSeconds(p, 'sword');
    return;
  }
  layTrail(state, p, fromX, fromZ, charge, 'sword');
}

/**
 * Elemental Step (the Sorcerer's Blink; Michael's A on the Spellblade's trail, 6 Nov, which settles
 * this one too): the Blink leaves Blazing Charge's strip, its numbers and all, from where the
 * Sorcerer stood to where they land, in their element. Its damage is the Charge's, so the two trails
 * burn alike. Fired with the Blink in stepAbility; only the server's burns.
 */
export function elementalStep(state: SimState, p: PlayerState, fromX: number, fromZ: number): boolean {
  if (!firing(p, 'sorceress.fire-step') || tuning.specs.blazingTrailSeconds <= 0) return false;
  layTrail(state, p, fromX, fromZ, tuning.abilities.chargeDamage * tuning.combat.baseDamage, 'staff');
  return true;
}

/** How long a trail this hero lays lasts: `specs.blazingTrailSeconds`, or Lingering Flame's for a Spellblade. */
function trailSeconds(p: PlayerState, style: 'sword' | 'staff'): number {
  // Lingering Flame the card is the tree's Wide Wake and Lingering Flame together.
  const longer = style === 'sword' ? hasCard(p, 'knight.lingering-flame') : false;
  return longer ? tuning.specs.treeLingerSeconds : tuning.specs.blazingTrailSeconds;
}

/** A new trail from (fromX, fromZ) to the hero, replacing the hero's last. */
function layTrail(state: SimState, p: PlayerState, fromX: number, fromZ: number, damage: number, style: 'sword' | 'staff'): void {
  const s = tuning.specs;
  const kept = (state.trails ?? []).filter((g) => g.by !== p.id && g.until > state.time);
  const tick = Math.max(0.05, s.blazingTrailTickMs / 1000);
  kept.push({
    by: p.id,
    seq: p.abilitySeq,
    style,
    x0: fromX,
    z0: fromZ,
    x1: p.x,
    z1: p.z,
    y: p.y,
    width: s.blazingTrailWidth * (style === 'sword' && hasCard(p, 'knight.lingering-flame') ? s.treeWakeWidthMult : 1),
    until: state.time + trailSeconds(p, style),
    tickDamage: damage * s.blazingTrailDamage * tick,
    next: state.time + tick,
    // Frost Charge's trail is frost and Blazing Charge's fire, whatever a specialization's element.
    element: firing(p, 'knight.frost-charge') ? 'frost' : firing(p, 'knight.blazing-charge') || firing(p, 'sorceress.fire-step') ? 'fire' : 'fire',
  });
  state.trails = kept;
}

/** Distance in the ground plane from (x, z) to a trail's strip. */
function trailDistance(g: TrailGround, x: number, z: number): number {
  const dx = g.x1 - g.x0;
  const dz = g.z1 - g.z0;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((x - g.x0) * dx + (z - g.z0) * dz) / len2)) : 0;
  return Math.hypot(x - (g.x0 + dx * t), z - (g.z0 + dz * t));
}

/**
 * Each trail's tick, from stepSim: every standing enemy in it takes its `tickDamage` as damage over
 * time (no flinch or poise, as a poison's), credited to the style that laid it. The server's alone;
 * spent trails leave the state.
 */
export function stepTrails(state: SimState): void {
  const live = state.trails!.filter((g) => g.until > state.time);
  if (live.length === 0) {
    delete state.trails;
    return;
  }
  state.trails = live;
  for (const g of live) {
    if (state.time < g.next) continue;
    g.next += Math.max(0.05, tuning.specs.blazingTrailTickMs / 1000);
    if (g.tickDamage <= 0) continue;
    for (const e of state.enemies) {
      if (!isTargetable(e) || Math.abs(e.y - g.y) > 1.2) continue;
      if (trailDistance(g, e.x, e.z) > g.width / 2 + enemyStats(e.kind).radius) continue;
      damageEnemy(state, e, {
        attackerId: g.by,
        damage: g.tickDamage,
        poise: 0,
        knockback: 0,
        heavy: false,
        dirX: 0,
        dirZ: 0,
        x: e.x,
        y: e.y + 1,
        z: e.z,
        style: g.style,
        dot: true,
      });
    }
  }
}

/**
 * Shadowstep (the Rogue's Charge): as the dash starts, a Rogue whose Charge has a target within
 * `abilities.chargeDistance` plus `specs.shadowstepReach` steps to the far side of it, behind where it
 * faces, short of any wall, and turns to it; the Charge then lands on it there, a hit from behind. No
 * target in reach, and it is the plain dash. Returns the enemy stepped behind. Stepped in stepAbility,
 * so prediction steps it at once against the last snapshot's enemies; the server's place corrects it.
 */
export function shadowstep(state: SimState, p: PlayerState, colliders: readonly Collider[], own = false): EnemyState | null {
  // `own`: the Rogue class's Shadowstep (class abilities), whatever the specialization, with its own reach.
  if (!own || p.attackTarget < 0) return null;
  const e = state.enemies.find((o) => o.id === p.attackTarget);
  if (!e || !isTargetable(e) || Math.abs(e.y - p.y) > 1.2) return null;
  const er = enemyStats(e.kind).radius;
  const longer = hasCard(p, 'rogue.long-shadow') ? tuning.specs.treeShadowstepReach - tuning.specs.shadowstepReach : 0;
  const reach = (own ? tuning.abilities.shadowstepReachM : tuning.abilities.chargeDistance + tuning.specs.shadowstepReach) + longer + er;
  if (Math.hypot(e.x - p.x, e.z - p.z) > reach) return null;
  // Behind it is opposite its facing; a wall there leaves the Rogue as far round as it allows.
  const dir = { x: -Math.sin(e.yaw), y: 0, z: -Math.cos(e.yaw) };
  const want = er + tuning.movement.radius + 0.2;
  const free = sphereCast({ x: e.x, y: p.y + 1, z: e.z }, dir, want, tuning.movement.radius, colliders, (c) => c.blocksMovement);
  const d = Math.max(0, Math.min(want, free - 0.05));
  const from = { x: p.x, z: p.z };
  p.x = e.x + dir.x * d;
  p.z = e.z + dir.z * d;
  p.yaw = Math.atan2(e.x - p.x, e.z - p.z);
  state.events.push({ kind: 'shadowstep', playerId: p.id, fromX: from.x, fromZ: from.z, x: p.x, y: p.y, z: p.z });
  if (hasCard(p, 'rogue.vanishing-step')) primeShadow(state, p);
  return e;
}

/**
 * Fan of Knives (the Rogue's Whirlwind): as the spin starts it throws `specs.fanKnives` knives evenly
 * round the Rogue, each `specs.fanKnifeDamage` of a Whirlwind tick's hit, as arrows that pierce
 * nothing; the spin itself is unchanged. Fired with the ability, so prediction throws its own at once,
 * as a Volley's arrows are.
 */
export function fanOfKnives(state: SimState, p: PlayerState, own = false): void {
  // `own`: the Rogue class's Fan of Knives (class abilities), a throw of its own with no spin.
  const s = tuning.specs;
  const a = tuning.abilities;
  const storm = hasCard(p, 'rogue.knife-storm') ? s.treeFanKnives / Math.max(1, s.fanKnives) : 1;
  const n = Math.round((own ? a.fanOfKnivesKnives : s.fanKnives) * storm);
  if (!own || n <= 0) return;
  const honed = hasCard(p, 'rogue.honed-knives') ? s.treeKnifeMult : 1;
  const each = own ? a.fanOfKnivesDamage : a.whirlwindDamage * s.fanKnifeDamage;
  const payload = { damage: each * honed * tuning.combat.baseDamage, poise: 0.5, knockback: 0, heavy: false };
  state.events.push({ kind: 'fire', playerId: p.id, projectile: 'arrow', heavy: true });
  for (let i = 0; i < n; i++) spawnArrow(state, p, payload, (i / n) * Math.PI * 2, tuning.rangedCombo.arrowSpeed, false);
}

/**
 * From the shadows (the Rogue's signature): a Rogue whose roll passes through an enemy's body is
 * primed for `specs.shadowWindowS`; their next hit on anything crits for `specs.shadowCritMult` and
 * counts as from behind, so a shield does not take it. Checked each tick of the roll in stepPlayer, so
 * prediction primes it too, against the last snapshot's enemies.
 */
export function shadowPass(state: SimState, p: PlayerState): void {
  if (!shadowsOf(p) || tuning.specs.shadowWindowS <= 0) return;
  const through = state.enemies.some(
    (e) => isTargetable(e) && Math.abs(e.y - p.y) < 1.2 && Math.hypot(e.x - p.x, e.z - p.z) < tuning.movement.radius + enemyStats(e.kind).radius,
  );
  if (through) primeShadow(state, p);
}

/** Whether a roll through an enemy primes this hero: a Rogue specialization's, or the From the Shadows card's. */
function shadowsOf(p: PlayerState): boolean {
  return hasCard(p, 'rogue.from-the-shadows');
}

/** Prime From the shadows for `specs.shadowWindowS` (Patient Blade's, with it), with its cue when it was not already primed. */
function primeShadow(state: SimState, p: PlayerState): void {
  const fresh = (p.shadowUntil ?? -1) <= state.time;
  p.shadowUntil = state.time + (hasCard(p, 'rogue.patient-blade') ? tuning.specs.treeShadowWindowS : tuning.specs.shadowWindowS);
  if (fresh) state.events.push({ kind: 'shadowPrimed', playerId: p.id, x: p.x, y: p.y, z: p.z });
}

/** The multiplier a primed Rogue's hit takes (and spends the priming on), or 1. A bleed's tick never spends it. */
export function shadowStrike(state: SimState, hero: PlayerState, hit: HitSpec): number {
  if (hero.shadowUntil === undefined || hit.dot) return 1;
  // A priming from Shadowstep or Smoke Step counts for a Rogue without the From the Shadows card too.
  const live = hero.shadowUntil > state.time && (shadowsOf(hero) || hero.heroClass === 'rogue');
  delete hero.shadowUntil;
  return live ? (hasCard(hero, 'rogue.deep-cut') ? tuning.specs.treeShadowCritMult : tuning.specs.shadowCritMult) : 1;
}

/**
 * Wild Growth (the Druid's Blink): where the Druid stood as they blinked, a grove `specs.groveRadius`
 * across grows for `specs.groveSeconds`; one a Druid, a new one replacing their last. Fired with the
 * Blink, so prediction draws its own at once and the server's copy replaces it with the next snapshot.
 * Returns whether it grew, for the Blink's event.
 */
export function wildGrowth(state: SimState, p: PlayerState, x: number, z: number): boolean {
  const s = tuning.specs;
  if (!firing(p, 'sorceress.wild-growth') || s.groveSeconds <= 0) return false;
  const kept = (state.groves ?? []).filter((g) => g.by !== p.id && g.until > state.time);
  const element: Element = 'nature';
  // Lifespring the card is the tree's Wide Grove and Lifespring together.
  const radius = s.groveRadius * (hasCard(p, 'sorceress.lifespring') ? s.treeGroveRadiusMult : 1);
  const seconds = s.groveSeconds;
  kept.push({ by: p.id, x, y: p.y, z, radius, until: state.time + seconds, element });
  state.groves = kept;
  return true;
}

/**
 * Each tick every standing ally inside a live grove (a hero or a henchman, the Druid too) heals
 * `specs.groveHealPerS` of their health a second, never past full; groves overlapping heal once.
 * Health is the server's, so prediction never heals; spent groves leave the state.
 */
export function stepGroves(state: SimState, dt: number): void {
  const live: BrambleGround[] = state.groves!.filter((g) => g.until > state.time);
  if (live.length === 0) {
    delete state.groves;
    return;
  }
  state.groves = live;
  const rate = tuning.specs.groveHealPerS;
  if (rate <= 0) return;
  for (const o of state.players) {
    if (o.mode === 'down' || o.hp <= 0 || o.hp >= o.maxHp) continue;
    // Groves do not add up: the best one a hero stands in heals them, Lifespring's twice as fast.
    let mult = 0;
    for (const g of live) {
      // Self-heals only: a grove heals the Druid who grew it.
      if (g.by !== o.id) continue;
      if (Math.abs(o.y - g.y) >= 1.2 || Math.hypot(o.x - g.x, o.z - g.z) > g.radius) continue;
      const druid = state.players.find((d) => d.id === g.by);
      mult = Math.max(mult, druid && (hasCard(druid, 'sorceress.lifespring')) ? tuning.specs.treeGroveHealMult : 1);
    }
    if (mult <= 0) continue;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * rate * mult * dt);
  }
}

/** Each attunement card's element: Storm Bolts are Air's knock and arc, Stone Bolts Earth's stagger. */
export const ATTUNEMENT_ELEMENT: Readonly<Record<string, Element>> = {
  'sorceress.fire-bolts': 'fire',
  'sorceress.frost-bolts': 'frost',
  'sorceress.storm-bolts': 'air',
  'sorceress.stone-bolts': 'earth',
};

/** The element a Sorcerer's staff bolt carries (Attunement), or undefined for anyone else's. */
export function attunedElement(owner: PlayerState | undefined, pr: ProjectileState): Element | undefined {
  if (!owner || pr.kind !== 'bolt' || pr.style !== 'staff' || pr.hostile) return undefined;
  // The attunement worn (the cards item) before a Sorcerer's element: the worn one is the hero's choice.
  const worn = owner.heroClass && owner.attunement ? ATTUNEMENT_ELEMENT[owner.attunement] : undefined;
  return worn;
}

/**
 * Attunement (the Sorcerer's signature), before a Sorcerer's bolt lands: the element reshapes the
 * hit. Frost slows for `specs.attuneChillS` and counts; the `specs.attuneFreezeHits`th bolt on a
 * still-Chilled enemy freezes it `specs.attuneFreezeS` instead (a Shatter setup either way, as the
 * staff's slows are). Earth multiplies the bolt's poise by `specs.attuneEarthPoise`, so a few bolts
 * stagger; Air pushes at least `specs.attuneAirKnockback`. Fire's burst comes after (`attuneAfter`).
 */
export function attuneHit(state: SimState, owner: PlayerState | undefined, pr: ProjectileState, e: EnemyState, hit: HitSpec): void {
  const el = attunedElement(owner, pr);
  const s = tuning.specs;
  if (el === 'frost' && s.attuneChillS > 0) {
    const hits = (e.attuneChill && e.attuneChill.until >= state.time ? e.attuneChill.hits : 0) + 1;
    const need = s.attuneFreezeHits;
    if (need > 0 && hits >= need) {
      hit.freezeTime = Math.max(hit.freezeTime ?? 0, s.attuneFreezeS);
      delete e.attuneChill;
    } else {
      hit.slowTime = Math.max(hit.slowTime ?? 0, s.attuneChillS);
      e.attuneChill = { hits, until: state.time + s.attuneChillS };
    }
  } else if (el === 'earth') {
    hit.poise *= s.attuneEarthPoise;
  } else if (el === 'air') {
    hit.knockback = Math.max(hit.knockback, s.attuneAirKnockback);
  }
}

/**
 * Attunement, after a Sorcerer's bolt lands: Fire bursts, every other standing enemy within
 * `specs.attuneFireRadius` taking `specs.attuneFireDamage` of the bolt; Air arcs on to the nearest
 * other enemy within `specs.attuneAirRange` for `specs.attuneAirDamage`, pushing it on. Each element
 * says so in an `attune` event for the views. The server's alone, as every projectile hit is.
 */
export function attuneAfter(state: SimState, owner: PlayerState | undefined, pr: ProjectileState, from: EnemyState): void {
  const el = attunedElement(owner, pr);
  if (!owner || !el) return;
  const s = tuning.specs;
  const y = from.y + 1.1;
  const fireRadius = s.attuneFireRadius;
  if (el === 'fire' && s.attuneFireDamage > 0) {
    state.events.push({ kind: 'attune', playerId: owner.id, element: el, x: from.x, y, z: from.z, radius: fireRadius });
    for (const e of state.enemies) {
      if (e === from || !isTargetable(e) || Math.abs(e.y - from.y) > 1.2) continue;
      const dx = e.x - from.x;
      const dz = e.z - from.z;
      const d = Math.hypot(dx, dz);
      if (d > fireRadius + enemyStats(e.kind).radius) continue;
      damageEnemy(state, e, {
        attackerId: owner.id, damage: pr.damage * s.attuneFireDamage, poise: 0.3, knockback: 0.3, heavy: false,
        dirX: d > 0 ? dx / d : 0, dirZ: d > 0 ? dz / d : 1, x: e.x, y: e.y + 1, z: e.z, style: 'staff', projectile: true, area: true,
      });
    }
    return;
  }
  if (el === 'air' && s.attuneAirDamage > 0) {
    let best: EnemyState | null = null;
    let bestD = s.attuneAirRange;
    for (const e of state.enemies) {
      if (e === from || !isTargetable(e) || pr.hitIds.includes(e.id) || Math.abs(e.y - from.y) > 1.2) continue;
      const d = Math.hypot(e.x - from.x, e.z - from.z);
      if (d <= bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) {
      state.events.push({ kind: 'attune', playerId: owner.id, element: el, x: from.x, y, z: from.z, radius: 0 });
      return;
    }
    const len = bestD || 1;
    state.events.push({ kind: 'attune', playerId: owner.id, element: el, x: from.x, y, z: from.z, radius: 0, toX: best.x, toZ: best.z });
    damageEnemy(state, best, {
      attackerId: owner.id, damage: pr.damage * s.attuneAirDamage, poise: 0.3, knockback: s.attuneAirKnockback, heavy: false,
      dirX: (best.x - from.x) / len, dirZ: (best.z - from.z) / len, x: best.x, y: best.y + 1.1, z: best.z, style: 'staff', projectile: true,
    });
    return;
  }
  state.events.push({ kind: 'attune', playerId: owner.id, element: el, x: from.x, y, z: from.z, radius: 0 });
}

/**
 * The element of a Sorcerer's Elemental Nova (their frost ring), or undefined where the ring is the
 * frost ring: anyone else's, or a Frost Sorcerer's, which freezes as it always did.
 */
export function novaElement(p: PlayerState): Element | undefined {
  // A Necromancer's Grave Call is the ring in shadow (and freezes nothing, as a Nova does).
  return isGraveCall(p) ? 'shadow' : undefined;
}

/**
 * Elemental Nova (the Sorcerer's frost ring): a ring of their element, doing to everything it
 * reaches what Attunement's bolt does, and freezing nothing. Fire hits `specs.novaFireDamage` times as
 * hard; Earth's poise is multiplied by `specs.attuneEarthPoise`, a stagger the sooner; Air throws
 * them `specs.attuneAirKnockback` outward. Stepped where the ring fires, both sides.
 */
export function elementalNova(p: PlayerState, hit: HitSpec): void {
  const el = novaElement(p);
  if (!el) return;
  const s = tuning.specs;
  hit.freezeTime = undefined;
  if (el === 'fire') hit.damage *= s.novaFireDamage;
  else if (el === 'earth') hit.poise *= s.attuneEarthPoise;
  else if (el === 'air') hit.knockback = Math.max(hit.knockback, s.attuneAirKnockback);
}

/** Whether this hero's frost ring is Grave Call (the Necromancer's): it raises a skeleton. */
export function isGraveCall(p: PlayerState): boolean {
  // Or the Grave Call or Bone Step card on its slot (the cards item): the ring in shadow, or the Blink, raising one.
  return firing(p, 'sorceress.grave-call') || firing(p, 'sorceress.bone-step') || firing(p, 'sorceress.army-of-the-dead');
}

/**
 * A Necromancer's Q and E (Grave Call, Bone Step) ask for a skeleton here. Asked in stepAbility, so
 * the prediction's hero asks too, but only `stepSummons` (stepSim, the server's alone) raises one:
 * a summon is a new party member, which prediction never makes. The ask is gone within the tick.
 */
export function askSkeleton(p: PlayerState, x: number, z: number): void {
  if (!isGraveCall(p)) return;
  (p.raise ??= []).push({ x, z });
}

/** Grave Call: a skeleton a step ahead, or two either side of it with Grasping Dead. */
export function graveCall(p: PlayerState): void {
  // Army of the Dead's ring raises the whole legion itself (cardCrescendo).
  if (firing(p, 'sorceress.army-of-the-dead')) return;
  const fx = Math.sin(p.yaw);
  const fz = Math.cos(p.yaw);
  askSkeleton(p, p.x + fx * 1.5, p.z + fz * 1.5);
}

/** Army of the Dead (the Necromancer's Crescendo): a full legion, as many as may stand, in a ring around them. */
function armyOfTheDead(p: PlayerState): void {
  const n = skeletonCap(levelFor(p.xp.staff), p);
  for (let i = 0; i < n; i++) {
    const a = p.yaw + (i * Math.PI * 2) / n;
    askSkeleton(p, p.x + Math.sin(a) * 1.6, p.z + Math.cos(a) * 1.6);
  }
}
