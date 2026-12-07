import { FAMILY_STYLE, OFFHAND_ABILITY, STYLES, tuning, type EnemyKind, type OffhandKind, type Style, type WeaponFamily } from '../config/tuning';
import type { Loadout } from '../sim/coop';
import { emptyMods, heroLevel, type Perk, type StatKind } from '../sim/gear';
import { BAG_SIZE, BODY_SLOTS, CATALOGUE, entryOf, socketsOf, wearableBy, type BodySlot, type GearItem, type Worn } from '../sim/catalogue';
import { TALENT_IDS, boardProblem, type TalentRanks } from '../sim/talents';
import { attunementProblem, cardsProblem, slotsProblem } from '../sim/cards';
import { readMastery } from '../sim/mastery';
import { CHAMPION_IDS, SLOTTED_IDS, championProblem, type ChampionRanks, type ChampionState, type SlottedId } from '../sim/champion';
import { DAMAGE_TYPES, type DamageType, type PlayerCommand } from '../sim/types';
import { KIND_ROLE } from '../sim/roles';
import { ELEMENT_IDS, SPEC_IDS, elementProblem, specProblem, treeProblem, type Element, type SpecElements, type SpecId, type Specs, type SpecTree } from '../sim/specs';
import { checkHandDungeon, readDungeon } from '../level/handmade';
import { BUILDINGS, readVillageSave, type BuildingId } from '../game/villageSave';
import { readPortalChoice } from '../game/portalChoice';
import { CHEATS, type Cheat, type SeqCommand, type ToHost } from './protocol';
import { MAX_SOCKETS, RUNES, isRuneKind } from '../sim/runes';
import { HERO_CLASSES, canWear, type HeroClass } from '../sim/classes';

/**
 * The server's checks on what a player sends. In the slice the host trusted its friends' browsers;
 * on a server anything can arrive, and one malformed number in the shared state breaks the fight
 * for everyone in the room. A message that fails is dropped whole. Values are clamped where the
 * slice's own client could not have sent more (a stick pushed past 1), never otherwise changed.
 */

const PERKS: readonly Perk[] = ['bleed', 'chainBolt', 'dodgeRefund', 'hunter'];
/** More ticks than this in one message is not a browser frame; at 60 Hz it is half a second. */
export const MAX_CMDS_PER_MESSAGE = 30;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';

/** A command as the slice's Game builds it, or null. The move stick is clamped to length 1. */
export function readCommand(v: unknown): PlayerCommand | null {
  if (!isObj(v)) return null;
  const { moveX, moveZ, aimX, aimZ, lockTarget, swapTo } = v;
  if (!isNum(moveX) || !isNum(moveZ) || !isNum(aimX) || !isNum(aimZ) || !isNum(lockTarget)) return null;
  for (const k of ['sprint', 'dodge', 'attack', 'ability1', 'ability2', 'jump', 'block', 'interact'] as const) if (!isBool(v[k])) return null;
  if (swapTo !== null && !STYLES.includes(swapTo as Style)) return null;
  if (v.attackHeld !== undefined && !isBool(v.attackHeld)) return null;
  if (v.ability3 !== undefined && !isBool(v.ability3)) return null;
  if (v.drink !== undefined && !isBool(v.drink)) return null;
  if (v.drinkBlue !== undefined && !isBool(v.drinkBlue)) return null;
  if (v.aimPitch !== undefined && !isNum(v.aimPitch)) return null;
  const len = Math.hypot(moveX, moveZ);
  const s = len > 1 ? 1 / len : 1;
  return {
    moveX: moveX * s,
    moveZ: moveZ * s,
    sprint: v.sprint as boolean,
    dodge: v.dodge as boolean,
    attack: v.attack as boolean,
    aimX,
    aimZ,
    swapTo: swapTo as Style | null,
    ability1: v.ability1 as boolean,
    ability2: v.ability2 as boolean,
    lockTarget: Math.trunc(lockTarget),
    jump: v.jump as boolean,
    block: v.block as boolean,
    interact: v.interact as boolean,
    ...(v.attackHeld === true ? { attackHeld: true } : {}),
    ...(v.ability3 === true ? { ability3: true } : {}),
    ...(v.drink === true ? { drink: true } : {}),
    ...(v.drinkBlue === true ? { drinkBlue: true } : {}),
    // Straight up or down is as far as a shot can point.
    ...(v.aimPitch !== undefined ? { aimPitch: Math.max(-Math.PI / 2, Math.min(Math.PI / 2, v.aimPitch as number)) } : {}),
  };
}

function readStyleNumbers(v: unknown, min: number, max: number): Record<Style, number> | null {
  if (!isObj(v)) return null;
  const out = {} as Record<Style, number>;
  for (const s of STYLES) {
    const n = v[s];
    if (!isNum(n) || n < min || n > max) return null;
    out[s] = n;
  }
  return out;
}

/** A saved loadout (the slice's Profile), or null. Its numbers are the player's own to edit (plan T1: accepted until Phase 3). */
export function readLoadout(v: unknown): Loadout | null {
  if (!isObj(v)) return null;
  if (typeof v.name !== 'string' || !isNum(v.maxHp) || v.maxHp < 1 || v.maxHp > 100000) return null;
  const xp = readStyleNumbers(v.xp, 0, 1e9);
  if (!xp) return null;
  if (!isObj(v.talents)) return null;
  const talents = {} as Record<Style, TalentRanks>;
  for (const s of STYLES) {
    const t = v.talents[s];
    if (!isObj(t)) return null;
    const ranks: TalentRanks = {};
    for (const [id, n] of Object.entries(t)) {
      if (!TALENT_IDS.includes(id as never) || !isNum(n) || n < 0 || n > 100) return null;
      ranks[id as keyof TalentRanks] = Math.trunc(n);
    }
    // The board must be one the XP could have bought (plan 3a: the browser keeps it until Phase 2's saves).
    if (boardProblem(xp[s], ranks)) return null;
    talents[s] = ranks;
  }
  const m = v.mods;
  if (!isObj(m)) return null;
  const mods = emptyMods();
  const damage = readStyleNumbers(m.damage, -1, 100);
  const poise = readStyleNumbers(m.poise, -1, 100);
  if (!damage || !poise || !isNum(m.maxHp) || !isNum(m.cooldowns) || !isNum(m.dodgeRecharge) || !Array.isArray(m.perks)) return null;
  if (!m.perks.every((p) => PERKS.includes(p as Perk))) return null;
  mods.damage = damage;
  mods.poise = poise;
  mods.maxHp = m.maxHp;
  mods.cooldowns = m.cooldowns;
  mods.dodgeRecharge = m.dodgeRecharge;
  mods.perks = [...(m.perks as Perk[])];
  // The off-hand and the ammo in use (C4): only kinds there are.
  if (m.offhand !== undefined) {
    if (!Object.keys(OFFHAND_ABILITY).includes(m.offhand as string)) return null;
    mods.offhand = m.offhand as OffhandKind;
  }
  if (m.family !== undefined) {
    if (!Object.keys(FAMILY_STYLE).includes(m.family as string)) return null;
    mods.family = m.family as WeaponFamily;
  }
  if (m.ammo !== undefined) {
    if (m.ammo !== 'frost' && m.ammo !== 'barbed') return null;
    mods.ammo = m.ammo;
  }
  // Runes (the builds pass): known kinds, each once, no more than a weapon's sockets, of the
  // style the weapon in hand fights with (its family's, or the sword with none).
  if (m.runes !== undefined) {
    if (!Array.isArray(m.runes) || m.runes.length === 0 || m.runes.length > MAX_SOCKETS) return null;
    if (!m.runes.every(isRuneKind) || new Set(m.runes).size !== m.runes.length) return null;
    const style = mods.family ? FAMILY_STYLE[mods.family] : null;
    if (style && !m.runes.every((r) => RUNES[r].style === style)) return null;
    mods.runes = [...m.runes];
  }
  // Worn armour (T5b): a share of damage taken, never more than the most the catalogue allows.
  if (m.armour !== undefined) {
    if (!isNum(m.armour) || m.armour < 0 || m.armour > 0.9) return null;
    mods.armour = m.armour;
  }
  // A boss's signature drops (B6): known damage types each once, a flag, a boss's kind.
  if (m.resist !== undefined) {
    if (!Array.isArray(m.resist) || m.resist.length === 0 || m.resist.length > DAMAGE_TYPES.length) return null;
    if (!m.resist.every((t) => DAMAGE_TYPES.includes(t as DamageType)) || new Set(m.resist).size !== m.resist.length) return null;
    mods.resist = [...(m.resist as DamageType[])];
  }
  if (m.castSpeed !== undefined) {
    if (m.castSpeed !== true) return null;
    mods.castSpeed = true;
  }
  if (m.bane !== undefined) {
    if (typeof m.bane !== 'string' || !(m.bane in KIND_ROLE) || KIND_ROLE[m.bane as EnemyKind] !== 'boss') return null;
    mods.bane = m.bane as EnemyKind;
  }
  if (m.looseGrip !== undefined) {
    if (m.looseGrip !== true) return null;
    mods.looseGrip = true;
  }
  if (m.lowClear !== undefined) {
    if (m.lowClear !== true) return null;
    mods.lowClear = true;
  }
  if (m.crownCatch !== undefined) {
    if (m.crownCatch !== true) return null;
    mods.crownCatch = true;
  }
  if (m.channelStun !== undefined) {
    if (m.channelStun !== true) return null;
    mods.channelStun = true;
  }
  if (m.goblinArrows !== undefined) {
    if (m.goblinArrows !== true) return null;
    mods.goblinArrows = true;
  }
  if (m.hornCharges !== undefined) {
    if (m.hornCharges !== true) return null;
    mods.hornCharges = true;
  }
  const loadout: Loadout = { name: v.name.replace(/[^\w \-']/g, '').trim().slice(0, 16), xp, talents, mods, maxHp: v.maxHp };
  // Champion points (T6b): the banked XP must have bought every rank.
  if (v.champion !== undefined) {
    const c = v.champion;
    if (!isObj(c) || !isNum(c.xp) || c.xp < 0 || c.xp > 1e12 || !isObj(c.ranks)) return null;
    const ranks: ChampionRanks = {};
    for (const [id, n] of Object.entries(c.ranks)) {
      if (!CHAMPION_IDS.includes(id as never) || !isNum(n) || n < 0) return null;
      ranks[id as keyof ChampionRanks] = Math.trunc(n);
    }
    const champion: ChampionState = { xp: c.xp, ranks };
    // Slotted perks (T6c): known ids; championProblem counts them.
    if (c.slots !== undefined) {
      if (!Array.isArray(c.slots) || c.slots.length > SLOTTED_IDS.length || !c.slots.every((id) => SLOTTED_IDS.includes(id as never))) return null;
      champion.slots = [...(c.slots as SlottedId[])];
    }
    if (championProblem(champion)) return null;
    loadout.champion = champion;
  }
  // Combo mastery: counts the player's own save holds (accepted until Phase 3, as XP is).
  if (v.mastery !== undefined) {
    const mastery = readMastery(v.mastery);
    if (!mastery) return null;
    if (Object.keys(mastery).length > 0) loadout.mastery = mastery;
  }
  // What the hero wears (T5c): catalogue ids, at most one a slot. Only drawn, never fought with.
  if (v.look !== undefined) {
    if (!Array.isArray(v.look) || v.look.length > BODY_SLOTS.length) return null;
    const slots = new Set<string>();
    for (const id of v.look) {
      const entry = typeof id === 'string' ? CATALOGUE.get(id) : undefined;
      if (!entry || slots.has(entry.slot)) return null;
      slots.add(entry.slot);
    }
    loadout.look = [...(v.look as string[])];
  }
  // The class (the classes item): one of the four, and nothing worn that it cannot wear, so the rule
  // is the server's and never the browser's alone. A loadout with no class is a save from before it.
  if (v.heroClass !== undefined) {
    if (!HERO_CLASSES.includes(v.heroClass as HeroClass)) return null;
    const cls = v.heroClass as HeroClass;
    if (loadout.look && !loadout.look.every((id) => canWear(cls, id))) return null;
    loadout.heroClass = cls;
  }
  // The cards learned (the cards item): only with a class, each one it could have learned by its level.
  if (v.cards !== undefined) {
    if (!loadout.heroClass || !Array.isArray(v.cards) || !v.cards.every((id) => typeof id === 'string')) return null;
    if (cardsProblem(loadout.heroClass, heroLevel(loadout), v.cards as string[])) return null;
    if (v.cards.length > 0) loadout.cards = [...(v.cards as string[])];
  }
  // Slots 1 and 2 and the attunement (the cards item): only with a class, each one the hero knows.
  if (v.slotted !== undefined) {
    if (!loadout.heroClass || !Array.isArray(v.slotted) || !v.slotted.every((id) => typeof id === 'string')) return null;
    if (slotsProblem(loadout.heroClass, loadout.cards ?? [], v.slotted as string[])) return null;
    loadout.slotted = [v.slotted[0] as string, v.slotted[1] as string];
  }
  if (v.attunement !== undefined) {
    if (!loadout.heroClass || typeof v.attunement !== 'string') return null;
    if (attunementProblem(loadout.cards ?? [], v.attunement)) return null;
    loadout.attunement = v.attunement;
  }
  // The potion belt (D4): a count, never past what a belt holds.
  if (v.potions !== undefined) {
    if (!isNum(v.potions) || v.potions < 0) return null;
    const n = Math.min(tuning.loop.potionMax, Math.trunc(v.potions));
    if (n > 0) loadout.potions = n;
  }
  if (v.bluePotions !== undefined) {
    if (!isNum(v.bluePotions) || v.bluePotions < 0) return null;
    const n = Math.min(tuning.loop.potionMax, Math.trunc(v.bluePotions));
    if (n > 0) loadout.bluePotions = n;
  }
  // The bag's room (Michael, 31 Oct, A): whole counts, never past what a bag of BAG_SIZE spaces holds.
  if (v.bagRoom !== undefined) {
    const r = v.bagRoom as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') return null;
    const stack = tuning.loop.bagStack;
    const whole = (x: unknown, max: number) => (isNum(x) && x >= 0 && x <= max ? Math.trunc(x) : null);
    const spaces = whole(r.spaces, BAG_SIZE);
    const lumber = whole(r.lumber, stack);
    const stone = whole(r.stone, stack);
    if (spaces === null || lumber === null || stone === null) return null;
    loadout.bagRoom = { spaces, lumber, stone };
  }
  // Specializations (the builds pass): a style's own, built, and earned by that style's level.
  if (v.spec !== undefined) {
    if (!isObj(v.spec)) return null;
    const spec: Specs = {};
    for (const [style, id] of Object.entries(v.spec)) {
      if (!STYLES.includes(style as Style) || !SPEC_IDS.includes(id as SpecId)) return null;
      spec[style as Style] = id as SpecId;
    }
    if (specProblem(xp, spec)) return null;
    if (Object.keys(spec).length > 0) loadout.spec = spec;
  }
  // A specialization's element (the Spellblade's four): a chosen specialization's, and one it offers.
  if (v.elements !== undefined) {
    if (!isObj(v.elements)) return null;
    const elements: SpecElements = {};
    for (const [style, el] of Object.entries(v.elements)) {
      if (!STYLES.includes(style as Style) || !ELEMENT_IDS.includes(el as Element)) return null;
      elements[style as Style] = el as Element;
    }
    if (elementProblem(loadout.spec ?? {}, elements)) return null;
    if (Object.keys(elements).length > 0) loadout.elements = elements;
  }
  // A specialization's tree (Michael's A, 8 Nov): node ids of a chosen specialization's tree, one a row, opened by level.
  if (v.tree !== undefined) {
    if (!isObj(v.tree)) return null;
    const tree: SpecTree = {};
    for (const [style, ids] of Object.entries(v.tree)) {
      if (!STYLES.includes(style as Style) || !Array.isArray(ids) || ids.length > 3 || !ids.every((x) => typeof x === 'string')) return null;
      if (ids.length > 0) tree[style as Style] = [...(ids as string[])];
    }
    if (treeProblem(xp, loadout.spec ?? {}, tree)) return null;
    if (Object.keys(tree).length > 0) loadout.tree = tree;
  }
  return loadout;
}

const STAT_KINDS: readonly StatKind[] = ['damage', 'poise', 'maxHp', 'cooldowns', 'dodgeRecharge'];

/**
 * An item from a player's bag (D13), or null: a catalogue id, a rarity, a known perk, and a bonus no
 * bigger than a roll could give (catalogue.ts: up to 20 health, or 11%; the slice's rares up to 25%).
 */
export function readGearItem(v: unknown): GearItem | null {
  if (!isObj(v)) return null;
  if (typeof v.uid !== 'string' || v.uid.length > 40 || typeof v.id !== 'string' || !CATALOGUE.has(v.id)) return null;
  if (v.rarity !== 'common' && v.rarity !== 'rare') return null;
  if (v.perk !== null && !PERKS.includes(v.perk as Perk)) return null;
  let bonus: GearItem['bonus'] = null;
  if (v.bonus !== null) {
    const b = v.bonus;
    if (!isObj(b) || !STAT_KINDS.includes(b.kind as StatKind) || !isNum(b.value)) return null;
    if (b.value < 0 || b.value > (b.kind === 'maxHp' ? 40 : 0.5)) return null;
    bonus = { kind: b.kind as StatKind, value: b.value };
  }
  const item: GearItem = { uid: v.uid, id: v.id, rarity: v.rarity, perk: v.perk as Perk | null, bonus };
  if (v.name !== undefined) {
    if (typeof v.name !== 'string' || v.name.length > 40) return null;
    item.name = v.name;
  }
  if (v.runes !== undefined) {
    const r = v.runes;
    if (!Array.isArray(r) || r.length === 0 || r.length > socketsOf(item) || !r.every(isRuneKind) || new Set(r).size !== r.length) return null;
    item.runes = [...r];
  }
  // A boss's signature piece (B6): one property, a cast or a bane only on a weapon.
  if (v.signature !== undefined) {
    const s = v.signature;
    if (!isObj(s) || Object.keys(s).length !== 1) return null;
    const weapon = CATALOGUE.get(item.id)!.slot === 'weapon';
    if (s.resist !== undefined && DAMAGE_TYPES.includes(s.resist as DamageType)) item.signature = { resist: s.resist as DamageType };
    else if (s.castSpeed === true && weapon) item.signature = { castSpeed: true };
    else if (typeof s.bane === 'string' && s.bane in KIND_ROLE && KIND_ROLE[s.bane as EnemyKind] === 'boss' && weapon) item.signature = { bane: s.bane as EnemyKind };
    else if (s.looseGrip === true && CATALOGUE.get(item.id)!.slot === 'hands') item.signature = { looseGrip: true };
    else if (s.lowClear === true && CATALOGUE.get(item.id)!.slot === 'feet') item.signature = { lowClear: true };
    else if (s.crownCatch === true && CATALOGUE.get(item.id)!.slot === 'shield') item.signature = { crownCatch: true };
    else if (s.channelStun === true && weapon && CATALOGUE.get(item.id)!.shape.style === 'bow') item.signature = { channelStun: true };
    else if (s.goblinArrows === true && CATALOGUE.get(item.id)!.slot === 'hands') item.signature = { goblinArrows: true };
    else if (s.hornCharges === true && CATALOGUE.get(item.id)!.slot === 'neck') item.signature = { hornCharges: true };
    else return null;
  }
  return item;
}

/**
 * What a henchman of this kit wears (Michael, 4 Dec), or null: each piece an item readGearItem takes,
 * in the slot its catalogue entry names, and a weapon only of the kit's style (strict classes,
 * `wearableBy`). The server makes the mods and the look from it itself (henchmanLoadout), so nothing
 * the browser says about what gear adds up to is taken on trust.
 */
export function readHenchWorn(v: unknown, kit: Style): Worn | null {
  if (!isObj(v)) return null;
  const worn: Worn = {};
  for (const [slot, raw] of Object.entries(v)) {
    if (!BODY_SLOTS.includes(slot as BodySlot)) return null;
    const item = readGearItem(raw);
    if (!item || entryOf(item).slot !== slot || !wearableBy(kit, item)) return null;
    worn[slot as BodySlot] = item;
  }
  return worn;
}

/** Every kit's worn gear from a village save; a kit whose gear fails the check is left out, the rest kept. */
export function readHenchGear(v: unknown): Partial<Record<Style, Worn>> | undefined {
  if (!isObj(v)) return undefined;
  const out: Partial<Record<Style, Worn>> = {};
  for (const kit of STYLES) {
    const worn = v[kit] === undefined ? null : readHenchWorn(v[kit], kit);
    if (worn && Object.keys(worn).length > 0) out[kit] = worn;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** One message from a player, checked, or null. */
export function readToHost(v: unknown): ToHost | null {
  if (!isObj(v)) return null;
  switch (v.k) {
    case 'hello': {
      const loadout = readLoadout(v.loadout);
      if (!isNum(v.version) || !loadout) return null;
      if (v.village === undefined) return { k: 'hello', version: v.version, loadout };
      const village = readVillageSave(v.village);
      if (!village) return null;
      // The henchmen's gear (Michael, 4 Dec) is checked apart: a bad piece costs that kit its gear, never the join.
      const gear = readHenchGear((v.village as Record<string, unknown>).gear);
      if (gear) village.gear = gear;
      return { k: 'hello', version: v.version, loadout, village };
    }
    case 'input': {
      if (!Array.isArray(v.cmds) || v.cmds.length > MAX_CMDS_PER_MESSAGE) return null;
      const cmds: SeqCommand[] = [];
      for (const c of v.cmds) {
        if (!isObj(c) || !isNum(c.seq) || !Number.isInteger(c.seq) || c.seq < 1) return null;
        const cmd = readCommand(c.cmd);
        if (!cmd) return null;
        cmds.push({ seq: c.seq, cmd });
      }
      return { k: 'input', cmds };
    }
    case 'loadout': {
      const loadout = readLoadout(v.loadout);
      return loadout ? { k: 'loadout', loadout } : null;
    }
    case 'restart':
      return { k: 'restart' };
    case 'home':
      return { k: 'home' };
    case 'solo':
      return typeof v.on === 'boolean' ? { k: 'solo', on: v.on } : null;
    case 'drop': {
      const item = readGearItem(v.item);
      return item ? { k: 'drop', item } : null;
    }
    case 'dropMats':
      if ((v.kind !== 'lumber' && v.kind !== 'stone') || !Number.isInteger(v.n) || (v.n as number) < 1 || (v.n as number) > 99) return null;
      return { k: 'dropMats', kind: v.kind, n: v.n as number };
    case 'tune': {
      const e = v.edit;
      if (!isObj(e) || typeof e.path !== 'string' || !(isNum(e.value) || isBool(e.value))) return null;
      return { k: 'tune', edit: { path: e.path, value: e.value } };
    }
    case 'cheat':
      return CHEATS.includes(v.cheat as Cheat) ? { k: 'cheat', cheat: v.cheat as Cheat } : null;
    case 'destination': {
      if (v.dungeon === null) return { k: 'destination', dungeon: null };
      // A layout from a browser is checked whole: one that is not a playable floor is dropped.
      const dungeon = readDungeon(v.dungeon);
      return dungeon && checkHandDungeon(dungeon).playable ? { k: 'destination', dungeon } : null;
    }
    case 'hire': {
      if (!STYLES.includes(v.kit as Style) || !isNum(v.coin) || v.coin < 0) return null;
      const kit = v.kit as Style;
      if (v.worn === undefined) return { k: 'hire', kit, coin: Math.floor(v.coin) };
      const worn = readHenchWorn(v.worn, kit);
      return worn ? { k: 'hire', kit, coin: Math.floor(v.coin), worn } : null;
    }
    case 'henchGear': {
      if (!STYLES.includes(v.kit as Style)) return null;
      const worn = readHenchWorn(v.worn, v.kit as Style);
      return worn ? { k: 'henchGear', kit: v.kit as Style, worn } : null;
    }
    case 'dismiss':
      return STYLES.includes(v.kit as Style) ? { k: 'dismiss', kit: v.kit as Style } : null;
    case 'buy':
      return typeof v.uid === 'string' && v.uid.length <= 40 && isNum(v.coin) && v.coin >= 0 ? { k: 'buy', uid: v.uid, coin: Math.floor(v.coin) } : null;
    case 'sell': {
      const item = readGearItem(v.item);
      return item ? { k: 'sell', item } : null;
    }
    case 'portal': {
      const choice = readPortalChoice(v.choice);
      return choice ? { k: 'portal', choice } : null;
    }
    case 'upgrade':
      return BUILDINGS.includes(v.building as BuildingId) && isNum(v.coin) && v.coin >= 0 ? { k: 'upgrade', building: v.building as BuildingId, coin: Math.floor(v.coin) } : null;
    default:
      return null;
  }
}
