import { tuning, type EnemyKind } from '../config/tuning';
import { groundHeight, type World } from '../level/arena';
import type { Collider } from '../level/geometry';
import { insidePiece, type PieceInfo } from '../level/floor';
import { SIDE_DIR } from '../level/kit';
import { nextRandom } from './combat';
import { enemyDrops, spawnDrop, unbanked } from './drops';
import { createEnemy, willRise } from './enemies';
import { stepLoot, stepPotions } from './smash';
import { composeRoom, roomTier, type Place } from './roomMix';
import { minibossNames, roleOf, roomKindAt, roomKindIn } from './roles';
import { SIGNATURES, offerFor, signatureItem, type JobScores } from './signatures';
import { dungeonTypeOf, type DungeonType } from '../level/dungeonTypes';
import type { EnemyState } from './types';
import { difficultyMult } from '../game/portalChoice';
import type { GearItem } from './catalogue';
import { kitOf } from './classes';
import type { Item } from './gear';
import type { SimState } from './types';

/**
 * A generated floor's run (T4): the slice's arena run, room by room. The party explores freely;
 * when a standing hero steps into a fight room not yet cleared, its fight starts and the rest of the
 * party walk in when they like (D8). With dungeon.shutDoors (T4's way) its doors wait for the rest
 * of the party (the slice's gate wait), then close behind them, bringing in anyone outside. The
 * room's group comes from a budget (its size, the floor, the party), with the slice's
 * reinforcements once it is mostly down; clearing it opens the doors. Health comes back only in
 * the rest room (D7), not after every room as the slice's waves gave it.
 * The last floor's Warden ends the run; a wipe ends it anywhere. The rest room at the end of every
 * other floor is the way out; its rings (game/portal.ts) lead deeper or home, and only home banks.
 *
 * Reuses the slice's RunState for the phase, timers, gate and boss (so the HUD, sound and revives
 * read it as they do in the arena); what only a floor has lives in SimState.floor, which the arena
 * never sets, so the arena's state never carries it.
 */
export interface FloorRunState {
  /** The fight room whose doors are shut, or -1. */
  room: number;
  /** Fight rooms cleared, by piece id, in the order they fell. */
  cleared: number[];
  /** Fights started on this floor (the banner's count). */
  fights: number;
  /** The party has reached the rest room and banked its drops. */
  rested: boolean;
  /** Finds picked up on this floor and not yet banked, by player (P1): a wipe loses them. */
  carried: Record<string, (Item | GearItem)[]>;
  /** The props smashed so far (D4), by id in the layout's `props`. */
  broken: number[];
  /** Lumber, stone and coin picked up from smashing, the party's, banked with the floor or lost with it (D4). */
  found: { lumber: number; stone: number; coin: number };
  /** Potions lying where a prop broke, by that prop's id (D4). */
  potions: { id: number; x: number; y: number; z: number; blue?: true }[];
  /** Lumber, stone and coin sprayed out of smashed props and not yet picked up (Michael, 29 Oct). */
  loot?: FloorLoot[];
  /** The run's twist (P8), from the floor's spec: absent for none. */
  modifier?: 'cursed' | 'haunted';
  /**
   * Coin, lumber and stone the run earned on the floors before this one and has not banked
   * (Michael, 31 Oct: nothing banks until the gold ring home or a win). The room hands it on.
   */
  purse?: Purse;
  /** This floor has banked (the gold ring home or the Warden's fall): a second ring taken banks nothing. */
  home?: boolean;
  /** Collapsing tiles (G5) a hero has stepped on, by index in the layout's `crumble`, and when: each falls `traps.crumbleShakeS` later. */
  crumbling?: { id: number; at: number }[];
  /** Tiles that have fallen: holes for the rest of the floor, walls to everyone (`floorWorldNow`). */
  fallen?: number[];
  /** Enemies fallen since the floor's last step (Michael, 4 Dec), each rolled once for a drop of its own. */
  felled?: { kind: EnemyKind; x: number; z: number }[];
  /** Props smashed since the last step that rolled a piece of gear (Michael, 4 Dec). */
  propGear?: { x: number; z: number }[];
  /** Treasure rooms (G5's C) whose guard has risen, by id: it rises once. */
  guarded?: number[];
  /** What each hero did on this floor by job (B6), for a boss's signature drop: absent until someone does one. */
  jobs?: Record<string, JobScores>;
}

/** A run's unbanked pay: the party's, each player paid the coin, the village the lumber and stone. */
export interface Purse {
  coin: number;
  lumber: number;
  stone: number;
  /** Grave silver (towns 2): absent in a purse from before it, read as none. */
  graveSilver?: number;
  /** Heartwood (towns 6): Mossford's material, from the Briar Heart's hall; absent is none. */
  heartwood?: number;
}

/** One piece of a smashed prop's spray on the ground: lumber and stone a unit at a time, coin in piles. */
export interface FloorLoot {
  /** The prop's id times eight, plus the piece's place in its spray. */
  id: number;
  kind: 'lumber' | 'stone' | 'coin';
  amount: number;
  x: number;
  y: number;
  z: number;
  /** Where it was thrown from (the prop), for the views' arc. */
  fromX: number;
  fromZ: number;
  /** state.time when it was thrown: it lands, and can be taken, loop.smashSettleMs later. */
  at: number;
  /** Put down from a bag (Michael's A on materials in the bag): the one who dropped it takes it again only once they have stepped away. */
  waitAway?: string;
}

export function initialFloorRun(): FloorRunState {
  return { room: -1, cleared: [], fights: 0, rested: false, carried: {}, broken: [], found: { lumber: 0, stone: 0, coin: 0 }, potions: [] };
}

const active = (phase: string) => phase === 'intro' || phase === 'wave' || phase === 'rest';

/**
 * Fight rooms still to clear before the rest room's or the Warden's door opens (Michael, 31 Oct):
 * dungeon.clearsBeforeExit, more from clearsDeepFrom, never more than the floor's fight rooms
 * (the Warden's hall is the door, not one of them). 0 when the door is open.
 */
export function clearsLeft(world: World, state: SimState): number {
  const layout = world.level.dungeon;
  const f = state.floor;
  if (!layout || !f) return 0;
  // A jump to the way out (docs/jump-ins.md) starts at its door: the clears before it are waived.
  if (layout.def.spec.start === 'exit') return 0;
  const d = tuning.dungeon;
  const fights = layout.pieces.filter((p) => p.fight && p.kind !== 'boss' && p.id !== layout.def.exit);
  const need = Math.min(fights.length, Math.max(0, Math.round(layout.def.spec.floor >= d.clearsDeepFrom ? d.clearsBeforeExitDeep : d.clearsBeforeExit)));
  const done = f.cleared.filter((id) => fights.some((p) => p.id === id)).length;
  return Math.max(0, need - done);
}

/** The world as it stands this tick: the fight room's doors shut while it is being fought, the way out's until enough are cleared. */
export function floorWorldNow(world: World, state: SimState): World {
  const room = state.floor?.room ?? -1;
  const fighting = state.run.gateClosed && room >= 0 && !!world.roomColliders;
  let base = fighting ? world.roomColliders![room] : world.collidersOpen;
  // A fallen tile's hole (G5) is a wall to everyone from then on, prediction and the camera included.
  const fallen = state.floor?.fallen;
  const walls = world.level.dungeon?.crumbleWalls;
  const holes: Collider[] = fallen?.length && walls ? fallen.map((i) => walls[i]).filter((c) => !!c) : [];
  // A secret's cracked wall (G5's C) stands until a heavy blow breaks it.
  const secrets = world.level.dungeon?.secrets;
  if (secrets?.length) for (const sr of secrets) if (!state.floor?.broken.includes(sr.crack.id)) holes.push(sr.wall);
  // A treasure room's portcullis (G5's C) stays down until the main way's next fight room is cleared.
  const treasure = world.level.dungeon?.treasure;
  if (treasure?.length) for (const t of treasure) if (!state.floor?.cleared.includes(t.key)) holes.push(t.gate);
  if (holes.length) base = [...base, ...holes];
  if (world.exitGates && world.exitGates.length > 0 && clearsLeft(world, state) > 0) {
    return { ...world, colliders: fighting || holes.length ? [...base, ...world.exitGates] : world.collidersLocked! };
  }
  return { ...world, colliders: base };
}

export function stepFloorRun(state: SimState, dt: number, world: World): void {
  const r = state.run;
  const f = (state.floor ??= initialFloorRun());
  const layout = world.level.dungeon!;
  r.timer += dt;
  if (active(r.phase)) r.elapsed += dt;
  const standing = state.players.filter((p) => p.mode !== 'down');

  switch (r.phase) {
    case 'ante': {
      // The rest room banks what the party carries, once they are all in it.
      const rest = layout.pieces[layout.def.exit];
      // The players reach the rest room together; a henchman lagging behind does not hold up the bank.
      const party = standing.filter((p) => !p.henchman);
      if (!f.rested && rest.kind === 'rest' && party.length > 0 && party.every((p) => insidePiece(rest, p.x, p.z))) {
        f.rested = true;
        for (const p of standing) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * tuning.dungeon.restHeal);
        // The rest room is the way out, not a vault (Michael, 31 Oct): with loop.bankAtRest off, what the
        // party carries stays at stake until a ring takes them home (leaveFloor) or the Warden falls.
        if (tuning.loop.bankAtRest) bank(state, world, f);
        state.events.push({ kind: 'rested' });
      }
      const room = tuning.debug.enemiesEnabled ? roomEntered(state, layout.pieces, f) : null;
      if (!room) {
        r.gateWait = -1;
        break;
      }
      // Open doors (D8): the fight starts on the first hero in, and the rest walk in when they like.
      const shut = tuning.dungeon.shutDoors;
      if (shut) {
        r.gateWait = r.gateWait < 0 ? 0 : r.gateWait + dt;
        const inside = standing.filter((p) => insidePiece(room, p.x, p.z));
        if (inside.length < standing.length && r.gateWait * 1000 < tuning.run.gateWaitMs) break;
        bringStragglersIn(state, world, room);
      }
      f.room = room.id;
      f.fights++;
      r.phase = 'intro';
      r.timer = 0;
      r.gateWait = -1;
      r.gateClosed = shut;
      r.reinforced = false;
      if (f.fights === 1) state.events.push({ kind: 'runStart' });
      break;
    }
    case 'intro':
      if (r.timer >= tuning.run.introMs / 1000) startRoomFight(state, world, layout.pieces[f.room]);
      break;
    case 'wave': {
      const room = layout.pieces[f.room];
      // Haunted (P8): a fallen enemy that will still get up keeps the room from clearing. A treasure
      // room's guard (G5's C) is that room's, not this one's, though it may have followed the party here.
      const alive = state.enemies.filter((e) => e.guard === undefined && (e.ai !== 'dead' || willRise(state, e))).length;
      if (!r.reinforced && room.kind !== 'boss' && alive <= Math.floor(r.waveSize * tuning.run.reinforceAt)) {
        r.reinforced = true;
        if (spawnRoomGroup(state, world, room, 'reinforce') > 0) state.events.push({ kind: 'reinforcements', wave: r.wave });
        break;
      }
      if (alive > 0) break;
      state.events.push({ kind: 'waveCleared', wave: r.wave });
      for (const p of state.players) if (p.mode !== 'down') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * tuning.dungeon.healOnClear);
      f.cleared.push(room.id);
      f.room = -1;
      r.gateClosed = false;
      // The big rooms drop loot where the last enemy fell; the Warden's is rare.
      // The Warden's hall ends a run; so does the gatehouse at a road's end (towns 3).
      const end = room.kind === 'boss' || room.kind === 'gatehouse';
      if (room.kind === 'large' || room.kind === 'arena' || room.kind === 'greatHall' || room.kind === 'cavern' || end) {
        if (room.kind === 'boss') bossDrops(state, world, r.dropX, r.dropZ);
        else spawnDrop(state, world, r.dropX, r.dropZ, false, depthMult(world));
        // Cursed (P8): double loot, for no revives.
        if (f.modifier === 'cursed') spawnDrop(state, world, r.dropX + 0.8, r.dropZ, room.kind === 'boss', depthMult(world));
      }
      if (end) {
        r.phase = 'won';
        r.timer = 0;
        // The Warden's drops lie on the floor to be picked up (Michael, 31 Oct, A); the ring home,
        // open after its count, banks the run with them (leaveFloor).
        state.events.push({ kind: 'runWon', time: r.elapsed });
      } else {
        r.phase = 'ante';
        r.timer = 0;
      }
      break;
    }
  }

  if (tuning.debug.enemiesEnabled && tuning.miniboss.treasureGuard) wakeTreasureGuards(state, world, f);
  stepPotions(state);
  stepLoot(state);
  if (f.felled) {
    enemyDrops(state, world, f.felled, depthMult(world));
    delete f.felled;
  }
  if (f.propGear) {
    for (const g of f.propGear) spawnDrop(state, world, g.x, g.z, false, depthMult(world), 0, (e) => e.tier <= 2);
    delete f.propGear;
  }

  if (active(r.phase) && state.players.length > 0 && state.players.every((p) => p.mode === 'down')) {
    r.phase = 'lost';
    r.timer = 0;
    r.gateClosed = false;
    loseUnbanked(state, world, f);
    state.events.push({ kind: 'runLost', wave: r.wave });
  }
}

/** How many special drops the Warden leaves each player (Michael, 31 Oct): by the portal's difficulty. */
export function bossDropCount(world: World): number {
  const d = world.level.dungeon?.def.spec.difficulty ?? 1;
  return Math.max(1, Math.min(Math.round(tuning.loop.bossDropsMax), d));
}

/** The Warden's drops, a step apart around where it fell, so their beams stand apart. */
function bossDrops(state: SimState, world: World, x: number, z: number): void {
  const n = bossDropCount(world);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.4;
    const r = n > 1 ? 1.6 : 0;
    spawnDrop(state, world, x + Math.cos(a) * r, z + Math.sin(a) * r, true, depthMult(world), Math.round(tuning.loop.bossDropMinTier));
  }
  signatureDrops(state, world, x, z);
}

/**
 * A boss's signature piece (B6), one a hero, the piece of the job they did most (`offerFor`), laid
 * at the middle of the boss's drops (the rares stand round it), each only its owner's.
 */
export function signatureDrops(state: SimState, world: World, x: number, z: number): void {
  const boss = state.enemies.find((e) => roleOf(e.kind) === 'boss');
  const list = boss ? SIGNATURES[boss.kind] : undefined;
  if (!list?.length) return;
  for (const p of state.players) {
    if (p.henchman) continue;
    const piece = offerFor(list, state.floor?.jobs?.[p.id] ?? {});
    if (!piece) continue;
    state.drops.push({ id: state.nextId++, owner: p.id, x, y: groundHeight(world, x, z), z, age: 0, item: signatureItem(piece, '') });
    state.events.push({ kind: 'dropSpawned', owner: p.id, x, z, rarity: 'rare' });
  }
}

/** What a floor pays over the first: depthBonus more for each floor deeper (P1). */
export function depthMult(world: World): number {
  const spec = world.level.dungeon?.def.spec;
  // A harder portal (P7) pays as much more as it sends.
  return (1 + tuning.loop.depthBonus * ((spec?.floor ?? 1) - 1)) * difficultyMult(spec?.difficulty);
}

/**
 * What the run has earned and not banked (P1): the purse from the floors before, plus coin for the
 * fight rooms cleared here and what was smashed (D4, the spray still on the ground included), at
 * this floor's depth bonus. Pure: the room reads it to hand the purse to the next floor.
 */
export function runPurse(state: SimState, world: World): Purse {
  const f = state.floor;
  const layout = world.level.dungeon;
  if (!f || !layout) return { coin: 0, lumber: 0, stone: 0, graveSilver: 0 };
  const l = tuning.loop;
  const rooms = f.cleared.length;
  const boss = f.cleared.some((id) => layout.pieces[id]?.kind === 'boss') ? 1 : 0;
  const mult = depthMult(world);
  const was: Purse = f.purse ?? { coin: 0, lumber: 0, stone: 0 };
  const pay = (perRoom: number, forBoss: number) => Math.round((rooms * perRoom + boss * forBoss) * mult);
  // The Briar Heart's chest (bosses.md 2.6) holds a handful of heartwood, Mossford's material, in
  // place of the grave silver a Crypt boss's hall pays.
  const spec = layout.def.spec;
  const heart = boss === 1 && bossOf(spec.story, spec.type) === 'briarHeart';
  const heartwood = (was.heartwood ?? 0) + (heart ? Math.round(l.bossHeartwood * mult) : 0);
  const found = { ...f.found };
  // Lumber and stone in the bag (Michael, 31 Oct, A): what nobody carried off the floor is not the run's.
  for (const d of f.loot ?? []) if (!l.materialsInBag || d.kind === 'coin') found[d.kind] += d.amount;
  return {
    coin: was.coin + pay(l.coinPerRoom, l.bossCoin) + Math.round(found.coin * mult),
    lumber: was.lumber + pay(l.lumberPerRoom, l.bossLumber) + Math.round(found.lumber * mult),
    stone: was.stone + pay(l.stonePerRoom, l.bossStone) + Math.round(found.stone * mult),
    graveSilver: (was.graveSilver ?? 0) + pay(l.graveSilverPerRoom, heart ? 0 : l.bossGraveSilver),
    ...(heartwood > 0 ? { heartwood } : {}),
  };
}

/**
 * The party took a ring off a floor (Michael, 31 Oct). Home banks the whole run here; deeper picks
 * up what still lay on the ground for each player, carried as finds are, since nobody comes back
 * for it, and the room hands runPurse() to the next floor. Called by HostSession just before the
 * room moves the party, so the events go out first.
 */
export function leaveFloor(state: SimState, world: World, to: 'deeper' | 'village'): void {
  const f = state.floor;
  if (!f || !world.level.dungeon || f.home || state.run.phase === 'lost') return;
  if (to === 'village') {
    if (!tuning.loop.bankAtRest || !f.rested) bank(state, world, f);
    return;
  }
  for (const d of state.drops) {
    if (d.dropped) continue;
    (f.carried[d.owner] ??= []).push(d.item);
    state.events.push({ kind: 'pickup', playerId: d.owner, item: d.item, carried: true });
  }
  state.drops = state.drops.filter((d) => d.dropped);
}

/**
 * Bank the run (P1): every player's carried finds and any still on the ground for them go home
 * with them, with the run's coin (runPurse), and the village's lumber and stone.
 */
function bank(state: SimState, world: World, f: FloorRunState): void {
  const { coin, lumber, stone, graveSilver = 0, heartwood = 0 } = runPurse(state, world);
  f.loot = [];
  f.purse = undefined;
  f.home = true;
  const floor = world.level.dungeon!.def.spec.floor;
  // Carried finds are in the browser's bag already (D3): the bank makes them safe. Finds still on the ground come now.
  const henchmen = state.players.filter((p) => p.henchman && !p.summon).map((p) => ({ style: kitOf(p), xp: Math.floor(p.xp[p.style]) }));
  const hench = henchmen.length > 0 ? { hench: henchmen } : {};
  for (const p of state.players) {
    // A summon banks nothing: it is gone before the party is home.
    if (p.summon) continue;
    const kept = (f.carried[p.id] ?? []).length;
    const items = state.drops.filter((d) => d.owner === p.id && !d.dropped).map((d) => d.item);
    state.events.push({ kind: 'banked', playerId: p.id, items, kept, coin, lumber, stone, graveSilver, ...(heartwood > 0 ? { heartwood } : {}), floor, ...hench });
  }
  f.carried = {};
  f.found = { lumber: 0, stone: 0, coin: 0 };
  // What a player put down themselves (D13) stays where it is.
  state.drops = state.drops.filter((d) => d.dropped);
}

/**
 * A wipe (P1): what was carried since the last bank, and what still lay on the ground, is gone; the
 * run's coin is paid all the same while loop.coinSafe is on (Michael, 4 Dec).
 */
function loseUnbanked(state: SimState, world: World, f: FloorRunState): void {
  const coin = tuning.loop.coinSafe ? runPurse(state, world).coin : 0;
  for (const p of state.players) {
    if (coin > 0 && !p.henchman && !p.summon) state.events.push({ kind: 'coinKept', playerId: p.id, coin });
    const count = unbanked(state, p.id).length;
    if (count > 0) state.events.push({ kind: 'findsLost', playerId: p.id, count });
    state.events.push({ kind: 'bagLost', playerId: p.id });
  }
  f.carried = {};
  f.found = { lumber: 0, stone: 0, coin: 0 };
  f.loot = [];
  f.purse = undefined;
  state.drops = [];
}

/** The uncleared fight room a standing hero has stepped into (a little past its doorway), or null. */
function roomEntered(state: SimState, pieces: PieceInfo[], f: FloorRunState): PieceInfo | null {
  for (const p of state.players) {
    if (p.mode === 'down') continue;
    for (const room of pieces) {
      if (!room.fight || f.cleared.includes(room.id)) continue;
      if (insidePiece(room, p.x, p.z, 1)) return room;
    }
  }
  return null;
}

/** Anyone still outside when the doors close is brought in, just inside the doorway nearest them. */
function bringStragglersIn(state: SimState, world: World, room: PieceInfo): void {
  const doors = room.doors.filter((d) => d.open);
  for (const p of state.players) {
    if (insidePiece(room, p.x, p.z)) continue;
    const door = [...doors].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const dir = SIDE_DIR[door.side];
    p.x = door.x - dir.x * 2;
    p.z = door.z - dir.z * 2;
    p.y = groundHeight(world, p.x, p.z);
    p.vx = 0;
    p.vz = 0;
    p.vy = 0;
    p.grounded = true;
    delete p.airJumps;
    delete p.gliding;
  }
}

/**
 * The boss at a run's end (G4b; Michael's A, 4 Nov): the Hollow Crown's own King, Mossgate Barrow's
 * Gravehand (H1), Emberhall's Ossuary Mason (M1). Any other run ends on its type's boss once that
 * roster has one (docs/bosses.md 3: the Warrens' Grubnose), and on the Warden until then.
 */
/**
 * The boss a floor's hall wakes, or none when the floor has no boss hall (an arena, a village, a floor before the
 * last). The browser builds that figure with the level (the critic, 19 Dec: the Briar Heart's view built on the
 * frame it arrived cost 300 to 417 ms).
 */
export function floorBoss(world: World): EnemyKind | undefined {
  const layout = world.level.dungeon;
  if (!layout || !layout.pieces.some((p) => p.kind === 'boss')) return undefined;
  return bossOf(layout.def.spec.story, layout.def.spec.type);
}

export function bossOf(story: string | undefined, type?: DungeonType): EnemyKind {
  if (story === 'mossgate' && tuning.gravehand.enabled) return 'gravehand';
  if (story === 'saltmarsh' && tuning.grubnose.enabled) return 'grubnose';
  if (story === 'emberhall' && tuning.mason.enabled) return 'mason';
  if (story === 'hollow-crown' && tuning.king.hollowCrown) return 'king';
  // A story dungeon keeps the boss written for it: only a random run takes its type's.
  if (story === undefined && type === 'goblinWarrens' && tuning.grubnose.enabled) return 'grubnose';
  // The Ruins' (towns 6): its random runs end on the Briar Heart until Mossford's story dungeons (towns 7) do.
  if (story === undefined && type === 'druidRuins') return 'briarHeart';
  return 'warden';
}

function startRoomFight(state: SimState, world: World, room: PieceInfo): void {
  const r = state.run;
  const f = state.floor!;
  r.phase = 'wave';
  r.wave = f.fights;
  r.timer = 0;
  r.reinforced = false;
  // The last room's fallen go now, so a long floor's snapshots never carry every corpse on it.
  state.enemies = state.enemies.filter((e) => e.ai !== 'dead' || (e.guard !== undefined && willRise(state, e)));
  const boss = room.kind === 'boss';
  if (boss) {
    const c = { x: (room.inner.minX + room.inner.maxX) / 2, z: (room.inner.minZ + room.inner.maxZ) / 2 };
    const spec = world.level.dungeon!.def.spec;
    const e = createEnemy(state, world, bossOf(spec.story, spec.type), c.x, c.z, 0);
    // A jump onto a boss's later phase (jump-ins): it wakes already that hurt, and its brain takes the phase from there.
    if (spec.bossHp !== undefined) e.hp = e.maxHp * Math.min(1, Math.max(0.01, spec.bossHp));
    r.bossId = e.id;
    r.waveSize = 1;
  } else {
    r.bossId = -1;
    r.waveSize = spawnRoomGroup(state, world, room, 'first');
    if (tuning.miniboss.enabled && room.id === guardRoomOf(world)) {
      // Its bar is the boss bar, under its name.
      r.bossId = spawnMiniboss(state, world, room).id;
      r.waveSize++;
    }
  }
  state.events.push({ kind: 'waveStart', wave: r.wave, title: room.title, boss });
}

/** A room's enemy budget: its floor area, deeper floors and more players raising it (tuning.dungeon). */
export function roomBudget(room: PieceInfo, floor: number, players: number): number {
  const d = tuning.dungeon;
  const cells = ((room.bounds.maxX - room.bounds.minX) * (room.bounds.maxZ - room.bounds.minZ)) / 36;
  return cells * d.budgetPerCell * (1 + (floor - 1) * d.budgetPerFloor) + Math.max(0, players - 1) * d.budgetPerExtraPlayer;
}

/**
 * Spend part of the room's budget on a group composed by role (E1h, `composeRoom`) at its spots
 * farthest from the heroes, as the slice spawns a wave on the far side of the arena: the front line on
 * the nearer of those spots, the bows and the Priest behind it, Hounds at the far end. Returns how many
 * spawned.
 */
function spawnRoomGroup(state: SimState, world: World, room: PieceInfo, part: 'first' | 'reinforce'): number {
  const spec = world.level.dungeon!.def.spec;
  const share = part === 'first' ? tuning.dungeon.firstGroupShare : 1 - tuning.dungeon.firstGroupShare;
  // A harder portal (P7) fills every room more.
  const tougher = room.kind === 'gatehouse' ? tuning.dungeon.gatehouseBudget : 1;
  const budget = Math.max(1, Math.round(roomBudget(room, spec.floor, state.players.length) * share * difficultyMult(spec.difficulty) * tougher));
  const big = room.kind !== 'small' && room.kind !== 'guard';
  const avgX = state.players.reduce((s, p) => s + p.x, 0) / Math.max(1, state.players.length);
  const avgZ = state.players.reduce((s, p) => s + p.z, 0) / Math.max(1, state.players.length);
  // The Crypt's processional nave (dungeon scale 4): its fight issues from the glowing portcullis at its
  // far end, nearest first, so it comes down the hall at the party wherever they stand.
  const gate = world.level.dungeon!.processional;
  const from = gate && gate.piece === room.id ? gate : null;
  const spots = [...room.spots].sort((a, b) =>
    from ? Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z) : Math.hypot(b.x - avgX, b.z - avgZ) - Math.hypot(a.x - avgX, a.z - avgZ),
  );
  const far = spots.slice(0, Math.max(3, Math.ceil(spots.length / 2)));
  const group = composeRoom(budget, { big, floor: spec.floor, difficulty: spec.difficulty ?? 1 }, () => nextRandom(state));
  // Farthest first for the far end and the back line; the front line from the nearest of the far spots.
  const order: Place[] = ['far', 'back', 'front'];
  const used = new Map<number, number>();
  // How many of each kind the room has placed so far, for the Crypt's residents (`roomKindAt`).
  const placed = new Map<EnemyKind, number>();
  let fromFar = 0;
  let fromNear = far.length - 1;
  for (const place of order) {
    for (const g of group.filter((p) => p.place === place)) {
      let idx: number;
      if (place === 'front') {
        idx = ((fromNear % far.length) + far.length) % far.length;
        fromNear--;
      } else {
        idx = fromFar % far.length;
        fromFar++;
      }
      const n = used.get(idx) ?? 0;
      used.set(idx, n + 1);
      const pt = far[idx];
      const a = nextRandom(state) * Math.PI * 2;
      // Several on one spot stand round it.
      const ring = n === 0 ? 0 : 1.2;
      const x = pt.x + Math.cos(a) * ring;
      const z = pt.z + Math.sin(a) * ring;
      // A Warrens room (E1i) spawns its goblin for each role it has built, a Crypt room its ghouls
      // among the skeletons, from the same draws.
      const nth = placed.get(g.kind) ?? 0;
      placed.set(g.kind, nth + 1);
      createEnemy(state, world, roomKindAt(g.kind, nth, dungeonTypeOf(spec), !!spec.road), x, z, Math.atan2(avgX - x, avgZ - z));
    }
  }
  return group.length;
}

/**
 * The fight room that guards the rest room's door (G4, Michael's A): the fight room fewest doorways
 * from the rest room, the lower id on a tie. -1 when the floor ends at the Warden's hall instead, or
 * has no fight room. Pure: from the floor's layout alone, so every browser agrees.
 */
export function guardRoomOf(world: World): number {
  const def = world.level.dungeon?.def;
  if (!def || def.pieces[def.exit]?.kind !== 'rest') return -1;
  const dist = def.pieces.map(() => Infinity);
  dist[def.exit] = 0;
  const queue = [def.exit];
  while (queue.length) {
    const p = queue.shift()!;
    for (const sk of def.pieces[p].sockets) {
      if (sk.link >= 0 && dist[sk.link] === Infinity) {
        dist[sk.link] = dist[p] + 1;
        queue.push(sk.link);
      }
    }
  }
  let best = -1;
  for (const p of def.pieces) {
    if (!p.fight || p.kind === 'boss' || p.id === def.exit || dist[p.id] === Infinity) continue;
    if (best < 0 || dist[p.id] < dist[best]) best = p.id;
  }
  return best;
}

/**
 * The floor's mini-boss (G4): a Barrow Knight from `miniboss.knightFromTier` (a Bone Brute below it)
 * with a name and `miniboss.healthMult` its health, standing at the room's spot nearest the rest room.
 */
function spawnMiniboss(state: SimState, world: World, room: PieceInfo): EnemyState {
  const layout = world.level.dungeon!;
  const spec = layout.def.spec;
  const big = room.kind !== 'small' && room.kind !== 'guard';
  const tier = roomTier({ big, floor: spec.floor, difficulty: spec.difficulty ?? 1 });
  // A Warrens floor's is a Cave Ogre where the Crypt's is a Bone Brute (E1i): same draws, same spot.
  const kind = roomKindIn(tier >= tuning.miniboss.knightFromTier ? 'knight' : 'brute', dungeonTypeOf(spec), !!spec.road);
  const exit = layout.pieces[layout.def.exit].bounds;
  const ex = (exit.minX + exit.maxX) / 2;
  const ez = (exit.minZ + exit.maxZ) / 2;
  const spot = [...room.spots].sort((a, b) => Math.hypot(a.x - ex, a.z - ez) - Math.hypot(b.x - ex, b.z - ez))[0] ?? {
    x: (room.inner.minX + room.inner.maxX) / 2,
    z: (room.inner.minZ + room.inner.maxZ) / 2,
  };
  const avgX = state.players.reduce((s, p) => s + p.x, 0) / Math.max(1, state.players.length);
  const avgZ = state.players.reduce((s, p) => s + p.z, 0) / Math.max(1, state.players.length);
  const e = createEnemy(state, world, kind, spot.x, spot.z, Math.atan2(avgX - spot.x, avgZ - spot.z));
  // A road's captain goes by a road name; a road's Cave Ogre (below the Knight's tier) keeps the list it had.
  const names = minibossNames(dungeonTypeOf(spec), kind === 'banditCaptain');
  e.named = names[Math.floor(nextRandom(state) * names.length) % names.length];
  e.maxHp *= tuning.miniboss.healthMult;
  e.hp = e.maxHp;
  return e;
}

/**
 * A treasure room's guard (G5's C, Michael's B): the first standing player (not a henchman) to step a
 * little way into an opened treasure room wakes it. A crowned elite (a mini-boss's kind for the floor's
 * tier, `miniboss.guardHealthMult` its health) rises by the chest, `miniboss.guardPack` Skeleton
 * Warriors between it and the door. Whether the chest is worth the health is the party's choice.
 */
function wakeTreasureGuards(state: SimState, world: World, f: FloorRunState): void {
  const layout = world.level.dungeon!;
  for (const t of layout.treasure) {
    if (f.guarded?.includes(t.id) || !f.cleared.includes(t.key)) continue;
    // A metre past the doorway, so peering in through the raised gate does not wake it.
    const inside = state.players.some(
      (p) => !p.henchman && p.mode !== 'down' && p.x > t.inner.minX + 1 && p.x < t.inner.maxX - 1 && p.z > t.inner.minZ + 1 && p.z < t.inner.maxZ - 1,
    );
    if (!inside) continue;
    (f.guarded ??= []).push(t.id);
    const spec = layout.def.spec;
    const tier = roomTier({ big: false, floor: spec.floor, difficulty: spec.difficulty ?? 1 });
    const dir = SIDE_DIR[t.side];
    const yaw = Math.atan2(-dir.x, -dir.z);
    // The elite a step in front of the chest, facing the door.
    const ex = t.chest.x - dir.x * 1.8;
    const ez = t.chest.z - dir.z * 1.8;
    const lead = createEnemy(state, world, roomKindIn(tier >= tuning.miniboss.knightFromTier ? 'knight' : 'brute', dungeonTypeOf(spec)), ex, ez, yaw);
    const names = minibossNames(dungeonTypeOf(spec));
    lead.named = names[Math.floor(nextRandom(state) * names.length) % names.length];
    lead.maxHp *= tuning.miniboss.guardHealthMult;
    lead.hp = lead.maxHp;
    lead.guard = t.id;
    // The pack across the room, halfway between the elite and the door.
    const n = Math.max(0, Math.round(tuning.miniboss.guardPack));
    const mx = (ex + t.x) / 2;
    const mz = (ez + t.z) / 2;
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? 0 : (k / (n - 1) - 0.5) * 3;
      const e = createEnemy(state, world, roomKindIn('grunt', dungeonTypeOf(spec)), mx + dir.z * off, mz - dir.x * off, yaw);
      e.guard = t.id;
    }
  }
}
