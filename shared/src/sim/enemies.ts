import { enemyStats, tuning, type EnemyKind } from '../config/tuning';
import { resolveCircle, sphereCast, sweptDistance } from '../level/geometry';
import { groundHeight, rampPaths, type World } from '../level/arena';
import { pieceAt, walkRoute, type PieceInfo } from '../level/floor';
import { chasmWaypoint, type ChasmHall } from '../level/chasm';
import { heightWaypoint, pitWaypoint, type HeightRoom } from '../level/heights';

/** A floor's brazier as its collider stands (floor.ts). */
const BRAZIER_RADIUS = 0.45;
import { clearsLow, damageEnemy, killEnemy, heroInvulnerable, hurtHero, isTargetable, nextRandom, stepLaunched, typed } from './combat';
import { chillHero } from './chill';
import { rootHero } from './rooted';
import { masonBinds, raiseRidge } from './mason';
import { raiseThorns } from './briarHeart';
import { gravehandLift, handAloft, letGo, releaseGrip, restSeconds } from './gravehand';
import type { DamageType, EnemyAi, EnemyState, PlayerState, SimState } from './types';
import { GOBLINS, NOT_BONES, ROAD_BAND, RUIN_FOLK, eliteNumbers, roleOf, type EnemyRole } from './roles';
import { isHidden, isRooted, stepVenom, tauntedBy } from './specs';
import { bossAttackDone, bossTarget } from './attention';
import { difficultyMult } from '../game/portalChoice';

const DEG = Math.PI / 180;
const STEER_ACCEL = 18;
/** Height difference beyond which an enemy has to path via a ramp (or can't reach at all). */
const LEVEL_GAP = 0.9;
/** Enemy attacks only connect with heroes on roughly the same level. */
const REACH_HEIGHT = 1.3;

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function turnToward(current: number, target: number, maxStep: number): number {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return wrapAngle(current + Math.sign(diff) * maxStep);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function setAi(e: EnemyState, ai: EnemyAi): void {
  e.ai = ai;
  e.aiTime = 0;
}

/** An attack winds up: its telegraph goes out, and a boss armoured after a stagger counts it (`armourTells`). */
function telegraphed(state: SimState, e: EnemyState): void {
  state.events.push({ kind: 'enemyTelegraph', enemyId: e.id });
  if (e.armourTells !== undefined && e.armourTells > 0) e.armourTells--;
}

/**
 * A boss armoured after a stagger keeps it, past the timer, until it has wound up `bosses.armourTells`
 * attacks and the last is over (Michael, 7 Dec: a full party stun-locked Grubnose and the Hollow King
 * so they "never really had a chance to attack"). Capped, so a boss that cannot reach anyone still drops it.
 */
function armourHeld(e: EnemyState): boolean {
  if (e.armourTells === undefined || e.armour === undefined) return false;
  if (e.armour <= -tuning.bosses.armourHoldMaxS) return false;
  return e.armourTells > 0 || (e.ai !== 'chase' && e.ai !== 'recover');
}

/** Party scaling (brief: each extra player adds 60% enemy health). */
function healthScale(state: SimState, kind: EnemyKind): number {
  const b = tuning.bosses;
  if (roleOf(kind) === 'boss') {
    // docs/bosses.md 1.2: less a player for a duo, so two crush what one fights. Past two, a party's
    // damage outran the boss (Michael, 7 Dec: Grubnose and the King dogpiled in under a minute), so each
    // body past the second, a henchman counting `henchmanHealthWeight` (they hit as hard as a hero on
    // the bench), adds `partyHealthPastTwo` and a trio's fight lasts 1.2's two minutes.
    const henchmen = state.players.filter((p) => p.henchman).length;
    const party = state.players.length - henchmen + henchmen * b.henchmanHealthWeight;
    return 1 + Math.min(1, Math.max(0, party - 1)) * b.extraPlayerHealth + Math.max(0, party - 2) * b.partyHealthPastTwo;
  }
  return 1 + Math.max(0, state.players.length - 1) * tuning.run.extraPlayerHealth;
}

/**
 * A boss's armour after a stagger lasts longer the bigger its party, a henchman counting `henchmanWeight`
 * of a player (Michael, 7 Dec: with two henchmen "we just dogpiled on him and he never really had a
 * chance to attack"). Four bodies broke it again the moment its 4 s ran out, so it stood staggered
 * almost a third of the fight whatever its poise; a party's window now comes about as often as one hero's.
 */
function staggerArmourS(state: SimState, kind: EnemyKind): number {
  const base = tuning.combat.postStaggerArmourMs / 1000;
  if (roleOf(kind) !== 'boss') return base;
  const b = tuning.bosses;
  const henchmen = state.players.filter((p) => p.henchman).length;
  const party = state.players.length - henchmen + henchmen * b.henchmanWeight;
  return base * (1 + Math.max(0, party - 1) * b.extraPlayerArmour);
}

/**
 * A boss's stagger runs on the fight's clock, not its own (Michael, 7 Dec: "with a full party you can just
 * stun lock him"). Every blow's hitstop paused the window and a staff's slow, kept fresh by a party,
 * stretched it, so the bench's 1.5 s staggers lasted 5 to 6 s against three henchmen.
 */
function staggerClock(e: EnemyState): boolean {
  return e.ai === 'stagger' && tuning.bosses.staggerRealTime && roleOf(e.kind) === 'boss';
}

/**
 * How much longer a boss's recoveries and cooldowns run (docs/bosses.md 1.2): longer against one hero
 * alone, so a solo fight is slower on the boss's side too, and shorter while a henchman stands, since
 * its health counts them at a part. 1 for every other enemy.
 */
export function bossPace(state: SimState, kind: EnemyKind): number {
  const b = tuning.bosses;
  if (roleOf(kind) !== 'boss') return 1;
  const standing = state.players.filter((p) => p.mode !== 'down');
  if (standing.some((p) => p.henchman)) return 1 / Math.max(0.1, b.henchmanPace);
  return standing.length === 1 ? b.soloCooldownScale : 1;
}

/** A harder portal's enemies have more health and hit harder (G3): the difficulty's mult, floors only. */
function difficultyScale(world: World): number {
  const spec = world.level.dungeon?.def.spec;
  return spec && tuning.dungeon.difficultyScalesEnemies ? difficultyMult(spec.difficulty) : 1;
}

/** What an enemy's hit deals: its attack's number, times a harder portal's (G3). */
// A rallied bandit (towns 3) hits harder while its rally lasts; the step clears it as it runs out.
const hitDamage = (e: EnemyState, damage: number) => damage * (e.hitMult ?? 1) * (e.rallyUntil !== undefined ? tuning.hornblower.rallyDamageMult : 1);

/**
 * Is (x, z) open ground for a body of this radius: inside the arena, on the
 * level it was asked for (floor or ledge), and not inside a wall or pillar?
 */
function isOpen(world: World, x: number, z: number, radius: number, wantLedge: boolean): boolean {
  if (world.level.dungeon) return isOpenOnFloor(world, x, z, radius);
  const h = world.level.floorSize / 2 - radius - 0.2;
  if (Math.abs(x) > h || Math.abs(z) > h) return false;
  const g = groundHeight(world, x, z);
  if (wantLedge ? g < world.level.ledge.height - 0.05 : g > 0.05) return false;
  const pos = { x, z };
  resolveCircle(pos, radius, (wantLedge ? g : 0) + 0.3, 3, world.colliders);
  return Math.hypot(pos.x - x, pos.z - z) < 0.05;
}

/** On a generated floor (T4) rooms stand at many heights: open means clear of walls at whatever height the ground is. */
function isOpenOnFloor(world: World, x: number, z: number, radius: number): boolean {
  const g = groundHeight(world, x, z);
  const pos = { x, z };
  resolveCircle(pos, radius, g + 0.3, g + 3, world.colliders);
  return Math.hypot(pos.x - x, pos.z - z) < 0.05;
}

export function createEnemy(state: SimState, world: World, kind: EnemyKind, x: number, z: number, yaw: number): EnemyState {
  const s = enemyStats(kind);
  const onLedge = groundHeight(world, x, z) > world.level.ledge.height - 0.05;
  let pos = { x, z };
  // Never spawn inside geometry: fall back to the nearest open spawn point.
  if (!isOpen(world, x, z, s.radius, onLedge)) {
    const spots = onLedge ? world.level.archerSpots : world.level.spawnPoints;
    pos = { ...[...spots].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] };
  }
  // On a floor, at the ground's own height: one standing on a ledge (dungeon scale 5) is not pushed off it by its block.
  const g0 = world.level.dungeon ? groundHeight(world, pos.x, pos.z) : 0;
  resolveCircle(pos, s.radius, (onLedge ? world.level.ledge.height : g0) + 0.3, g0 + s.height, world.colliders);
  const hard = difficultyScale(world);
  // W1: the Warden is tuned to 1.2's bar apart from the slice's own.
  const rules = kind === 'warden' ? tuning.warden.rulesHpMult : 1;
  const maxHp = s.maxHp * healthScale(state, kind) * hard * rules;
  const e: EnemyState = {
    id: state.nextId++,
    kind,
    x: pos.x,
    y: groundHeight(world, pos.x, pos.z),
    z: pos.z,
    yaw,
    vx: 0,
    vz: 0,
    kbx: 0,
    kbz: 0,
    hp: maxHp,
    maxHp,
    poise: s.maxPoise,
    ai: 'spawn',
    aiTime: 0,
    hitstop: 0,
    flinch: 0,
    slowTime: 0,
    frozen: 0,
    bleedTicks: 0,
    bleedTimer: 0,
    bleedOwner: '',
    hasToken: false,
    cooldown: 0.5 + nextRandom(state),
    poiseWait: 0,
    lastHitAt: -1,
    strafeDir: nextRandom(state) < 0.5 ? -1 : 1,
    tele: { shape: 'none', x: 0, z: 0, radius: 0, yaw: 0, arcDeg: 0 },
    recoverTime: 0,
    phase: 1,
    summoned: false,
    attack: '',
    shatterUntil: -1,
    skewerUntil: -1,
    detonateUntil: -1,
  };
  // Kept off the state at 1, so the arena's enemies keep the slice's shape.
  if (hard !== 1) e.hitMult = hard;
  state.enemies.push(e);
  state.events.push({ kind: 'enemySpawn', enemyId: e.id, x: e.x, z: e.z });
  return e;
}

/** Debug helper: a group of 3-5 grunts at the spawn point farthest from the players. */
export function spawnGroup(state: SimState, world: World): void {
  const g = tuning.grunt;
  const far = (pt: { x: number; z: number }) => Math.min(...state.players.map((p) => Math.hypot(p.x - pt.x, p.z - pt.z)), 99);
  const center = [...world.level.spawnPoints].sort((a, b) => far(b) - far(a))[0];
  const lo = Math.round(Math.min(g.groupMin, g.groupMax));
  const hi = Math.round(Math.max(g.groupMin, g.groupMax));
  const count = lo + Math.floor(nextRandom(state) * (hi - lo + 1));
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + nextRandom(state);
    createEnemy(state, world, 'grunt', center.x + Math.cos(a) * 1.6, center.z + Math.sin(a) * 1.6, Math.atan2(-center.x, -center.z));
  }
}

export function nearestTarget(state: SimState, e: EnemyState): PlayerState | null {
  // A Paladin's taunt holds it to them, nearer heroes or not (the builds pass).
  const held = e.taunt ? tauntedBy(state, e) : null;
  if (held) return held;
  if (roleOf(e.kind) === 'boss') {
    const open = state.players
      .filter((p) => p.mode !== 'down' && !isHidden(state, p))
      .sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z));
    const chosen = bossTarget(state, e, open);
    if (chosen !== undefined) return chosen;
  }
  // The Bone Ring (H2) is the skirmisher: it darts past the blade for the archer and the mage.
  const backline = e.kind === 'boneRing' && state.players.some((p) => p.mode !== 'down' && !isHidden(state, p) && p.style !== 'sword');
  // The Briar Heart's Thornling knot (towns 6) runs at the archer while one stands.
  const archer = e.kind === 'knotling' && state.players.some((p) => p.mode !== 'down' && !isHidden(state, p) && p.style === 'bow');
  // Grubnose's Pot-lid Crew (G2b) rush the mage while one stands; the Briar Heart's Bark Elder (towns 6) walks at them.
  const mage = (e.kind === 'potlidCrew' || e.kind === 'barkElder') && state.players.some((p) => p.mode !== 'down' && !isHidden(state, p) && p.style === 'staff');
  let best: PlayerState | null = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (backline && p.style === 'sword') continue;
    if (mage && p.style !== 'staff') continue;
    if (archer && p.style !== 'bow') continue;
    // An Assassin in their Smoke Bomb's cloud is lost to every enemy (the builds pass).
    if (p.mode === 'down' || isHidden(state, p)) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Attack tokens: at most grunt.maxAttackers per standing hero (brief: two attackers per player); a
 * generated floor's fuller rooms (D1) allow dungeon.attackersPerHero. The arena never has a floor,
 * so the slice's two stand there.
 */
function tokenCap(state: SimState): number {
  const per = state.floor ? tuning.dungeon.attackersPerHero : tuning.grunt.maxAttackers;
  return per * Math.max(1, state.players.filter((p) => p.mode !== 'down').length);
}

function tokenHolders(state: SimState): number {
  return state.enemies.filter((o) => o.hasToken && o.ai !== 'dead').length;
}

/**
 * Where to walk to reach the target: straight at it on the same level,
 * otherwise via the nearest ramp (bottom then top, or the reverse).
 */
function navGoal(world: World, e: EnemyState, target: Pick<PlayerState, 'x' | 'y' | 'z'>): { x: number; z: number } {
  if (world.level.dungeon) return floorGoal(world, e, target);
  if (Math.abs(target.y - e.y) < LEVEL_GAP) return { x: target.x, z: target.z };
  const paths = rampPaths(world.level);
  // A generated floor has no ledge ramps; its fights stay in one flat room behind shut doors.
  if (paths.length === 0) return { x: target.x, z: target.z };
  const climbing = target.y > e.y;
  const ramp = [...paths].sort(
    (a, b) => Math.hypot(a.bottom.x - e.x, a.bottom.z - e.z) - Math.hypot(b.bottom.x - e.x, b.bottom.z - e.z),
  )[0];
  const onRamp = e.y > 0.05 && e.y < world.level.ledge.height - 0.05;
  if (climbing) {
    if (onRamp || Math.hypot(ramp.bottom.x - e.x, ramp.bottom.z - e.z) < 1.2) return ramp.top;
    return ramp.bottom;
  }
  if (onRamp || Math.hypot(ramp.top.x - e.x, ramp.top.z - e.z) < 1.2) return ramp.bottom;
  return ramp.top;
}

/**
 * Where to head for a hero on a generated floor: straight at them in the same piece, otherwise the next
 * point on the way through the doorways (walkRoute). With the doors open (D8) a hero can leave a room,
 * and an enemy walking straight at them only pressed into the wall between.
 */
function floorGoal(world: World, e: EnemyState, target: Pick<PlayerState, 'x' | 'y' | 'z'>): { x: number; z: number } {
  const layout = world.level.dungeon!;
  const from = pieceAt(layout, e.x, e.z);
  const to = pieceAt(layout, target.x, target.z);
  if (from < 0) return { x: target.x, z: target.z };
  if (to < 0 || from === to) return around(layout.pieces[from], e, { x: target.x, z: target.z }, layout.chasm, layout.heights);
  const route = walkRoute(layout, from, to);
  // A point is passed once the enemy is nearer the one after it than the point itself is: the first
  // lies just inside the doorway, and turning back for it held enemies jittering in the door.
  let i = 0;
  const dist = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
  while (i + 1 < route.length && dist(e, route[i + 1]) < dist(route[i], route[i + 1])) i++;
  return around(layout.pieces[from], e, route[i] ?? { x: target.x, z: target.z }, layout.chasm, layout.heights);
}

/**
 * Step round the first pillar or brazier on the straight line to a goal: aim beside it, on the side
 * the line already passes. Head-on, the push out of it is straight back and an enemy stood there for
 * good (a brazier in front of a great hall's doorway, 29 Oct).
 */
function around(piece: PieceInfo, e: EnemyState, goal: { x: number; z: number }, chasm?: ChasmHall | null, heights?: HeightRoom | null): { x: number; z: number } {
  // A room with height (dungeon scale 5): to a hero on another level by its stair, and round its pits.
  if (heights && heights.piece === piece.id) {
    goal = heightWaypoint(heights, e, goal) ?? goal;
    const round = pitWaypoint(heights.pits, e, goal, enemyStats(e.kind).radius);
    if (round) return round;
  }
  const dx = goal.x - e.x;
  const dz = goal.z - e.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.1) return goal;
  const ux = dx / len;
  const uz = dz / len;
  const r = enemyStats(e.kind).radius;
  // The L-room (G5's B): with its masonry's corner in the way, head for the elbow first, from where
  // the goal is in view down the other arm. Walking straight held an enemy against the stone.
  if (piece.elbow && Math.hypot(piece.elbow.x - e.x, piece.elbow.z - e.z) > 0.8 && piece.blocks.some((b) => segmentNearRect(b, e.x, e.z, goal.x, goal.z, r + 0.3))) {
    return piece.elbow;
  }
  // The chasm hall (dungeon scale 4): with the drop between, by the nearer way over a bridge.
  if (chasm && chasm.piece === piece.id) {
    const over = chasmWaypoint(chasm, e, goal, r);
    if (over) return over;
  }
  let best: { x: number; z: number; along: number; side: number; clear: number } | null = null;
  const check = (x: number, z: number, radius: number) => {
    const along = (x - e.x) * ux + (z - e.z) * uz;
    if (along <= 0 || along > len) return;
    // Signed distance of the obstacle from the line, along its left-hand perpendicular (-uz, ux).
    const side = -(x - e.x) * uz + (z - e.z) * ux;
    const clear = radius + r + 0.25;
    if (Math.abs(side) < clear && (!best || along < best.along)) best = { x, z, along, side, clear };
  };
  for (const p of piece.pillars) check(p.x, p.z, p.radius);
  for (const b of piece.braziers) check(b.x, b.z, BRAZIER_RADIUS);
  if (!best) return goal;
  const o: { x: number; z: number; side: number; clear: number } = best;
  // Pass on the far side from it; dead ahead, the side the enemy strafes to.
  const dir = o.side > 0.01 ? -1 : o.side < -0.01 ? 1 : e.strafeDir || 1;
  return { x: o.x - uz * dir * (o.clear + 0.1), z: o.z + ux * dir * (o.clear + 0.1) };
}

/** Does the segment from (ax, az) to (bx, bz) pass within `margin` of the rect? Sampled every 0.25 m. */
function segmentNearRect(r: { minX: number; maxX: number; minZ: number; maxZ: number }, ax: number, az: number, bx: number, bz: number, margin: number): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n;
    const z = az + ((bz - az) * i) / n;
    if (Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ)) < margin) return true;
  }
  return false;
}

/** Can the enemy see the hero (walls, pillars and the ledge block the view)? */
function lineOfSight(world: World, e: EnemyState, p: Pick<PlayerState, 'x' | 'y' | 'z'>): boolean {
  const from = { x: e.x, y: e.y + 1.3, z: e.z };
  const dx = p.x - e.x;
  const dy = p.y + 1.1 - from.y;
  const dz = p.z - e.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.5) return true;
  const hit = sphereCast(from, { x: dx / len, y: dy / len, z: dz / len }, len, 0.12, world.colliders, (c) => c.blocksMovement);
  return hit >= len - 0.6;
}

/** Heroes inside a circle on the enemy's level. */
function heroesInCircle(state: SimState, x: number, z: number, r: number, y: number): PlayerState[] {
  return state.players.filter(
    (p) => Math.hypot(p.x - x, p.z - z) <= r + tuning.movement.radius && Math.abs(p.y - y) < REACH_HEIGHT && !heroInvulnerable(p),
  );
}

/** Heroes inside a cone (sweep) on the enemy's level. */
function heroesInCone(state: SimState, x: number, z: number, yaw: number, r: number, arcDeg: number, y: number): PlayerState[] {
  return heroesInCircle(state, x, z, r, y).filter((p) => Math.abs(wrapAngle(Math.atan2(p.x - x, p.z - z) - yaw)) <= (arcDeg * DEG) / 2);
}

/** The Warden's sweep and slams and the Brute's slam: heavy, and low (M1), along the ground at the enemy's feet. */
function shove(state: SimState, e: EnemyState, victims: PlayerState[], fromX: number, fromZ: number, damage: number, push: number, type: DamageType): void {
  for (const p of victims) hurtHero(state, p, { damage: hitDamage(e, damage), heavy: true, push, fromX, fromZ, enemyId: e.id, low: e.y, ...typed(type) });
}

/** A fodder brain's numbers: a Goblin Cutter (E1i) is a Skeleton Warrior with its own. */
export function gruntNumbers(e: EnemyState): typeof tuning.grunt {
  // Chief Grubnose on foot (G2b): his looted string is a Skeleton Warrior's two cuts on his numbers.
  if (e.kind === 'grubnose') {
    const g = tuning.grubnose;
    return {
      ...tuning.grunt,
      turnRateDeg: g.turnRateDeg,
      telegraphMs: g.stringTelegraphMs,
      slashActiveMs: g.stringActiveMs,
      betweenSlashesMs: g.stringBetweenMs,
      recoveryMs: g.stringRecoveryMs,
      attackCooldownMs: g.stringCooldownMs,
      damage: g.stringDamage,
      reach: g.stringReach,
      arcDeg: g.stringArcDeg,
      attackRange: g.stringRange,
    };
  }
  return e.kind === 'cutter' ? tuning.cutter : e.kind === 'ghoul' ? tuning.ghoul : e.kind === 'bandit' ? tuning.bandit : e.kind === 'thornling' ? tuning.thornling : e.kind === 'knotling' ? tuning.knotling : tuning.grunt;
}

/** Grunt slash: light, in front. */
function gruntStrike(state: SimState, e: EnemyState, target: PlayerState | null): void {
  const g = gruntNumbers(e);
  state.events.push({ kind: 'enemySwing', enemyId: e.id });
  if (!target || tuning.debug.passiveEnemies || heroInvulnerable(target)) return;
  if (Math.abs(target.y - e.y) > REACH_HEIGHT) return;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  if (Math.hypot(dx, dz) > g.reach + tuning.movement.radius) return;
  if (Math.abs(wrapAngle(Math.atan2(dx, dz) - e.yaw)) > (g.arcDeg * DEG) / 2) return;
  hurtHero(state, target, { damage: hitDamage(e, g.damage), fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('edge') });
}

export interface Intent {
  /** Desired direction (unnormalised; magnitude up to 1 = full speed). */
  x: number;
  z: number;
}

// --- Brains: one per kind. Each sets e.ai/e.yaw/e.tele and returns where it wants to move. ---

function gruntBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const g = gruntNumbers(e);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      if (e.sack) {
        // A thief with a sack (Pilfer, E1i) fights no more: it runs from the hero, sliding along a
        // wall rather than standing into it, until it is far enough off.
        e.hasToken = false;
        if (dist < tuning.pilfer.fleeDistance) {
          const ux = dx / Math.max(dist, 1e-3);
          const uz = dz / Math.max(dist, 1e-3);
          want.x = -ux - uz * e.strafeDir * 0.5;
          want.z = -uz + ux * e.strafeDir * 0.5;
          e.yaw = turnToward(e.yaw, Math.atan2(want.x, want.z), g.turnRateDeg * DEG * edt);
        }
        break;
      }
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (!e.hasToken && e.cooldown <= 0 && dist < 8 && sameLevel && tokenHolders(state) < tokenCap(state)) e.hasToken = true;
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      // A hero in another piece of a floor (navGoal routed through a doorway): go round to them first,
      // as a hero up a ramp is gone round to; the ring of waiting grunts is for the room they share.
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (!sameLevel || routed) {
        want.x = gx / gd;
        want.z = gz / gd;
        e.yaw = turnToward(e.yaw, Math.atan2(gx, gz), g.turnRateDeg * DEG * edt);
        break;
      }
      if (e.hasToken) {
        if (dist > g.attackRange) {
          want.x = gx / gd;
          want.z = gz / gd;
        } else if (Math.abs(wrapAngle(toTarget - e.yaw)) < 35 * DEG) {
          setAi(e, 'windup');
          telegraphed(state, e);
        }
      } else {
        // Wait your turn: hold a ring around the target and circle slowly.
        const radial = clamp((dist - g.holdDistance) / 1.5, -1, 1);
        const ux = dx / Math.max(dist, 1e-3);
        const uz = dz / Math.max(dist, 1e-3);
        want.x = ux * radial - uz * e.strafeDir * 0.45;
        want.z = uz * radial + ux * e.strafeDir * 0.45;
      }
      e.yaw = turnToward(e.yaw, toTarget, g.turnRateDeg * DEG * edt);
      break;
    }
    case 'windup':
      e.yaw = turnToward(e.yaw, toTarget, g.windupTurnRateDeg * DEG * edt);
      if (e.aiTime >= g.telegraphMs / 1000) {
        setAi(e, 'slash1');
        gruntStrike(state, e, target);
      }
      break;
    case 'slash1':
    case 'slash2':
      // A small step into each slash.
      want.x = Math.sin(e.yaw) * 0.6;
      want.z = Math.cos(e.yaw) * 0.6;
      if (e.aiTime >= g.slashActiveMs / 1000) {
        if (e.ai === 'slash1') setAi(e, 'between');
        else {
          setAi(e, 'recover');
          e.recoverTime = g.recoveryMs / 1000;
        }
      }
      break;
    case 'between':
      e.yaw = turnToward(e.yaw, toTarget, g.windupTurnRateDeg * DEG * edt);
      if (e.aiTime >= g.betweenSlashesMs / 1000) {
        setAi(e, 'slash2');
        gruntStrike(state, e, target);
      }
      break;
  }
  return want;
}

/** An archer's numbers: a Barrow Skirmisher (W1) is an archer with its own. */
function archerNumbers(e: EnemyState): typeof tuning.archer {
  // Chief Grubnose's sling from the saddle (G1b): an archer's shot on his own numbers.
  if (e.kind === 'grubnose') {
    const g = tuning.grubnose;
    return { ...tuning.archer, turnRateDeg: g.turnRateDeg, aimMs: g.aimMs, aimTrackFrac: g.aimTrackFrac, shootRecoverMs: g.shootRecoverMs, arrowSpeed: g.arrowSpeed, damage: g.damage };
  }
  if (e.kind === 'cultist') return tuning.cultist;
  if (e.kind === 'banditArcher') return tuning.banditArcher;
  if (e.kind === 'briarSpitter') return tuning.briarSpitter;
  return e.kind === 'skirmisher' ? tuning.skirmisher : e.kind === 'slinger' ? tuning.slinger : e.kind === 'nestSlinger' ? tuning.nestSlinger : tuning.archer;
}

function archerBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const a = archerNumbers(e);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      if (world.level.dungeon) floorArcher(world, e, target, dist, want);
      // Keep distance: back away along the ledge when the hero closes in, otherwise drift a little.
      else if (dist < a.fleeDistance) want.x = Math.sign(e.x - target.x || e.strafeDir);
      else want.x = e.strafeDir * 0.25;
      e.yaw = turnToward(e.yaw, toTarget, a.turnRateDeg * DEG * edt);
      if (!e.hasToken && e.cooldown <= 0 && tokenHolders(state) < tokenCap(state) && lineOfSight(world, e, target)) {
        e.hasToken = true;
        setAi(e, 'aim');
        e.tele = { shape: 'line', x: target.x, z: target.z, radius: dist, yaw: toTarget, arcDeg: 0 };
        telegraphed(state, e);
      }
      break;
    }
    case 'aim': {
      // The aim line follows the hero, then locks for the last part: side-step late to dodge.
      if (e.aiTime < (a.aimMs / 1000) * a.aimTrackFrac) {
        e.tele.x = target.x;
        e.tele.z = target.z;
      }
      const ax = e.tele.x - e.x;
      const az = e.tele.z - e.z;
      e.tele.yaw = Math.atan2(ax, az);
      e.tele.radius = Math.hypot(ax, az);
      e.yaw = turnToward(e.yaw, e.tele.yaw, a.turnRateDeg * DEG * edt);
      if (e.aiTime >= a.aimMs / 1000) {
        setAi(e, 'shoot');
        if (!tuning.debug.passiveEnemies) fireEnemyArrow(state, e, target);
        state.events.push({ kind: 'enemyShot', enemyId: e.id });
        e.tele.shape = 'none';
      }
      break;
    }
    case 'shoot':
      if (e.aiTime >= a.shootRecoverMs / 1000) {
        setAi(e, 'recover');
        e.recoverTime = 0.05;
      }
      break;
  }
  return want;
}

/**
 * An archer on a generated floor: out of sight or out of range it comes after the hero through the
 * doorways; too close it backs straight away; otherwise it holds, drifting a little across the line.
 */
function floorArcher(world: World, e: EnemyState, target: PlayerState, dist: number, want: Intent): void {
  const a = archerNumbers(e);
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const d = Math.max(dist, 1e-3);
  if (dist > a.floorRange || !lineOfSight(world, e, target)) {
    const goal = floorGoal(world, e, target);
    const gx = goal.x - e.x;
    const gz = goal.z - e.z;
    const gd = Math.max(Math.hypot(gx, gz), 1e-3);
    want.x = gx / gd;
    want.z = gz / gd;
  } else if (dist < a.fleeDistance) {
    want.x = -dx / d;
    want.z = -dz / d;
  } else {
    // A drift that would take it over a drop turns the other way: drifting along the chasm's lip into
    // the wall's corner held a Slinger there for good, out of the henchmen's reach (7 Dec).
    // Each half of the drift alone, since a wall beside the lip can hold the whole step off the drop.
    const sx = (dz / d) * e.strafeDir * 0.6;
    const sz = (-dx / d) * e.strafeDir * 0.6;
    const drop = e.y - tuning.height.fallDepth;
    if (groundHeight(world, e.x + sx, e.z) < drop || groundHeight(world, e.x, e.z + sz) < drop) e.strafeDir = -e.strafeDir;
    want.x = (dz / d) * e.strafeDir * 0.25;
    want.z = (-dx / d) * e.strafeDir * 0.25;
  }
}

function fireEnemyArrow(state: SimState, e: EnemyState, target: PlayerState): void {
  const a = archerNumbers(e);
  const from = { x: e.x + Math.sin(e.yaw) * 0.4, y: e.y + 1.3, z: e.z + Math.cos(e.yaw) * 0.4 };
  const to = { x: e.tele.x, y: target.y + 1.1, z: e.tele.z };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  let vx = (dx / len) * a.arrowSpeed;
  let vy = (dy / len) * a.arrowSpeed;
  let vz = (dz / len) * a.arrowSpeed;
  let life = 2;
  // A Goblin Slinger's stone (E1i) is lobbed: `arrowSpeed` across the ground, and thrown up enough to
  // come down where the aim locked under the arrows' gravity and its own.
  // A Briar Spitter's seed pod (towns 6) is lobbed the same way.
  const stone = e.kind === 'slinger' || e.kind === 'nestSlinger' || e.kind === 'briarSpitter';
  if (stone) {
    const ground = Math.hypot(dx, dz) || 1;
    const t = ground / a.arrowSpeed;
    const g = tuning.rangedCombo.arrowGravity + tuning.slinger.lobGravity;
    vx = (dx / ground) * a.arrowSpeed;
    vz = (dz / ground) * a.arrowSpeed;
    vy = dy / t + 0.5 * g * t;
    life = t + 1;
  }
  state.projectiles.push({
    id: state.nextId++,
    // A Crypt Cultist's hex is a bolt, so it lands as magic (`projectiles.ts`) and is drawn violet.
    kind: e.kind === 'cultist' ? 'bolt' : 'arrow',
    owner: `e${e.id}`,
    x: from.x,
    y: from.y,
    z: from.z,
    vx,
    vy,
    vz,
    age: 0,
    life,
    stuck: false,
    charged: false,
    radius: 0,
    damage: hitDamage(e, a.damage),
    poise: 0,
    knockback: 0,
    heavy: false,
    pierce: 1,
    hitIds: [],
    slowTime: 0,
    resolved: false,
    targetId: -1,
    homingLeft: 0,
    crit: false,
    hostile: true,
    style: 'bow',
    chained: false,
    marks: false,
    comboed: false,
    ...(stone ? { stone: true as const } : {}),
  });
}

/** A heavy's numbers: the Cave Ogre's (E1i), the Mossback Treant's (towns 6) or the Bone Brute's. */
export function heavyNumbers(e: { kind: EnemyKind }): typeof tuning.brute {
  return e.kind === 'ogre' ? tuning.ogre : e.kind === 'mossbackTreant' ? tuning.mossbackTreant : tuning.brute;
}

function bruteBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  // A Wardstone (M1) is a heavy that only stands.
  if (e.kind === 'wardstone') return wardstoneBrain(state, world, e);
  if (e.kind === 'lootPile') return lootPileBrain(state, world, e);
  const b = heavyNumbers(e);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (!e.hasToken && e.cooldown <= 0 && sameLevel && tokenHolders(state) < tokenCap(state)) e.hasToken = true;
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const close = sameLevel && dist <= b.slamRange;
      if (!close || !e.hasToken) {
        // Without a token it still lumbers toward you, just not into slam range.
        const stop = e.hasToken ? 0 : tuning.grunt.holdDistance;
        if (!sameLevel || dist > stop) {
          want.x = gx / gd;
          want.z = gz / gd;
        }
      }
      e.yaw = turnToward(e.yaw, sameLevel ? toTarget : Math.atan2(gx, gz), b.turnRateDeg * DEG * edt);
      if (close && e.hasToken && Math.abs(wrapAngle(toTarget - e.yaw)) < 30 * DEG) {
        setAi(e, 'slamWindup');
        setSlamTele(e, b.slamOffset, b.slamRadius);
        telegraphed(state, e);
      }
      break;
    }
    case 'slamWindup':
      if (e.aiTime < (b.telegraphMs / 1000) * b.trackFrac) {
        e.yaw = turnToward(e.yaw, toTarget, b.turnRateDeg * DEG * edt);
        setSlamTele(e, b.slamOffset, b.slamRadius);
      }
      if (e.aiTime >= b.telegraphMs / 1000) {
        setAi(e, 'slam');
        slamLands(state, e, b.damage, b.knockbackDealt, false);
      }
      break;
    case 'slam':
      if (e.aiTime >= b.slamActiveMs / 1000) {
        setAi(e, 'recover');
        e.recoverTime = b.recoveryMs / 1000;
        e.tele.shape = 'none';
      }
      break;
  }
  return want;
}

/**
 * The Skeleton Shieldbearer (E1b, the shield role): walks in behind its shield, turning slowly, and
 * bashes a short line in front, a heavy that staggers whoever it meets. Its block is in damageEnemy.
 */
/** A shield's numbers: the Knight's, a Pot-lid Goblin's (E1i), or the Shieldbearer's. */
export function shieldNumbers(e: { kind: EnemyKind }): typeof tuning.shieldbearer {
  return e.kind === 'knight' || e.kind === 'banditCaptain' || e.kind === 'thornWarden' ? eliteNumbers(e) : e.kind === 'chieftain' ? tuning.chieftain : e.kind === 'potlid' ? tuning.potlid : e.kind === 'potlidCrew' ? tuning.potlidCrew : e.kind === 'banditGuard' ? tuning.banditGuard : e.kind === 'barkshield' ? tuning.barkshield : e.kind === 'barkElder' ? tuning.barkElder : tuning.shieldbearer;
}

function shieldBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const sb = shieldNumbers(e);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (!e.hasToken && e.cooldown <= 0 && sameLevel && tokenHolders(state) < tokenCap(state)) e.hasToken = true;
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      // Without a token it still walks its shield at you, holding where the grunts wait.
      const stop = e.hasToken ? sb.attackRange * 0.8 : tuning.grunt.holdDistance;
      if (!sameLevel || dist > stop) {
        want.x = gx / gd;
        want.z = gz / gd;
      }
      e.yaw = turnToward(e.yaw, sameLevel ? toTarget : Math.atan2(gx, gz), sb.turnRateDeg * DEG * edt);
      if (sameLevel && e.hasToken && dist <= sb.attackRange && Math.abs(wrapAngle(toTarget - e.yaw)) < 30 * DEG) {
        setAi(e, 'windup');
        e.attack = 'bash';
        e.tele = { shape: 'line', x: e.x + Math.sin(e.yaw) * sb.bashReach, z: e.z + Math.cos(e.yaw) * sb.bashReach, radius: sb.bashReach, yaw: e.yaw, arcDeg: 0 };
        telegraphed(state, e);
      }
      break;
    }
    case 'windup':
      e.yaw = turnToward(e.yaw, toTarget, sb.windupTurnRateDeg * DEG * edt);
      e.tele = { shape: 'line', x: e.x + Math.sin(e.yaw) * sb.bashReach, z: e.z + Math.cos(e.yaw) * sb.bashReach, radius: sb.bashReach, yaw: e.yaw, arcDeg: 0 };
      if (e.aiTime >= sb.telegraphMs / 1000) {
        setAi(e, 'slash1');
        e.tele.shape = 'none';
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const victims = heroesInCone(state, e.x, e.z, e.yaw, sb.bashReach, sb.bashArcDeg, e.y);
          for (const p of victims) hurtHero(state, p, { damage: hitDamage(e, sb.bashDamage), heavy: true, push: sb.bashPush, fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('blunt') });
        }
      }
      break;
    case 'slash1':
      // A step into the bash.
      want.x = Math.sin(e.yaw) * 0.8;
      want.z = Math.cos(e.yaw) * 0.8;
      if (e.aiTime >= sb.bashActiveMs / 1000) {
        setAi(e, 'recover');
        e.recoverTime = sb.recoveryMs / 1000;
      }
      break;
  }
  return want;
}

/** The Hound's line: from it, along where it faces, as far as the rush will run. */
/** A rush's numbers: the Hound's, the War Pig's (E1i), or the Barrow Knight's (E1f). */
function rushOf(e: EnemyState) {
  const k = eliteNumbers(e);
  if (e.kind === 'warPig') return tuning.warPig;
  if (e.kind === 'rats') return tuning.rats;
  if (e.kind === 'wolf') return tuning.wolf;
  if (e.kind === 'tuskedBoar') return tuning.tuskedBoar;
  if (e.kind === 'grubnose') return tuning.grubnose;
  if (e.kind === 'ironRing') return { ...tuning.hound, ...tuning.ironRing };
  return e.kind === 'knight' || e.kind === 'banditCaptain' || e.kind === 'thornWarden' ? { ...k, telegraphMs: k.chargeTelegraphMs } : tuning.hound;
}

/** A rush's wind-up: the turn between Grubnose's remounted charges (G3b) is shorter than the first. */
export function chargeWindupMs(e: EnemyState): number {
  if (e.kind === 'grubnose' && (e.attack === 'rush2' || e.attack === 'rush3')) return tuning.grubnose.rushTelegraphMs;
  return rushOf(e).telegraphMs;
}

/**
 * Remounted (G3b), the Pig's charges come in runs of three: the first and second, ended by a wall, a
 * hero or their line's end, turn at once onto the hero and wind up the next. The third ends as a War
 * Pig's charge does, a wall stunning it. False for anything else, which ends its rush as before.
 */
function nextRush(state: SimState, e: EnemyState, target: PlayerState): boolean {
  if (e.kind !== 'grubnose' || (e.attack !== 'rush1' && e.attack !== 'rush2')) return false;
  e.attack = e.attack === 'rush1' ? 'rush2' : 'rush3';
  e.yaw = Math.atan2(target.x - e.x, target.z - e.z);
  setAi(e, 'chargeWindup');
  setChargeTele(e);
  telegraphed(state, e);
  return true;
}

function setChargeTele(e: EnemyState): void {
  const l = rushOf(e).chargeLength;
  e.tele = { shape: 'line', x: e.x + Math.sin(e.yaw) * l, z: e.z + Math.cos(e.yaw) * l, radius: l, yaw: e.yaw, arcDeg: 0 };
}

/**
 * The Crypt Hound (E1c, the charger): keeps its distance, then winds up a yellow line at a hero and
 * rushes along it. The first hero it meets is knocked down; a wall it meets stuns it (a stagger cut to
 * `wallStunMs`), the punish window. It steers nothing during the rush: a sidestep after the line
 * locks makes it miss.
 */
function chargerBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const h = rushOf(e);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      // Close the distance to a rush's length, or back off from a hero too close to rush.
      if (!sameLevel || routed || dist > h.chargeRange * 0.8) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < h.chargeMinRange) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      } else {
        want.x = (-dz / Math.max(dist, 1e-3)) * e.strafeDir * 0.4;
        want.z = (dx / Math.max(dist, 1e-3)) * e.strafeDir * 0.4;
      }
      e.yaw = turnToward(e.yaw, routed || !sameLevel ? Math.atan2(gx, gz) : toTarget, h.turnRateDeg * DEG * edt);
      const inRange = sameLevel && !routed && dist <= h.chargeRange && dist >= h.chargeMinRange;
      if (inRange && !e.hasToken && e.cooldown <= 0 && tokenHolders(state) < tokenCap(state) && lineOfSight(world, e, target)) {
        e.hasToken = true;
        setAi(e, 'chargeWindup');
        e.attack = 'charge';
        setChargeTele(e);
        telegraphed(state, e);
      }
      break;
    }
    case 'chargeWindup': {
      const windupS = chargeWindupMs(e) / 1000;
      if (e.aiTime < windupS * h.trackFrac) e.yaw = turnToward(e.yaw, toTarget, h.turnRateDeg * DEG * edt);
      setChargeTele(e);
      if (e.aiTime >= windupS) {
        setAi(e, 'charge');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
      }
      break;
    }
    case 'charge': {
      // The rush moves the body itself, faster than steering allows, and stops at what it meets.
      const step = h.chargeSpeed * edt;
      const ux = Math.sin(e.yaw);
      const uz = Math.cos(e.yaw);
      const pos = { x: e.x + ux * step, z: e.z + uz * step };
      resolveCircle(pos, h.radius, e.y + 0.3, e.y + h.height, world.colliders);
      // A drop stops it as a wall does (the edge rule: an enemy's own rush never takes it over one; a War
      // Pig once charged into the chasm hall's drop and stood alive at its bottom, 7 Dec).
      const g = groundHeight(world, pos.x, pos.z);
      const blocked = g > e.y + tuning.combat.stepHeight || g < e.y - tuning.height.fallDepth;
      const moved = blocked ? 0 : (pos.x - e.x) * ux + (pos.z - e.z) * uz;
      e.vx = 0;
      e.vz = 0;
      if (!blocked) {
        e.x = pos.x;
        e.z = pos.z;
      }
      const hit = tuning.debug.passiveEnemies
        ? undefined
        : state.players.find((p) => Math.hypot(p.x - e.x, p.z - e.z) <= h.radius + tuning.movement.radius + 0.15 && Math.abs(p.y - e.y) < REACH_HEIGHT && !heroInvulnerable(p));
      if (hit) {
        hurtHero(state, hit, { damage: hitDamage(e, h.chargeDamage), heavy: true, push: h.chargePush, fromX: e.x - ux, fromZ: e.z - uz, enemyId: e.id, ...typed(e.kind === 'hound' || e.kind === 'rats' || e.kind === 'wolf' ? 'edge' : e.kind === 'tuskedBoar' ? 'pierce' : 'blunt'), ...(e.kind === 'grubnose' && e.attack !== 'rush3' ? { stopsOnGuard: true } : {}), charge: true });
        // Stopped dead on a guard (G1b), it stands staggered; otherwise it shakes off the blow.
        if ((e.ai as EnemyState['ai']) !== 'stagger' && !nextRush(state, e, target)) {
          e.tele.shape = 'none';
          setAi(e, 'recover');
          e.recoverTime = h.recoveryMs / 1000;
        }
      } else if (moved < step * 0.5) {
        if (nextRush(state, e, target)) break;
        // A wall: stunned, the stagger's window cut to wallStunMs.
        e.tele.shape = 'none';
        e.hasToken = false;
        e.poise = 0;
        e.ai = 'stagger';
        e.aiTime = (tuning.combat.staggerMs - h.wallStunMs) / 1000;
        state.events.push({ kind: 'stagger', enemyId: e.id, x: e.x, z: e.z });
      } else if (e.aiTime * h.chargeSpeed >= h.chargeLength) {
        if (nextRush(state, e, target)) break;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = h.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

/**
 * The Bone Priest (E1e, the leader): keeps `keepDistance` from the nearest hero, behind its pack, and
 * every `raiseEveryMs` chants over the nearest fallen skeleton in reach, a violet circle on the remains
 * for `chantMs`, after which they stand at `raiseHp`. A stagger breaks the chant.
 */
/** A goblin in a war cry's ring (E1i): standing, of the pack, within `range` of the crier. */
function inCryRing(e: EnemyState, o: EnemyState, range: number): boolean {
  return o.ai !== 'dead' && GOBLINS.has(o.kind) && Math.hypot(o.x - e.x, o.z - e.z) <= range;
}

function packInReach(state: SimState, e: EnemyState, range: number): boolean {
  return state.enemies.some((o) => o !== e && inCryRing(e, o, range));
}

/** The breath before a war cry: a ring at the crier's feet out to its reach. */
function drawBreath(state: SimState, e: EnemyState, range: number): void {
  setAi(e, 'chant');
  e.tele = { shape: 'circle', x: e.x, z: e.z, radius: range, yaw: 0, arcDeg: 360 };
  telegraphed(state, e);
}

/** The cry: every goblin in the ring, the crier included, quickened for `packLeader.quickMs`. */
function warCry(state: SimState, e: EnemyState, range: number): void {
  let quickened = 0;
  for (const o of state.enemies) {
    if (!inCryRing(e, o, range)) continue;
    o.quickUntil = state.time + tuning.packLeader.quickMs / 1000;
    quickened++;
  }
  state.events.push({ kind: 'warCry', enemyId: e.id, x: e.x, z: e.z, radius: range, quickened });
  e.tele.shape = 'none';
}

/**
 * The Goblin Chieftain (E1i): a Shieldbearer that, with a goblin in reach and its cry ready, stops
 * behind its lid, still turning to keep it to the front, and cries the Pack Leader's war cry.
 */
function chieftainBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const c = tuning.chieftain;
  if (e.ai === 'chant') {
    e.tele.x = e.x;
    e.tele.z = e.z;
    if (target) e.yaw = turnToward(e.yaw, Math.atan2(target.x - e.x, target.z - e.z), c.windupTurnRateDeg * DEG * edt);
    if (e.aiTime >= c.cryMs / 1000) {
      warCry(state, e, c.cryRange);
      setAi(e, 'recover');
      e.recoverTime = c.cryRecoveryMs / 1000;
    }
    return { x: 0, z: 0 };
  }
  if (e.ai === 'chase' && target && (e.cryAt ?? -1) <= state.time && packInReach(state, e, c.cryRange)) {
    // A broken cry waits as long as one that landed.
    e.cryAt = state.time + c.cryEveryMs / 1000;
    drawBreath(state, e, c.cryRange);
    return { x: 0, z: 0 };
  }
  return shieldBrain(state, world, e, target, edt);
}

/**
 * The Goblin Pack Leader (E1i): keeps behind its pack as the Priest does, and with a packmate in reach
 * draws breath (a ring at its feet, `cryRange` wide) and cries, quickening every goblin in the ring.
 */
function packLeaderBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const pl = tuning.packLeader;
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (routed || dist > pl.keepDistance + 2) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < pl.keepDistance) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      }
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), pl.turnRateDeg * DEG * edt);
      if (e.cooldown > 0 || !packInReach(state, e, pl.cryRange)) break;
      drawBreath(state, e, pl.cryRange);
      break;
    }
    case 'chant': {
      e.tele.x = e.x;
      e.tele.z = e.z;
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), pl.turnRateDeg * DEG * edt);
      if (e.aiTime >= pl.cryMs / 1000) {
        warCry(state, e, pl.cryRange);
        setAi(e, 'recover');
        e.recoverTime = pl.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

/** One of the road's band in a hornblower's ring (towns 3): standing, of the band, within `range` of it. */
function inRallyRing(e: EnemyState, o: EnemyState, range: number): boolean {
  return o !== e && o.ai !== 'dead' && ROAD_BAND.has(o.kind) && Math.hypot(o.x - e.x, o.z - e.z) <= range;
}

/** The blast: every one of the band in the ring rallied for `hornblower.rallyMs` and steadied. */
function blowRally(state: SimState, e: EnemyState): void {
  const h = tuning.hornblower;
  let rallied = 0;
  for (const o of state.enemies) {
    if (!inRallyRing(e, o, h.rallyRange)) continue;
    o.rallyUntil = state.time + h.rallyMs / 1000;
    o.poise = enemyStats(o.kind).maxPoise;
    rallied++;
  }
  state.events.push({ kind: 'rally', enemyId: e.id, x: e.x, z: e.z, radius: h.rallyRange, rallied });
  e.tele.shape = 'none';
}

/**
 * A bandit hornblower (towns 3, the road's leader): keeps behind its band as the Priest does, and with
 * one of them in reach draws breath (a ring at its feet) and blows, rallying the band in the ring. It
 * raises nothing and strikes nothing; a hit breaks the blast (`breakChannel`).
 */
function hornBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const h = tuning.hornblower;
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (routed || dist > h.keepDistance + 2) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < h.keepDistance) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      }
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), h.turnRateDeg * DEG * edt);
      if (e.cooldown > 0 || !state.enemies.some((o) => inRallyRing(e, o, h.rallyRange))) break;
      setAi(e, 'chant');
      e.tele = { shape: 'circle', x: e.x, z: e.z, radius: h.rallyRange, yaw: 0, arcDeg: 360 };
      telegraphed(state, e);
      break;
    }
    case 'chant': {
      e.tele.x = e.x;
      e.tele.z = e.z;
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), h.turnRateDeg * DEG * edt);
      if (e.aiTime >= h.hornMs / 1000) {
        blowRally(state, e);
        setAi(e, 'recover');
        e.recoverTime = h.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

/** One of the Ruins' folk a Grove Speaker can mend (towns 6): standing, of the Ruins, wounded below `mendBelow`, within `range`, not itself. */
function mendable(e: EnemyState, o: EnemyState, range: number): boolean {
  const g = tuning.groveSpeaker;
  return o !== e && o.ai !== 'dead' && o.ai !== 'spawn' && RUIN_FOLK.has(o.kind) && o.hp < o.maxHp * g.mendBelow && Math.hypot(o.x - e.x, o.z - e.z) <= range;
}

/** The most wounded folk a Grove Speaker can mend (by share of health; the nearer on a tie), or none. */
function mostWounded(state: SimState, e: EnemyState, range: number): EnemyState | undefined {
  let best: EnemyState | undefined;
  for (const o of state.enemies) {
    if (!mendable(e, o, range)) continue;
    const share = o.hp / o.maxHp;
    const bestShare = best ? best.hp / best.maxHp : Infinity;
    if (share < bestShare - 1e-9 || (Math.abs(share - bestShare) <= 1e-9 && best && Math.hypot(o.x - e.x, o.z - e.z) < Math.hypot(best.x - e.x, best.z - e.z))) best = o;
  }
  return best;
}

/**
 * A Grove Speaker (towns 6, the Druid Ruins' leader; Michael's A, 14 Dec): keeps behind its folk as the
 * Priest does, and with one of them wounded in reach channels over the most wounded (a circle under it
 * that follows it) and mends it `mendFraction` of its health. The ally walking out of reach, or
 * falling, ends the channel; any hit breaks it (`breakChannel`). It strikes nothing.
 */
function speakerBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const g = tuning.groveSpeaker;
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (routed || dist > g.keepDistance + 2) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < g.keepDistance) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      }
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), g.turnRateDeg * DEG * edt);
      if (e.cooldown > 0) break;
      const ally = mostWounded(state, e, g.mendRange);
      if (!ally) break;
      setAi(e, 'chant');
      e.raiseId = ally.id;
      e.tele = { shape: 'circle', x: ally.x, z: ally.z, radius: 1.2, yaw: 0, arcDeg: 360 };
      telegraphed(state, e);
      break;
    }
    case 'chant': {
      const ally = state.enemies.find((o) => o.id === e.raiseId);
      // A little slack past the reach it chose by, so an ally stepping about is not dropped at once.
      if (!ally || ally.ai === 'dead' || Math.hypot(ally.x - e.x, ally.z - e.z) > g.mendRange + 2) {
        e.tele.shape = 'none';
        e.raiseId = undefined;
        setAi(e, 'chase');
        break;
      }
      e.tele.x = ally.x;
      e.tele.z = ally.z;
      e.yaw = turnToward(e.yaw, Math.atan2(ally.x - e.x, ally.z - e.z), g.turnRateDeg * DEG * edt);
      if (e.aiTime >= g.mendMs / 1000) {
        const before = ally.hp;
        ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * g.mendFraction);
        state.events.push({ kind: 'mended', enemyId: e.id, targetId: ally.id, x: ally.x, z: ally.z, amount: ally.hp - before });
        e.tele.shape = 'none';
        e.raiseId = undefined;
        setAi(e, 'recover');
        e.recoverTime = g.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

function leaderBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  if (e.kind === 'packLeader') return packLeaderBrain(state, world, e, target, edt);
  if (e.kind === 'hornblower') return hornBrain(state, world, e, target, edt);
  if (e.kind === 'groveSpeaker') return speakerBrain(state, world, e, target, edt);
  // A Grave Cantor (W1) is a Priest with its own numbers.
  const pr = e.kind === 'cantor' ? tuning.cantor : tuning.priest;
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (routed || dist > pr.keepDistance + 2) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < pr.keepDistance) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      }
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), pr.turnRateDeg * DEG * edt);
      if (e.cooldown > 0) break;
      let best: EnemyState | undefined;
      for (const o of state.enemies) {
        if (o.aiTime < 0.5 || !raisable(state, o)) continue;
        const d = Math.hypot(o.x - e.x, o.z - e.z);
        if (d <= pr.raiseRange && (!best || d < Math.hypot(best.x - e.x, best.z - e.z))) best = o;
      }
      if (best) {
        setAi(e, 'chant');
        e.raiseId = best.id;
        e.tele = { shape: 'circle', x: best.x, z: best.z, radius: 1.2, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
      }
      break;
    }
    case 'chant': {
      const remains = state.enemies.find((o) => o.id === e.raiseId);
      if (!remains || remains.ai !== 'dead') {
        e.tele.shape = 'none';
        e.raiseId = undefined;
        setAi(e, 'chase');
        break;
      }
      e.yaw = turnToward(e.yaw, Math.atan2(remains.x - e.x, remains.z - e.z), pr.turnRateDeg * DEG * edt);
      if (e.aiTime >= pr.chantMs / 1000) {
        remains.risen = true;
        remains.hp = remains.maxHp * pr.raiseHp;
        remains.poise = enemyStats(remains.kind).maxPoise;
        remains.hasToken = false;
        remains.frozen = 0;
        remains.bleedTicks = 0;
        delete remains.venom;
        delete remains.hex;
        setAi(remains, 'spawn');
        state.events.push({ kind: 'enemyRose', enemyId: remains.id, x: remains.x, z: remains.z });
        e.tele.shape = 'none';
        e.raiseId = undefined;
        setAi(e, 'recover');
        e.recoverTime = pr.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

/**
 * The Barrow Knight (E1f, the elite): from far off it rushes as a Hound does, behind its shield; close
 * in it fights as a Shieldbearer, bash and all.
 */
function eliteBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  if (e.kind === 'chieftain') return chieftainBrain(state, world, e, target, edt);
  if (e.ai === 'chargeWindup' || e.ai === 'charge') return chargerBrain(state, world, e, target, edt);
  if (e.ai === 'chase' && target) {
    const k = eliteNumbers(e);
    const dist = Math.hypot(target.x - e.x, target.z - e.z);
    if (dist >= k.chargeMinRange && dist <= k.chargeRange) {
      // Ask the rush first; if it does not start, the shield's step stands and its turn alone counts.
      const yaw = e.yaw;
      const want = chargerBrain(state, world, e, target, edt);
      if ((e.ai as EnemyAi) === 'chargeWindup') return want;
      e.yaw = yaw;
    }
  }
  return shieldBrain(state, world, e, target, edt);
}

function setSlamTele(e: EnemyState, offset: number, radius: number): void {
  e.tele = { shape: 'circle', x: e.x + Math.sin(e.yaw) * offset, z: e.z + Math.cos(e.yaw) * offset, radius, yaw: e.yaw, arcDeg: 360 };
}

function slamLands(state: SimState, e: EnemyState, damage: number, push: number, boss: boolean): void {
  const t = e.tele;
  state.events.push({ kind: 'enemySlam', enemyId: e.id, x: t.x, z: t.z, radius: t.radius, boss });
  if (tuning.debug.passiveEnemies) return;
  shove(state, e, heroesInCircle(state, t.x, t.z, t.radius, e.y), t.x, t.z, damage, push, 'blunt');
}

/** The Warden's pace in its phase (E1g's three: phase 2 adds the dead, phase 3 the speed). */
export function wardenPace(e: EnemyState): { teleScale: number; speed: number; cooldownMs: number } {
  const w = tuning.warden;
  if (e.phase >= 3) return { teleScale: w.phase3TelegraphScale, speed: w.phase3SpeedScale, cooldownMs: w.phase3CooldownMs };
  return { teleScale: 1, speed: 1, cooldownMs: w.cooldownMs };
}

/**
 * E1g's second phase: skeletons rise from the hall's edges, evenly round the Warden, each as far out
 * as `raiseRadius` allows before a wall (and in sight of the Warden, so never in the next room).
 */
function raiseFromEdges(state: SimState, world: World, e: EnemyState, n: number, kind: EnemyKind = 'grunt', radius = tuning.warden.raiseRadius, turn = 0): EnemyState[] {
  const r = enemyStats(kind).radius;
  const raised: EnemyState[] = [];
  const start = Math.atan2(-e.x, -e.z) + turn;
  for (let i = 0; i < n; i++) {
    const a = start + (i / Math.max(1, n)) * Math.PI * 2;
    const ux = Math.sin(a);
    const uz = Math.cos(a);
    const from = { x: e.x, y: e.y + 1.3, z: e.z };
    const clear = sphereCast(from, { x: ux, y: 0, z: uz }, radius, r, world.colliders, (c) => c.blocksMovement);
    let d = Math.min(radius, clear - r - 0.3);
    while (d > 2.5 && !isOpen(world, e.x + ux * d, e.z + uz * d, r, false)) d -= 0.5;
    if (d <= 2.5) d = 3.2;
    const g = createEnemy(state, world, kind, e.x + ux * d, e.z + uz * d, a + Math.PI);
    state.events.push({ kind: 'enemyRose', enemyId: g.id, x: g.x, z: g.z });
    raised.push(g);
  }
  return raised;
}

/**
 * W1's phase 2 (Michael's A, 17 Nov): adds weak to a style instead of the raised dead, one fewer than
 * the heroes and at least one (`masonAdds`'s count): the Guard first, the Cantor at the back, then a
 * Skirmisher off to the side.
 */
export const WARDEN_ADDS: readonly EnemyKind[] = ['mortarGuard', 'cantor', 'skirmisher'];

function raiseWardenAdds(state: SimState, world: World, e: EnemyState): void {
  const n = Math.min(masonAdds(state, tuning.warden.adds), WARDEN_ADDS.length);
  for (let i = 0; i < n; i++) {
    const kind = WARDEN_ADDS[i];
    // The Guard rises near the Warden; the Cantor across the hall from it; the Skirmisher to one side.
    raiseFromEdges(state, world, e, 1, kind, kind === 'mortarGuard' ? Math.min(4, tuning.warden.raiseRadius) : tuning.warden.raiseRadius, [0, Math.PI, Math.PI / 2][i] ?? 0);
  }
}

function wardenBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const w = tuning.warden;
  const want: Intent = { x: 0, z: 0 };
  const { teleScale, speed } = wardenPace(e);
  if (e.ai === 'roar') {
    if (e.aiTime >= w.roarMs / 1000) {
      // E1g: the first roar raises adds weak to a style round the hall (W1); the second only quickens it.
      if (e.phase === 1) raiseWardenAdds(state, world, e);
      e.phase = Math.min(3, e.phase + 1);
      e.summoned = true;
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return want;
  }
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const at = e.phase === 1 ? w.phase2At : e.phase === 2 ? w.phase3At : -1;
      if (e.hp <= e.maxHp * at) {
        setAi(e, 'roar');
        e.tele.shape = 'none';
        delete e.chain;
        state.events.push({ kind: 'roar', enemyId: e.id, phase: e.phase + 1 });
        break;
      }
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      if (dist > w.sweepRange - 0.8) {
        want.x = (gx / gd) * speed;
        want.z = (gz / gd) * speed;
      }
      e.yaw = turnToward(e.yaw, toTarget, w.turnRateDeg * DEG * edt * speed);
      if (e.cooldown > 0) break;
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (sameLevel && dist <= w.sweepRange && Math.abs(wrapAngle(toTarget - e.yaw)) < 40 * DEG) {
        e.attack = nextRandom(state) < 0.55 ? 'sweep' : 'slam';
        // Phase 3 (E1g): some slams roll on toward the hero, a circle at a time.
        delete e.chain;
        if (e.attack === 'slam' && e.phase >= 3 && nextRandom(state) < w.chainChance) {
          e.attack = 'chainSlam';
          e.chain = 0;
        }
        if (e.attack === 'sweep') {
          setAi(e, 'sweepWindup');
          e.tele = { shape: 'cone', x: e.x, z: e.z, radius: w.sweepRadius, yaw: e.yaw, arcDeg: w.sweepArcDeg };
        } else {
          setAi(e, 'slamWindup');
          setSlamTele(e, w.slamOffset, w.slamRadius);
        }
        telegraphed(state, e);
      } else if (dist >= w.farSlamDistance) {
        // Too far: pound the ground where the hero stands.
        e.attack = 'farSlam';
        setAi(e, 'slamWindup');
        const reach = Math.min(dist, w.farSlamMaxRange);
        e.tele = { shape: 'circle', x: e.x + (dx / dist) * reach, z: e.z + (dz / dist) * reach, radius: w.slamRadius, yaw: toTarget, arcDeg: 360 };
        telegraphed(state, e);
      }
      break;
    }
    case 'sweepWindup':
      if (e.aiTime < (w.sweepTelegraphMs / 1000) * teleScale * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, w.turnRateDeg * DEG * edt);
        e.tele.x = e.x;
        e.tele.z = e.z;
        e.tele.yaw = e.yaw;
      }
      if (e.aiTime >= (w.sweepTelegraphMs / 1000) * teleScale) {
        setAi(e, 'sweep');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const t = e.tele;
          shove(state, e, heroesInCone(state, t.x, t.z, t.yaw, t.radius, t.arcDeg, e.y), e.x, e.z, w.sweepDamage, w.knockbackDealt, 'edge');
        }
      }
      break;
    case 'sweep':
      if (e.aiTime >= w.sweepActiveMs / 1000) {
        setAi(e, 'recover');
        e.recoverTime = w.sweepRecoveryMs / 1000;
        e.tele.shape = 'none';
      }
      break;
    case 'slamWindup':
      if ((e.attack === 'slam' || (e.attack === 'chainSlam' && !e.chain)) && e.aiTime < (w.slamTelegraphMs / 1000) * teleScale * 0.4) {
        e.yaw = turnToward(e.yaw, toTarget, w.turnRateDeg * DEG * edt);
        setSlamTele(e, w.slamOffset, w.slamRadius);
      }
      // A rolling slam's later circles are locked to the first's line and come quicker.
      if (e.aiTime >= (e.chain ? w.chainTelegraphMs : w.slamTelegraphMs * teleScale) / 1000) {
        setAi(e, 'slam');
        slamLands(state, e, w.rulesSlamDamage, w.knockbackDealt, true);
      }
      break;
    case 'slam':
      if (e.aiTime >= w.slamActiveMs / 1000) {
        if (e.attack === 'chainSlam' && (e.chain ?? 0) + 1 < Math.round(w.chainSlams)) {
          e.chain = (e.chain ?? 0) + 1;
          e.tele.x += Math.sin(e.yaw) * w.chainStepM;
          e.tele.z += Math.cos(e.yaw) * w.chainStepM;
          setAi(e, 'slamWindup');
          telegraphed(state, e);
          break;
        }
        delete e.chain;
        setAi(e, 'recover');
        e.recoverTime = w.slamRecoveryMs / 1000;
        e.tele.shape = 'none';
      }
      break;
  }
  return want;
}

function setStringTele(e: EnemyState): void {
  const k = tuning.king;
  e.tele = { shape: 'cone', x: e.x, z: e.z, radius: k.stringReach, yaw: e.yaw, arcDeg: k.stringArcDeg };
}

/** The crown's line: from the King, where he faces, as far as a wall lets it fly (at most `crownRange`). */
function setCrownTele(world: World, e: EnemyState): void {
  const k = tuning.king;
  const ux = Math.sin(e.yaw);
  const uz = Math.cos(e.yaw);
  const clear = sphereCast({ x: e.x, y: e.y + 1.3, z: e.z }, { x: ux, y: 0, z: uz }, k.crownRange, k.crownRadius * 0.5, world.colliders, (c) => c.blocksMovement);
  const l = Math.max(1, Math.min(k.crownRange, clear));
  e.tele = { shape: 'line', x: e.x + ux * l, z: e.z + uz * l, radius: l, yaw: e.yaw, arcDeg: 0 };
}

/** The King's pace (G4b): phase 3 winds up quicker, moves faster and waits less. */
export function kingPace(e: EnemyState): { teleScale: number; speed: number; cooldownMs: number } {
  const k = tuning.king;
  if (e.phase >= 3) return { teleScale: k.phase3TelegraphScale, speed: k.phase3SpeedScale, cooldownMs: k.phase3CooldownMs };
  return { teleScale: 1, speed: 1, cooldownMs: k.cooldownMs };
}

/** Where the King's crown is now, along the line it was thrown down. */
export function crownAt(e: EnemyState): { x: number; z: number } | null {
  if (!e.crown) return null;
  return { x: e.x + Math.sin(e.tele.yaw) * e.crown.d, z: e.z + Math.cos(e.tele.yaw) * e.crown.d };
}

/**
 * The Hollow King (G4b; Michael's A, 4 Nov), phase 1: up close a three-step sword string, each step a
 * red cone that turns with the hero for the first half of its wind-up; at range his crown, thrown down
 * a yellow line that stops at a wall, out and back, striking each hero it passes once a way. He stands
 * where he threw it until it is back in his hand: the punish window for a hero who stepped aside.
 */
function kingBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const k = tuning.king;
  const want: Intent = { x: 0, z: 0 };
  // A crown in flight is lost to a stagger, and circles cast fade; the crown is back on his head when he gets up.
  if (e.crown && e.ai !== 'charge') delete e.crown;
  if (e.circles && e.ai !== 'chant') delete e.circles;
  const { teleScale, speed } = kingPace(e);
  if (e.ai === 'roar') {
    if (e.aiTime >= k.roarMs / 1000) {
      // Phase 2's roar raises his knights round the hall; phase 3's dims it and quickens him.
      if (e.phase === 1) raiseFromEdges(state, world, e, Math.round(k.knights), 'knight', k.raiseRadius);
      // K1: and a Crownbearer, between the Knights, for the archer.
      if (e.phase === 1 && k.crownbearers > 0) raiseFromEdges(state, world, e, Math.round(k.crownbearers), 'crownbearer', k.raiseRadius, Math.PI / 2);
      e.phase = Math.min(3, e.phase + 1);
      e.summoned = true;
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return want;
  }
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const at = e.phase === 1 ? k.phase2At : e.phase === 2 ? k.phase3At : -1;
      if (e.hp <= e.maxHp * at) {
        setAi(e, 'roar');
        e.tele.shape = 'none';
        delete e.chain;
        state.events.push({ kind: 'roar', enemyId: e.id, phase: e.phase + 1, king: true });
        break;
      }
      if (dist > k.stringRange - 0.6) {
        want.x = (gx / gd) * speed;
        want.z = (gz / gd) * speed;
      }
      e.yaw = turnToward(e.yaw, toTarget, k.turnRateDeg * DEG * edt * speed);
      if (e.cooldown > 0) break;
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      const facing = Math.abs(wrapAngle(toTarget - e.yaw)) < 40 * DEG;
      const standing = state.players.filter((p) => p.mode !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) <= k.circlesRange && Math.abs(p.y - e.y) < LEVEL_GAP);
      if (e.phase >= 2 && standing.length > 0 && nextRandom(state) < k.circlesChance) {
        // Phase 2 on (G4b): a violet circle under every hero at once, so the party must all move.
        e.attack = 'circles';
        delete e.chain;
        e.circles = standing.map((p) => ({ x: p.x, z: p.z }));
        setAi(e, 'chant');
        e.tele = { shape: 'circle', x: e.circles[0].x, z: e.circles[0].z, radius: k.circlesRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
      } else if (e.phase >= 3 && sameLevel && dist <= k.sweepRadius && nextRandom(state) < k.sweepChance) {
        // Phase 3: the crown swept round him at arm's length, a wide yellow arc.
        e.attack = 'crownSweep';
        delete e.chain;
        setAi(e, 'sweepWindup');
        e.tele = { shape: 'cone', x: e.x, z: e.z, radius: k.sweepRadius, yaw: e.yaw, arcDeg: k.sweepArcDeg };
        telegraphed(state, e);
      } else if (sameLevel && facing && dist <= k.stringRange) {
        e.attack = 'string';
        e.chain = 0;
        setAi(e, 'windup');
        setStringTele(e);
        telegraphed(state, e);
      } else if (sameLevel && facing && dist >= k.crownMinRange && dist <= k.crownRange && lineOfSight(world, e, target)) {
        e.attack = 'crown';
        delete e.chain;
        setAi(e, 'chargeWindup');
        setCrownTele(world, e);
        telegraphed(state, e);
      }
      break;
    }
    case 'windup': {
      const ms = (e.chain ? k.stringNextMs : k.stringTelegraphMs) * teleScale;
      if (e.aiTime < (ms / 1000) * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, k.turnRateDeg * DEG * edt);
        setStringTele(e);
      }
      if (e.aiTime >= ms / 1000) {
        setAi(e, 'slash1');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const t = e.tele;
          for (const p of heroesInCone(state, t.x, t.z, t.yaw, t.radius, t.arcDeg, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, k.stringDamage), push: k.knockbackDealt, fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('edge') });
          }
        }
      }
      break;
    }
    case 'slash1':
      // A step into each cut.
      want.x = Math.sin(e.yaw) * 0.5;
      want.z = Math.cos(e.yaw) * 0.5;
      if (e.aiTime >= k.stringActiveMs / 1000) {
        if ((e.chain ?? 0) + 1 < Math.round(k.stringSteps)) {
          e.chain = (e.chain ?? 0) + 1;
          setAi(e, 'windup');
          setStringTele(e);
          telegraphed(state, e);
          break;
        }
        delete e.chain;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = k.stringRecoveryMs / 1000;
      }
      break;
    case 'chargeWindup':
      if (e.aiTime < (k.crownTelegraphMs / 1000) * teleScale * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, k.turnRateDeg * DEG * edt);
        setCrownTele(world, e);
      }
      if (e.aiTime >= (k.crownTelegraphMs / 1000) * teleScale) {
        setAi(e, 'charge');
        e.crown = { d: 0, length: e.tele.radius, back: false, struck: [] };
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
      }
      break;
    case 'charge': {
      const c = e.crown!;
      const step = k.crownSpeed * edt;
      if (!c.back) {
        c.d = Math.min(c.length, c.d + step);
        if (c.d >= c.length) {
          c.back = true;
          c.struck = [];
        }
      } else c.d = Math.max(0, c.d - step);
      const at = crownAt(e)!;
      if (!tuning.debug.passiveEnemies) {
        for (const p of heroesInCircle(state, at.x, at.z, k.crownRadius, e.y)) {
          if (c.struck.includes(p.id)) continue;
          c.struck.push(p.id);
          // K1: marked as the crown, which the Crown-catcher Buckler sends back.
          hurtHero(state, p, { damage: hitDamage(e, k.crownDamage), push: k.crownPush, fromX: at.x - Math.sin(e.tele.yaw), fromZ: at.z - Math.cos(e.tele.yaw), enemyId: e.id, ...typed('pierce'), crown: true });
        }
      }
      if (c.back && c.d <= 0) {
        delete e.crown;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        // K1: a Crownbearer channelling puts it back in his hand ready to throw, no rest and no cooldown.
        const ready = crownbearerChanting(state);
        e.recoverTime = ready ? 0 : k.crownRecoveryMs / 1000;
      }
      break;
    }
    case 'chant': {
      // The circles stay where they were cast; they land after the channel and the lag grace, as a
      // Wraith's does, so a step out that was on time on the player's screen counts.
      if (e.aiTime >= k.circlesChannelMs / 1000 + tuning.coop.lagGraceMs / 1000) {
        for (const c of e.circles ?? []) {
          let caught = 0;
          for (const p of state.players) {
            if (tuning.debug.passiveEnemies || p.mode === 'down' || Math.hypot(p.x - c.x, p.z - c.z) > k.circlesRadius) continue;
            if (heroInvulnerable(p) || clearsLow(p, e.y)) continue;
            hurtHero(state, p, { damage: hitDamage(e, k.circlesDamage), fromX: c.x, fromZ: c.z, enemyId: e.id, late: true, ...typed('magic') });
            chillHero(state, p);
            caught++;
          }
          state.events.push({ kind: 'circleLanded', enemyId: e.id, x: c.x, z: c.z, caught });
        }
        delete e.circles;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = k.circlesRecoveryMs / 1000;
      }
      break;
    }
    case 'sweepWindup':
      if (e.aiTime < (k.sweepTelegraphMs / 1000) * teleScale * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, k.turnRateDeg * DEG * edt);
        e.tele.x = e.x;
        e.tele.z = e.z;
        e.tele.yaw = e.yaw;
      }
      if (e.aiTime >= (k.sweepTelegraphMs / 1000) * teleScale) {
        setAi(e, 'sweep');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const t = e.tele;
          for (const p of heroesInCone(state, t.x, t.z, t.yaw, t.radius, t.arcDeg, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, k.sweepDamage), push: k.knockbackDealt, fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('edge') });
          }
        }
      }
      break;
    case 'sweep':
      if (e.aiTime >= k.sweepActiveMs / 1000) {
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = k.sweepRecoveryMs / 1000;
      }
      break;
  }
  return want;
}

/**
 * The Silver Ring (H2; `docs/bosses.md` 2.1): keeps its distance from the party as a Wraith does, in
 * sight of its hand, and channels a violet ward on it for `wardMs`: while it chants, the hand takes
 * `gravehand.wardTaken` of every hit. Any hit that lands on the ring breaks the channel (`breakChannel`),
 * and its ward turns a spell aside (B5), so the archer's arrow is the answer.
 */
function wardBrain(state: SimState, _world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const r = tuning.silverRing;
  const want: Intent = { x: 0, z: 0 };
  const hand = state.enemies.find((o) => o.kind === 'gravehand' && o.ai !== 'dead');
  if (!hand) {
    if (e.ai === 'chant') {
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = 0.3;
    }
    return want;
  }
  if (target) {
    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const dist = Math.max(Math.hypot(dx, dz), 1e-3);
    if (dist < r.keepDistance) {
      want.x = -dx / dist;
      want.z = -dz / dist;
    }
  }
  e.yaw = turnToward(e.yaw, Math.atan2(hand.x - e.x, hand.z - e.z), r.turnRateDeg * DEG * edt);
  switch (e.ai) {
    case 'chase':
      if (e.cooldown > 0) break;
      setAi(e, 'chant');
      e.tele = { shape: 'circle', x: hand.x, z: hand.z, radius: enemyStats('gravehand').radius + 0.6, yaw: 0, arcDeg: 360 };
      telegraphed(state, e);
      break;
    case 'chant':
      // The ward rides on the hand wherever it drifts.
      e.tele.x = hand.x;
      e.tele.z = hand.z;
      if (e.aiTime >= r.wardMs / 1000) {
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = 0.4;
      }
      break;
  }
  return want;
}

const RING_KINDS = ['ironRing', 'silverRing', 'boneRing'] as const;

/** The rings a hand twists off (H2): one a hero standing, Iron, then Silver, then Bone. */
export function ringsFor(state: SimState): EnemyKind[] {
  const heroes = state.players.filter((p) => !p.henchman && !p.summon).length;
  return RING_KINDS.slice(0, Math.max(1, Math.min(3, heroes)));
}

/** The Gravehand's flick (H1): one bone shard along `yaw`, from its fingers at the height it floats. */
function fireShard(state: SimState, e: EnemyState, yaw: number, targetY: number): void {
  const g = tuning.gravehand;
  const from = { x: e.x + Math.sin(yaw) * 0.6, y: e.y + gravehandLift(e), z: e.z + Math.cos(yaw) * 0.6 };
  const reach = Math.max(1, e.tele.radius);
  const dy = targetY + 1.1 - from.y;
  const len = Math.hypot(reach, dy);
  state.projectiles.push({
    id: state.nextId++,
    kind: 'arrow',
    owner: `e${e.id}`,
    x: from.x,
    y: from.y,
    z: from.z,
    vx: Math.sin(yaw) * (reach / len) * g.flickSpeed,
    vy: (dy / len) * g.flickSpeed,
    vz: Math.cos(yaw) * (reach / len) * g.flickSpeed,
    age: 0,
    life: g.flickRange / g.flickSpeed + 0.3,
    stuck: false,
    charged: false,
    radius: 0,
    damage: hitDamage(e, g.flickDamage),
    poise: 0,
    knockback: 0,
    heavy: false,
    pierce: 1,
    hitIds: [],
    slowTime: 0,
    resolved: false,
    targetId: -1,
    homingLeft: 0,
    crit: false,
    hostile: true,
    style: 'bow',
    chained: false,
    marks: false,
    comboed: false,
    // Clenched (H3), its flick shatters: each shard splits in two where it lands.
    ...(e.phase >= 3 ? { shatters: true as const } : {}),
  });
}

/**
 * The Gravehand (H1; `docs/bosses.md` 2.1), phase 1: a bone hand floating over the hall, drifting after
 * its hero. Close in it slams its palm flat on a circle that follows the hero for half the wind-up and
 * then locks (blunt, the orange rim: a jump does not clear it), and rests there `slamRestMs`; or lies
 * on its side and sweeps a low cone along the floor (blunt, blockable, jumped). At range it flicks a
 * fan of bone shards. Its rings and the grab (H2) and the clench (H3) come next.
 */
function gravehandBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const g = tuning.gravehand;
  const want: Intent = { x: 0, z: 0 };
  if (e.ai === 'roar') {
    if (e.aiTime >= g.roarMs / 1000) {
      // Phase 2 (H2): its rings twist off and fall round it, one a hero, each weak to one style.
      // Phase 3 (H3): a ring kind the party left standing rises once more.
      const rings = e.phase === 1 ? ringsFor(state) : RING_KINDS.filter((k) => state.enemies.some((o) => o.kind === k && o.ai !== 'dead'));
      rings.forEach((kind, i) => raiseFromEdges(state, world, e, 1, kind, g.ringRadius, (i / Math.max(1, rings.length)) * Math.PI * 2));
      e.phase += 1;
      e.summoned = true;
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return want;
  }
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      // A grip left from before a stagger or a freeze lets go now.
      if (e.grip) releaseGrip(state, e);
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      if (dist > g.followM) {
        want.x = gx / gd;
        want.z = gz / gd;
      }
      e.yaw = turnToward(e.yaw, toTarget, g.turnRateDeg * DEG * edt);
      if ((e.phase === 1 && e.hp <= e.maxHp * g.phase2At) || (e.phase === 2 && e.hp <= e.maxHp * g.phase3At)) {
        setAi(e, 'roar');
        e.tele.shape = 'none';
        state.events.push({ kind: 'roar', enemyId: e.id, phase: e.phase + 1, hand: true });
        break;
      }
      if (e.cooldown > 0) break;
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (!sameLevel) break;
      if (e.phase >= 3 && dist <= g.knuckleRange && nextRandom(state) < g.knuckleChance) {
        // Phase 3 (H3): the clenched fist rolls a chain of slams along the line to its hero.
        e.attack = 'knuckles';
        e.chain = 0;
        e.yaw = toTarget;
        setAi(e, 'slamWindup');
        e.tele = { shape: 'circle', x: e.x + Math.sin(e.yaw) * g.knuckleStepM, z: e.z + Math.cos(e.yaw) * g.knuckleStepM, radius: g.knuckleRadius, yaw: e.yaw, arcDeg: 360 };
        telegraphed(state, e);
      } else if (e.phase >= 2 && dist <= g.grabRange && !target.held && nextRandom(state) < g.grabChance) {
        // Phase 2 on (H2): it reaches for its hero, a red ring with the orange rim round them.
        e.attack = 'grab';
        setAi(e, 'chargeWindup');
        e.tele = { shape: 'circle', x: target.x, z: target.z, radius: g.grabRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
      } else if (dist <= g.sweepRange && nextRandom(state) < g.sweepChance) {
        e.attack = 'sweep';
        setAi(e, 'sweepWindup');
        e.tele = { shape: 'cone', x: e.x, z: e.z, radius: g.sweepRadius, yaw: e.yaw, arcDeg: g.sweepArcDeg };
        telegraphed(state, e);
      } else if (dist <= g.slamRange) {
        e.attack = 'slam';
        setAi(e, 'slamWindup');
        e.tele = { shape: 'circle', x: target.x, z: target.z, radius: g.slamRadius, yaw: e.yaw, arcDeg: 360 };
        telegraphed(state, e);
      } else if (dist >= g.flickMinRange && dist <= g.flickRange && lineOfSight(world, e, target)) {
        e.attack = 'flick';
        setAi(e, 'aim');
        e.tele = { shape: 'cone', x: e.x, z: e.z, radius: Math.min(g.flickRange, dist + 2), yaw: toTarget, arcDeg: g.flickArcDeg };
        telegraphed(state, e);
      }
      break;
    }
    case 'slamWindup': {
      if (e.attack === 'knuckles') {
        // Each knuckle locked on the line from the first; the fist rolls under them.
        const cx = e.tele.x - e.x;
        const cz = e.tele.z - e.z;
        const cd = Math.hypot(cx, cz);
        if (cd > 0.15) {
          want.x = (cx / cd) * Math.min(1.5, cd);
          want.z = (cz / cd) * Math.min(1.5, cd);
        }
        if (e.aiTime >= (e.chain ? g.knuckleNextMs : g.knuckleTelegraphMs) / 1000) {
          setAi(e, 'slam');
          const t = e.tele;
          state.events.push({ kind: 'enemySlam', enemyId: e.id, x: t.x, z: t.z, radius: t.radius, boss: true });
          if (!tuning.debug.passiveEnemies) shove(state, e, heroesInCircle(state, t.x, t.z, t.radius, e.y), t.x, t.z, g.knuckleDamage, g.slamPush, 'blunt');
        }
        break;
      }
      const ms = g.slamTelegraphMs;
      if (e.aiTime < (ms / 1000) * g.slamTrackFrac) {
        e.tele.x = target.x;
        e.tele.z = target.z;
      }
      // It rises over the circle as it winds up, so the palm comes down where the circle is.
      const cx = e.tele.x - e.x;
      const cz = e.tele.z - e.z;
      const cd = Math.hypot(cx, cz);
      if (cd > 0.15) {
        want.x = (cx / cd) * Math.min(1.5, cd);
        want.z = (cz / cd) * Math.min(1.5, cd);
      }
      if (e.aiTime >= ms / 1000) {
        setAi(e, 'slam');
        const t = e.tele;
        state.events.push({ kind: 'enemySlam', enemyId: e.id, x: t.x, z: t.z, radius: t.radius, boss: true });
        if (!tuning.debug.passiveEnemies) {
          // Flat and from above: no `low`, so a jump does not clear it; a dodge out of the circle does.
          for (const p of heroesInCircle(state, t.x, t.z, t.radius, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, g.slamDamage), heavy: true, push: g.slamPush, fromX: t.x, fromZ: t.z, enemyId: e.id, ...typed('blunt') });
          }
        }
      }
      break;
    }
    case 'slam':
      if (e.aiTime >= g.slamActiveMs / 1000) {
        if (e.attack === 'knuckles' && (e.chain ?? 0) + 1 < Math.round(g.knuckles)) {
          e.chain = (e.chain ?? 0) + 1;
          e.tele.x += Math.sin(e.tele.yaw) * g.knuckleStepM;
          e.tele.z += Math.cos(e.tele.yaw) * g.knuckleStepM;
          setAi(e, 'slamWindup');
          telegraphed(state, e);
          break;
        }
        const knuckles = e.attack === 'knuckles';
        delete e.chain;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = knuckles ? g.knuckleRecoveryMs / 1000 : restSeconds(e);
      }
      break;
    case 'sweepWindup':
      if (e.aiTime < (g.sweepTelegraphMs / 1000) * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, g.turnRateDeg * DEG * edt);
        e.tele.x = e.x;
        e.tele.z = e.z;
        e.tele.yaw = e.yaw;
      }
      if (e.aiTime >= g.sweepTelegraphMs / 1000) {
        setAi(e, 'sweep');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const t = e.tele;
          // Low along the floor (M1): a jump clears it, a shield takes it.
          shove(state, e, heroesInCone(state, t.x, t.z, t.yaw, t.radius, t.arcDeg, e.y), e.x, e.z, g.sweepDamage, g.sweepPush, 'blunt');
        }
      }
      break;
    case 'sweep':
      if (e.aiTime >= g.sweepActiveMs / 1000) {
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = g.sweepRecoveryMs / 1000;
      }
      break;
    case 'chargeWindup': {
      if (e.aiTime < (g.grabTelegraphMs / 1000) * 0.5) {
        e.tele.x = target.x;
        e.tele.z = target.z;
      }
      const cx = e.tele.x - e.x;
      const cz = e.tele.z - e.z;
      const cd = Math.hypot(cx, cz);
      if (cd > 0.15) {
        want.x = (cx / cd) * Math.min(1.5, cd);
        want.z = (cz / cd) * Math.min(1.5, cd);
      }
      if (e.aiTime >= g.grabTelegraphMs / 1000) {
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        // The nearest hero in the ring it closes on; a roll's i-frames slip it, and the lag grace
        // is the dodge's: judged as the hand closes, as a slam is.
        const t = e.tele;
        const caught = tuning.debug.passiveEnemies
          ? undefined
          : heroesInCircle(state, t.x, t.z, t.radius, e.y)
              .filter((p) => !p.held && !p.henchman && !p.summon && !heroInvulnerable(p))
              .sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
        if (!caught) {
          // An empty grasp: its palm hits the floor and rests there.
          e.tele.shape = 'none';
          setAi(e, 'recover');
          e.recoverTime = restSeconds(e);
          break;
        }
        // The Grave-cloth Wraps (H3) slip its grip sooner.
        const hold = caught.mods.looseGrip ? g.looseGripMs : g.grabHoldMs;
        caught.held = { by: e.id, left: hold / 1000, presses: 0, since: 99 };
        e.grip = { hero: caught.id, taken: 0, squeeze: g.squeezeEveryMs / 1000 };
        e.tele.shape = 'none';
        setAi(e, 'charge');
      }
      break;
    }
    case 'charge': {
      // Holding (H2): it hangs on its hero and squeezes, until they get out or the grip runs down.
      const held = e.grip ? state.players.find((p) => p.id === e.grip!.hero) : undefined;
      if (!e.grip || !held || held.held?.by !== e.id || held.mode === 'down') {
        letGo(state, e);
        break;
      }
      const hx = held.x - e.x;
      const hz = held.z - e.z;
      const hd = Math.hypot(hx, hz);
      if (hd > 0.1) {
        want.x = (hx / hd) * Math.min(1.5, hd);
        want.z = (hz / hd) * Math.min(1.5, hd);
      }
      e.grip.squeeze -= edt;
      if (e.grip.squeeze <= 0) {
        e.grip.squeeze += g.squeezeEveryMs / 1000;
        if (!tuning.debug.passiveEnemies) hurtHero(state, held, { damage: hitDamage(e, g.squeezeDamage), fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('edge') });
      }
      break;
    }
    case 'aim': {
      e.yaw = turnToward(e.yaw, e.tele.yaw, g.turnRateDeg * DEG * edt);
      if (e.aiTime >= g.flickTelegraphMs / 1000) {
        const n = Math.max(1, Math.round(g.flickShards));
        if (!tuning.debug.passiveEnemies) {
          for (let i = 0; i < n; i++) {
            const off = n === 1 ? 0 : (i / (n - 1) - 0.5) * g.flickArcDeg * DEG;
            fireShard(state, e, e.tele.yaw + off, target.y);
          }
        }
        state.events.push({ kind: 'enemyShot', enemyId: e.id });
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = g.flickRecoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

/** Swings in the Mason's string: one more once it has enraged (M3). */
function maulSteps(e: EnemyState): number {
  return Math.round(e.phase >= 3 ? tuning.mason.enragedSteps : tuning.mason.stringSteps);
}

/** The last of an enraged string (M3): a slam whose shockwave rolls round it. */
function maulShockwave(e: EnemyState): boolean {
  return e.phase >= 3 && (e.chain ?? 0) + 1 >= maulSteps(e);
}

/** The Mason's maul cone (M1): from it, where it faces, a step of its string; enraged, the last is the shockwave's circle. */
function setMaulTele(e: EnemyState): void {
  const m = tuning.mason;
  if (maulShockwave(e)) e.tele = { shape: 'circle', x: e.x, z: e.z, radius: m.shockwaveRadius, yaw: e.yaw, arcDeg: 360 };
  else e.tele = { shape: 'cone', x: e.x, z: e.z, radius: m.stringReach, yaw: e.yaw, arcDeg: m.stringArcDeg };
}

/**
 * Grubnose's horn (G2b; docs/bosses.md 1.3 and 2.5): a Nest Slinger for a hero alone, a Pot-lid Crew
 * with a second hero, a second Nest with a third. Henchmen and summons do not count. The Crew are
 * armoured, the staff's job; with no staff hero in the party (`crewNeedsStaff`, Michael's A, 21 Nov)
 * a second Nest comes in their place, since a party with nobody for the job only got a longer fight.
 */
export function hornAdds(state: SimState): EnemyKind[] {
  const heroes = state.players.filter((p) => !p.henchman && !p.summon);
  const crew = !tuning.grubnose.crewNeedsStaff || heroes.some((p) => p.style === 'staff') ? 'potlidCrew' : 'nestSlinger';
  return (['nestSlinger', crew, 'nestSlinger'] as const).slice(0, Math.max(1, Math.min(3, heroes.length)));
}

/**
 * Grubnose's loot pile (G2b): it stands and pays the goblins. While he fights on foot, each
 * `pileRefillMs` it stands, a Nest the horn raised and the party has felled is filled again, next to
 * the pile. It falls with him. Its timer is `cooldown`, so nothing new rides the wire.
 */
function lootPileBrain(state: SimState, world: World, e: EnemyState): Intent {
  e.vx = 0;
  e.vz = 0;
  const chief = state.enemies.find((o) => o.kind === 'grubnose' && o.ai !== 'dead');
  if (!chief) {
    killEnemy(state, e, 0);
    return { x: 0, z: 0 };
  }
  if (chief.phase !== 2) return { x: 0, z: 0 };
  if (e.cooldown <= 0) {
    e.cooldown = tuning.grubnose.pileRefillMs / 1000;
    const wanted = hornAdds(state).filter((k) => k === 'nestSlinger').length;
    const standing = state.enemies.filter((o) => o.kind === 'nestSlinger' && o.ai !== 'dead').length;
    if (standing < wanted) raiseFromEdges(state, world, e, 1, 'nestSlinger', tuning.grubnose.addRadius);
  }
  return { x: 0, z: 0 };
}

/** The hero Grubnose slings at (G1b): the farthest standing one at `slingMinRange` or more, in sight. */
function slingTarget(state: SimState, world: World, e: EnemyState): PlayerState | null {
  let best: PlayerState | null = null;
  let bestD = tuning.grubnose.slingMinRange;
  for (const p of state.players) {
    if (p.mode === 'down' || p.hp <= 0 || Math.abs(p.y - e.y) >= LEVEL_GAP) continue;
    const d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d >= bestD && lineOfSight(world, e, p)) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/**
 * Chief Grubnose and his Pig, mounted (G1b; `docs/bosses.md` 2.5, phase 1): the Pig charges as a War
 * Pig does, along a red line a guard stops dead (`HeroHit.stopsOnGuard`: the tank's stop, the Pig
 * staggered, the punish window), and after each charge the Chief slings from the saddle at the
 * farthest hero, the archer's aim and shot on his numbers. Nothing new on the wire: what it does next
 * is read from `attack`, which the last attack left.
 */
function grubnoseBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const g = tuning.grubnose;
  if (e.ai === 'roar') {
    if (e.aiTime >= g.roarMs / 1000) {
      // The horn (G2b): his adds by weakness, as many as the heroes (1.3), the Crew opposite a Nest.
      // The pile's coin is a Pilfer sack (E1i): it spills where the pile falls, D4's loot on the floor.
      if (e.phase === 1) for (const pile of raiseFromEdges(state, world, e, 1, 'lootPile', g.pileRadius)) pile.sack = Math.round(g.pileCoin);
      if (e.phase === 1) hornAdds(state).forEach((kind, i) => raiseFromEdges(state, world, e, 1, kind, g.addRadius, [0, Math.PI, Math.PI / 2][i] ?? 0));
      e.phase = Math.min(3, e.phase + 1);
      e.summoned = true;
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return { x: 0, z: 0 };
  }
  // Unhorsed (G2b): at `phase2At` the Pig goes down and the Chief blows his horn between attacks.
  if (e.phase === 1 && e.ai === 'chase' && e.hp <= e.maxHp * g.phase2At) {
    setAi(e, 'roar');
    e.tele.shape = 'none';
    state.events.push({ kind: 'roar', enemyId: e.id, phase: 2, chief: true });
    return { x: 0, z: 0 };
  }
  // Remounted (G3b): at `phase3At` the Pig gets up enraged under him, and its charges come in threes.
  if (e.phase === 2 && e.ai === 'chase' && e.hp <= e.maxHp * g.phase3At) {
    setAi(e, 'roar');
    e.tele.shape = 'none';
    state.events.push({ kind: 'roar', enemyId: e.id, phase: 3, chief: true });
    return { x: 0, z: 0 };
  }
  if (e.phase === 2) {
    // On foot he fights with his looted string, and as the boss never waits for a turn.
    e.attack = 'string';
    if (e.ai === 'chase' && e.cooldown <= 0) e.hasToken = true;
    return gruntBrain(state, world, e, target, edt);
  }
  if (e.ai === 'aim' || e.ai === 'shoot') return archerBrain(state, world, e, slingTarget(state, world, e) ?? target, edt);
  if (e.ai !== 'chase') return chargerBrain(state, world, e, target, edt);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  // After a charge, or the last of a remounted run, the Chief slings from the saddle.
  const far = (e.attack === 'charge' || e.attack === 'rush3') && e.cooldown <= 0 ? slingTarget(state, world, e) : null;
  if (far) {
    const dx = far.x - e.x;
    const dz = far.z - e.z;
    const toFar = Math.atan2(dx, dz);
    e.yaw = toFar;
    e.attack = 'sling';
    setAi(e, 'aim');
    e.tele = { shape: 'line', x: far.x, z: far.z, radius: Math.hypot(dx, dz), yaw: toFar, arcDeg: 0 };
    telegraphed(state, e);
    return want;
  }
  // The War Pig's approach, without the token a pack shares: the boss always has its turn.
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
  const goal = navGoal(world, e, target);
  const gx = goal.x - e.x;
  const gz = goal.z - e.z;
  const gd = Math.max(Math.hypot(gx, gz), 1e-3);
  const routed = goal.x !== target.x || goal.z !== target.z;
  if (!sameLevel || routed || dist > g.chargeRange * 0.8) {
    want.x = gx / gd;
    want.z = gz / gd;
  } else if (dist < g.chargeMinRange) {
    want.x = -dx / Math.max(dist, 1e-3);
    want.z = -dz / Math.max(dist, 1e-3);
  }
  e.yaw = turnToward(e.yaw, routed || !sameLevel ? Math.atan2(gx, gz) : Math.atan2(dx, dz), g.turnRateDeg * DEG * edt);
  // Cornered (critic, 19 Nov): a hero who stays inside the charge's minimum, as at a wall he cannot
  // back away from, is charged point-blank once `cornerMs` of the chase has passed. Not only when the way
  // is straight: a brazier or pillar beside the line bends it (`around`), and a hero pinned in a corner
  // behind a brazier held him in the chase for minutes (Session 277). The sight line below still decides.
  const cornered = sameLevel && dist < g.chargeMinRange && e.aiTime >= g.cornerMs / 1000;
  const inRange = cornered || (sameLevel && !routed && dist <= g.chargeRange && dist >= g.chargeMinRange);
  if (inRange && e.cooldown <= 0 && lineOfSight(world, e, target)) {
    setAi(e, 'chargeWindup');
    e.attack = e.phase >= 3 ? 'rush1' : 'charge';
    setChargeTele(e);
    telegraphed(state, e);
  }
  return want;
}

/**
 * The Ossuary Mason (M1; `docs/bosses.md` 2.2), phase 1. As it wakes it raises its Wardstones round the
 * hall. It walks at its front hero and swings the maul string (two blockable blunt cones and an
 * overhead that pushes); a hero farther off gets the hod throw, a skull-load whose rimmed circle
 * follows them for half its wind-up and then lands. Its Guards and Chanters (M2) and phases (M3) come next.
 */
function masonBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const m = tuning.mason;
  const want: Intent = { x: 0, z: 0 };
  if (!e.summoned) {
    e.summoned = true;
    const n = Math.round(m.wardstones);
    if (n > 0) raiseFromEdges(state, world, e, n, 'wardstone', m.wardstoneRadius);
    // Its adds (M2): the Guards between the party and the stones, the Chanters farther out, set between the stones.
    const guards = masonAdds(state, m.guards);
    const chanters = masonAdds(state, m.chanters);
    if (guards > 0) raiseFromEdges(state, world, e, guards, 'mortarGuard', m.guardRadius, Math.PI / Math.max(1, n));
    if (chanters > 0) raiseFromEdges(state, world, e, chanters, 'chanter', m.chanterRadius, Math.PI / Math.max(1, n) + Math.PI / 2);
  }
  if (e.circles && e.ai !== 'chant') delete e.circles;
  if (e.ai === 'roar') {
    if (e.aiTime >= m.roarMs / 1000) {
      // Phase 2 (M3): more Guards. Phase 3: the stones go out (wardstoneBrain, as it is no longer bound to them).
      if (e.phase === 1) {
        // One fewer than the heroes with no floor of one: a lone hero, cut off behind the ridges, met a
        // second Guard as the wall it could not pass (Session 233's bench), so phase 2 brings it none.
        const guards = masonAdds(state, m.phase2Guards, 0);
        if (guards > 0) raiseFromEdges(state, world, e, guards, 'mortarGuard', m.guardRadius, Math.PI / 3);
      }
      e.phase = Math.min(3, e.phase + 1);
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return want;
  }
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  const toTarget = Math.atan2(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const at = e.phase === 1 ? m.phase2At : e.phase === 2 ? m.phase3At : -1;
      if (e.hp <= e.maxHp * at) {
        setAi(e, 'roar');
        e.tele.shape = 'none';
        delete e.chain;
        state.events.push({ kind: 'roar', enemyId: e.id, phase: e.phase + 1, mason: true });
        break;
      }
      if (dist > m.stringRange - 0.6) {
        want.x = gx / gd;
        want.z = gz / gd;
      }
      e.yaw = turnToward(e.yaw, toTarget, m.turnRateDeg * DEG * edt);
      if (e.cooldown > 0) break;
      const sameLevel = Math.abs(target.y - e.y) < LEVEL_GAP;
      if (!sameLevel) break;
      const facing = Math.abs(wrapAngle(toTarget - e.yaw)) < 40 * DEG;
      const standing = state.players.filter((p) => p.mode !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) <= m.groutRange && Math.abs(p.y - e.y) < LEVEL_GAP);
      if (e.phase >= 2 && standing.length > 0 && nextRandom(state) < m.groutChance) {
        // Grout (M3): a violet circle under every hero at once, as the King's, in its own colour of mortar.
        e.attack = 'grout';
        delete e.chain;
        e.circles = standing.map((p) => ({ x: p.x, z: p.z }));
        setAi(e, 'chant');
        e.tele = { shape: 'circle', x: e.circles[0].x, z: e.circles[0].z, radius: m.groutRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
      } else if (facing && dist <= m.stringRange) {
        e.attack = 'string';
        e.chain = 0;
        setAi(e, 'windup');
        setMaulTele(e);
        telegraphed(state, e);
      } else if (dist >= m.hodMinRange && dist <= m.hodRange && lineOfSight(world, e, target)) {
        e.attack = 'hod';
        setAi(e, 'slamWindup');
        e.tele = { shape: 'circle', x: target.x, z: target.z, radius: m.hodRadius, yaw: e.yaw, arcDeg: 360 };
        telegraphed(state, e);
      }
      break;
    }
    case 'windup': {
      const ms = e.chain ? m.stringNextMs : m.stringTelegraphMs;
      if (e.aiTime < (ms / 1000) * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, m.turnRateDeg * DEG * edt);
        setMaulTele(e);
      }
      if (e.aiTime >= ms / 1000) {
        setAi(e, 'slash1');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          const t = e.tele;
          // The last of the string comes over the top: heavier, and it pushes.
          const overhead = (e.chain ?? 0) + 1 >= maulSteps(e);
          const struck = heroesInCone(state, e.x, e.z, e.yaw, m.stringReach, m.stringArcDeg, e.y);
          for (const p of struck) {
            hurtHero(state, p, { damage: hitDamage(e, overhead ? m.overheadDamage : m.stringDamage), push: overhead ? m.stringPush : m.knockbackDealt * 0.5, fromX: e.x, fromZ: e.z, enemyId: e.id, ...typed('blunt') });
          }
          // Enraged (M3), the slam's shockwave rolls out along the floor: low, so a jump clears it.
          if (maulShockwave(e)) {
            const rolled = heroesInCircle(state, t.x, t.z, t.radius, e.y).filter((p) => !struck.includes(p));
            shove(state, e, rolled, e.x, e.z, m.shockwaveDamage, m.shockwavePush, 'blunt');
          }
        }
        // Phase 2 (M3): the overhead mortars the floor, a ridge of bone rising across its swing.
        if (e.phase === 2 && (e.chain ?? 0) + 1 >= maulSteps(e)) {
          const ridge = raiseRidge(state, e);
          if (ridge) state.events.push({ kind: 'ridgeRaised', enemyId: e.id, x: ridge.x, z: ridge.z });
        }
      }
      break;
    }
    case 'slash1':
      want.x = Math.sin(e.yaw) * 0.4;
      want.z = Math.cos(e.yaw) * 0.4;
      if (e.aiTime >= m.stringActiveMs / 1000) {
        if ((e.chain ?? 0) + 1 < maulSteps(e)) {
          e.chain = (e.chain ?? 0) + 1;
          setAi(e, 'windup');
          setMaulTele(e);
          telegraphed(state, e);
          break;
        }
        delete e.chain;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = m.stringRecoveryMs / 1000;
      }
      break;
    case 'slamWindup': {
      const s = m.hodTelegraphMs / 1000;
      // The circle follows its hero for half the wind-up, then the load is in the air and it locks.
      if (e.aiTime < s * 0.5) {
        e.tele.x = target.x;
        e.tele.z = target.z;
        e.yaw = turnToward(e.yaw, toTarget, m.turnRateDeg * DEG * edt);
      }
      if (e.aiTime >= s) {
        setAi(e, 'slam');
        const t = e.tele;
        state.events.push({ kind: 'enemySlam', enemyId: e.id, x: t.x, z: t.z, radius: t.radius, boss: true });
        if (!tuning.debug.passiveEnemies) {
          // From above: no `low`, so a jump does not clear it; a dodge out of the circle does.
          for (const p of heroesInCircle(state, t.x, t.z, t.radius, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, m.hodDamage), heavy: true, push: m.hodPush, fromX: t.x, fromZ: t.z, enemyId: e.id, ...typed('blunt') });
          }
        }
      }
      break;
    }
    case 'slam':
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = m.hodRecoveryMs / 1000;
      break;
    case 'chant':
      // The grout lands after the channel and the lag grace, as the King's circles do.
      if (e.aiTime >= m.groutChannelMs / 1000 + tuning.coop.lagGraceMs / 1000) {
        for (const c of e.circles ?? []) {
          let caught = 0;
          for (const p of state.players) {
            if (tuning.debug.passiveEnemies || p.mode === 'down' || Math.hypot(p.x - c.x, p.z - c.z) > m.groutRadius) continue;
            if (heroInvulnerable(p) || clearsLow(p, e.y)) continue;
            hurtHero(state, p, { damage: hitDamage(e, m.groutDamage), fromX: c.x, fromZ: c.z, enemyId: e.id, late: true, ...typed('magic') });
            chillHero(state, p);
            caught++;
          }
          state.events.push({ kind: 'circleLanded', enemyId: e.id, x: c.x, z: c.z, caught });
        }
        delete e.circles;
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = m.groutRecoveryMs / 1000;
      }
      break;
  }
  return want;
}

/**
 * The Briar Heart's phase 2 adds (towns 6; `docs/bosses.md` 2.6), one of each weakness: the Stone-singer
 * (warded) first, then the Bark Elder (armoured), then the Thornling knot (`briarHeart.knot` of them, the blade's).
 */
export const HEART_ADDS: readonly EnemyKind[] = ['stoneSinger', 'barkElder', 'knotling'];

/** How many of the Heart's adds come: one a hero there (a solo hero one, a duo two), up to the list. */
export function heartAdds(state: SimState): number {
  const heroes = state.players.filter((p) => !p.henchman && !p.summon).length;
  return Math.min(HEART_ADDS.length, Math.max(1, heroes));
}

function raiseHeartAdds(state: SimState, world: World, e: EnemyState): void {
  const n = heartAdds(state);
  for (let i = 0; i < n; i++) {
    const kind = HEART_ADDS[i];
    const turn = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3][i] ?? 0;
    // The knot comes as a knot: its Thornlings side by side, a few degrees apart round the Heart.
    const count = kind === 'knotling' ? Math.max(1, Math.round(tuning.briarHeart.knot)) : 1;
    for (let k = 0; k < count; k++) raiseFromEdges(state, world, e, 1, kind, tuning.briarHeart.addRadius, turn + (k - (count - 1) / 2) * 0.18);
  }
}

/** A Stone-singer channelling (towns 6), so the Heart mends and its bark stays shut. */
export function singerChanting(state: Pick<SimState, 'enemies'>): boolean {
  return state.enemies.some((o) => o.kind === 'stoneSinger' && o.ai === 'chant');
}

/**
 * A Stone-singer (towns 6, the Briar Heart's phase 2 add): keeps its distance from the heroes and, while
 * its Heart stands, channels a violet circle at its own feet; while it does the Heart mends and its bark
 * stays shut (`heartBrain`). Any hit breaks the channel (`breakChannel`, a caster's); its ward turns a
 * spell aside, so the archer's arrow is the answer. The Crownbearer's brain, for the Heart.
 */
function singerBrain(state: SimState, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const c = tuning.stoneSinger;
  const want: Intent = { x: 0, z: 0 };
  // Its Heart uprooted (phase 3), the stones go dark: a singer has nothing to sing to and flees.
  const heart = state.enemies.some((o) => o.kind === 'briarHeart' && o.ai !== 'dead' && o.phase < 3);
  const fled = state.enemies.some((o) => o.kind === 'briarHeart' && o.ai !== 'dead' && o.phase >= 3);
  if (e.ai === 'chant') {
    if (!heart || e.aiTime >= c.channelMs / 1000) {
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = c.cooldownMs / 1000;
    }
    return want;
  }
  if (target) {
    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const dist = Math.max(Math.hypot(dx, dz), 1e-3);
    e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), c.turnRateDeg * DEG * edt);
    if (dist < c.keepDistance || fled) {
      want.x = -dx / dist;
      want.z = -dz / dist;
    }
  }
  if (!heart || e.ai !== 'chase' || e.cooldown > 0) return want;
  setAi(e, 'chant');
  e.tele = { shape: 'circle', x: e.x, z: e.z, radius: c.radius + 0.6, yaw: 0, arcDeg: 360 };
  telegraphed(state, e);
  return want;
}

/** The Briar Heart's lash cone (towns 6): from it, where it faces, a step of its string. */
function setLashTele(e: EnemyState): void {
  const b = tuning.briarHeart;
  e.tele = { shape: 'cone', x: e.x, z: e.z, radius: b.lashReach, yaw: e.yaw, arcDeg: b.lashArcDeg };
}

/**
 * Where the Briar Heart's three seed pods land (towns 6): on the two heroes farthest from it (at least
 * `seedMinRange`, within `seedRange`, on its floor, in its sight), the farthest first and round again,
 * a hero's second and third pods `seedSpread` either side of the first across the line from the Heart.
 */
function seedPods(state: SimState, world: World, e: EnemyState): { x: number; z: number }[] {
  const b = tuning.briarHeart;
  const far = state.players
    .filter((p) => p.mode !== 'down' && Math.abs(p.y - e.y) < LEVEL_GAP && lineOfSight(world, e, p))
    .map((p) => ({ p, d: Math.hypot(p.x - e.x, p.z - e.z) }))
    .filter(({ d }) => d >= b.seedMinRange && d <= b.seedRange)
    .sort((a, c) => c.d - a.d || (a.p.id < c.p.id ? -1 : 1))
    .slice(0, 2);
  if (far.length === 0) return [];
  const pods: { x: number; z: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const { p, d } = far[i % far.length];
    const nth = Math.floor(i / far.length);
    const side = nth === 0 ? 0 : nth === 1 ? 1 : -1;
    // Across the line from the Heart: (dz, -dx) normalised.
    const ax = (p.z - e.z) / d;
    const az = -(p.x - e.x) / d;
    pods.push({ x: p.x + ax * side * b.seedSpread, z: p.z + az * side * b.seedSpread });
  }
  return pods;
}

/**
 * The Briar Heart (towns 6, the Druid Ruins' boss; Michael's A, 14 Dec, `docs/bosses.md` 2.6), phase 1's
 * lash: rooted where it grew, it never moves, only turns (slowly) to the hero it means. With one in
 * reach in front it lashes a string of `lashSteps` edge cones, blockable, and after the last its bark
 * stands open `barkOpenMs` (`barkMult`): the punish window. The Root rings, seed volleys and its later
 * phases come in the next sessions.
 */
function heartBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const b = tuning.briarHeart;
  const still: Intent = { x: 0, z: 0 };
  let walk: Intent = still;
  // Phase 2 (the stones wake): while a Stone-singer channels, the Heart mends. Uprooted, the stones are dark.
  if (e.phase === 2 && e.ai !== 'dead' && singerChanting(state)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * b.mendPerS * edt);
  if (e.ai === 'roar') {
    if (e.aiTime >= (e.phase >= 2 ? b.uprootMs : b.roarMs) / 1000) {
      if (e.phase === 1) raiseHeartAdds(state, world, e);
      e.phase = Math.min(3, e.phase + 1);
      setAi(e, 'recover');
      e.recoverTime = 0.4;
    }
    return still;
  }
  if (!target) return still;
  const toTarget = Math.atan2(target.x - e.x, target.z - e.z);
  const dist = Math.hypot(target.x - e.x, target.z - e.z);
  // The first ring comes `ringFirstMs` after it first has a hero to mean.
  if (e.ringAt === undefined) e.ringAt = state.time + b.ringFirstMs / 1000;
  // A stagger can cut a volley or a ring short: what it left must not linger into the next attack.
  if (e.circles && e.ai !== 'aim') delete e.circles;
  if (e.ringHit && e.ai !== 'slam') delete e.ringHit;
  switch (e.ai) {
    case 'chase': {
      if (e.phase === 1 && e.hp <= e.maxHp * b.phase2At) {
        setAi(e, 'roar');
        e.tele.shape = 'none';
        delete e.chain;
        state.events.push({ kind: 'roar', enemyId: e.id, phase: 2, heart: true });
        break;
      }
      if (e.phase === 2 && e.hp <= e.maxHp * b.phase3At) {
        // Uprooted: it tears itself out of the floor. Whatever ring or wall it had is done with.
        setAi(e, 'roar');
        e.tele.shape = 'none';
        delete e.chain;
        delete e.barkOpenUntil;
        delete state.thorns;
        state.events.push({ kind: 'roar', enemyId: e.id, phase: 3, heart: true });
        break;
      }
      e.yaw = turnToward(e.yaw, toTarget, b.turnRateDeg * DEG * edt);
      // Uprooted, it walks on its roots to the hero it means, stopping in lash reach.
      if (e.phase >= 3 && (dist > b.lashRange + b.radius - 0.5 || Math.abs(target.y - e.y) >= LEVEL_GAP)) {
        const goal = navGoal(world, e, target);
        const gd = Math.max(Math.hypot(goal.x - e.x, goal.z - e.z), 1e-3);
        walk = { x: (goal.x - e.x) / gd, z: (goal.z - e.z) / gd };
      }
      if (e.cooldown > 0 || Math.abs(target.y - e.y) >= LEVEL_GAP) break;
      const inRing = state.players.some((p) => p.mode !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) <= b.ringRadius && Math.abs(p.y - e.y) < LEVEL_GAP);
      if (state.time >= e.ringAt && inRing) {
        e.attack = 'roots';
        delete e.chain;
        setAi(e, 'chant');
        e.tele = { shape: 'circle', x: e.x, z: e.z, radius: b.ringRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
        break;
      }
      // Uprooted, a hero at its feet is stamped on (low: a jump clears it).
      const underfoot = state.players.some((p) => p.mode !== 'down' && Math.hypot(p.x - e.x, p.z - e.z) <= b.stompRadius + tuning.movement.radius && Math.abs(p.y - e.y) < LEVEL_GAP);
      if (e.phase >= 3 && underfoot && state.time >= (e.stompAt ?? 0)) {
        e.attack = 'stomp';
        delete e.chain;
        setAi(e, 'slamWindup');
        e.tele = { shape: 'circle', x: e.x, z: e.z, radius: b.stompRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
        break;
      }
      const facing = Math.abs(wrapAngle(toTarget - e.yaw)) < 40 * DEG;
      if (facing && dist <= b.lashRange + b.radius) {
        e.attack = 'lash';
        e.chain = 0;
        setAi(e, 'windup');
        setLashTele(e);
        telegraphed(state, e);
        break;
      }
      const pods = state.time >= (e.seedAt ?? 0) ? seedPods(state, world, e) : [];
      if (pods.length > 0) {
        e.attack = 'seeds';
        delete e.chain;
        e.circles = pods;
        setAi(e, 'aim');
        e.tele = { shape: 'circle', x: pods[0].x, z: pods[0].z, radius: b.seedRadius, yaw: 0, arcDeg: 360 };
        telegraphed(state, e);
      }
      break;
    }
    case 'aim':
      // The pods land after the aim and the lag grace, as the King's circles do; from above, so no jump clears them.
      if (e.aiTime >= b.seedAimMs / 1000 + tuning.coop.lagGraceMs / 1000) {
        for (const c of e.circles ?? []) {
          let caught = 0;
          for (const p of state.players) {
            if (tuning.debug.passiveEnemies || p.mode === 'down' || heroInvulnerable(p)) continue;
            if (Math.hypot(p.x - c.x, p.z - c.z) > b.seedRadius + tuning.movement.radius || Math.abs(p.y - e.y) >= REACH_HEIGHT * 2) continue;
            hurtHero(state, p, { damage: hitDamage(e, b.seedDamage), fromX: c.x, fromZ: c.z, enemyId: e.id, late: true, ...typed('pierce') });
            caught++;
          }
          state.events.push({ kind: 'circleLanded', enemyId: e.id, x: c.x, z: c.z, caught });
        }
        delete e.circles;
        e.tele.shape = 'none';
        e.seedAt = state.time + b.seedEveryMs / 1000;
        setAi(e, 'recover');
        e.recoverTime = b.seedRecoveryMs / 1000;
      }
      break;
    case 'windup': {
      const ms = e.chain ? b.lashNextMs : b.lashTelegraphMs;
      // It tracks for the first half of each wind-up, then the lash is committed.
      if (e.aiTime < (ms / 1000) * 0.5) {
        e.yaw = turnToward(e.yaw, toTarget, b.windupTurnRateDeg * DEG * edt);
        setLashTele(e);
      }
      if (e.aiTime >= ms / 1000) {
        setAi(e, 'slash1');
        state.events.push({ kind: 'enemySwing', enemyId: e.id });
        if (!tuning.debug.passiveEnemies) {
          // The rimmed last lash (uprooted) is heavy: it breaks a guard.
          const rim = e.attack === 'lashRim';
          for (const p of heroesInCone(state, e.x, e.z, e.yaw, b.lashReach, b.lashArcDeg, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, b.lashDamage), push: b.lashPush, fromX: e.x, fromZ: e.z, enemyId: e.id, ...(rim ? { heavy: true } : {}), ...typed('edge') });
          }
        }
      }
      break;
    }
    case 'slash1':
      if (e.aiTime >= b.lashActiveMs / 1000) {
        if ((e.chain ?? 0) + 1 < Math.round(b.lashSteps)) {
          e.chain = (e.chain ?? 0) + 1;
          if (e.phase >= 3 && e.chain === Math.round(b.lashSteps) - 1) e.attack = 'lashRim';
          setAi(e, 'windup');
          setLashTele(e);
          telegraphed(state, e);
          break;
        }
        // The string spent, the bark parts: the punish window. Not while a Stone-singer sings it shut.
        delete e.chain;
        e.tele.shape = 'none';
        if (!singerChanting(state)) {
          e.barkOpenUntil = state.time + b.barkOpenMs / 1000;
          state.events.push({ kind: 'barkOpened', enemyId: e.id, x: e.x, z: e.z });
        }
        setAi(e, 'recover');
        e.recoverTime = b.lashRecoveryMs / 1000;
      }
      break;
    case 'slamWindup':
      // The Root stomp (uprooted): it lands after its tell, low and blockable, and the bark parts after.
      if (e.aiTime >= b.stompTelegraphMs / 1000) {
        state.events.push({ kind: 'enemySlam', enemyId: e.id, x: e.x, z: e.z, radius: b.stompRadius, boss: true });
        if (!tuning.debug.passiveEnemies) {
          for (const p of heroesInCircle(state, e.x, e.z, b.stompRadius, e.y)) {
            hurtHero(state, p, { damage: hitDamage(e, b.stompDamage), fromX: e.x, fromZ: e.z, enemyId: e.id, low: e.y, ...typed('blunt') });
          }
        }
        e.tele.shape = 'none';
        e.stompAt = state.time + b.stompEveryMs / 1000;
        e.barkOpenUntil = state.time + b.barkOpenMs / 1000;
        state.events.push({ kind: 'barkOpened', enemyId: e.id, x: e.x, z: e.z });
        setAi(e, 'recover');
        e.recoverTime = b.stompRecoveryMs / 1000;
      }
      break;
    case 'chant':
      // The circle at its feet, then the ring rolls: `slam` while it spreads.
      if (e.aiTime >= b.ringTelegraphMs / 1000) {
        setAi(e, 'slam');
        e.ringHit = [];
        e.tele = { shape: 'circle', x: e.x, z: e.z, radius: 0, yaw: 0, arcDeg: 360 };
        state.events.push({ kind: 'enemySlam', enemyId: e.id, x: e.x, z: e.z, radius: b.ringRadius, boss: true });
      }
      break;
    case 'slam': {
      // The front drawn where it is; a hero is judged once the front a lag grace behind it reaches them,
      // as the King's circles land after the grace, so a jump on time on their screen clears it.
      e.tele.radius = Math.min(b.ringRadius, b.ringSpeed * e.aiTime);
      const judged = Math.min(b.ringRadius, b.ringSpeed * (e.aiTime - tuning.coop.lagGraceMs / 1000));
      const hit = e.ringHit ?? (e.ringHit = []);
      for (const p of state.players) {
        // A hero on a ledge is out of its reach; one in the air over the floor is judged (and clears it).
        if (hit.includes(p.id) || p.mode === 'down' || (p.grounded && Math.abs(p.y - e.y) >= LEVEL_GAP)) continue;
        // Only the front: a hero who landed behind it, or walks in after, is past the wave.
        const d = Math.hypot(p.x - e.x, p.z - e.z) - tuning.movement.radius;
        if (d > judged || d < judged - b.ringBand) continue;
        hit.push(p.id);
        if (tuning.debug.passiveEnemies || heroInvulnerable(p) || clearsLow(p, e.y)) continue;
        hurtHero(state, p, { damage: hitDamage(e, b.ringDamage), fromX: e.x, fromZ: e.z, enemyId: e.id, late: true, ...typed('magic') });
        rootHero(state, p);
      }
      if (judged >= b.ringRadius) {
        delete e.ringHit;
        e.tele.shape = 'none';
        // Phase 2's bramble wall: thorns stand where the ring stopped, so a hero who jumped it picks a gap.
        if (e.phase === 2) raiseThorns(state, e);
        e.ringAt = state.time + (e.phase >= 3 ? b.uprootedRingEveryMs : b.ringEveryMs) / 1000;
        setAi(e, 'recover');
        e.recoverTime = b.ringRecoveryMs / 1000;
      }
      break;
    }
  }
  return e.ai === 'chase' ? walk : still;
}

/** How many of an add the Mason raises (M2): up to `n`, one fewer than the heroes standing, `least` at least. */
export function masonAdds(state: SimState, n: number, least = 1): number {
  const want = Math.round(n);
  if (want <= 0) return 0;
  const heroes = state.players.filter((p) => !p.henchman && !p.summon).length;
  return Math.max(least, Math.min(want, heroes - 1));
}

/** A Crownbearer channelling (K1), so the King's crown comes back ready to throw. */
export function crownbearerChanting(state: Pick<SimState, 'enemies'>): boolean {
  return state.enemies.some((o) => o.kind === 'crownbearer' && o.ai === 'chant');
}

/**
 * A Crownbearer (K1; `docs/bosses.md` 2.4): keeps its distance from the heroes and, while its King
 * stands, channels a violet circle at its own feet; while it does, the King's crown comes back to his
 * hand ready to be thrown again (`kingBrain`). Any hit breaks the channel (`breakChannel`); its ward
 * turns a spell aside, so the archer's arrow is the answer.
 */
function crownbearerBrain(state: SimState, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const c = tuning.crownbearer;
  const want: Intent = { x: 0, z: 0 };
  const king = state.enemies.some((o) => o.kind === 'king' && o.ai !== 'dead');
  if (e.ai === 'chant') {
    if (!king || e.aiTime >= c.channelMs / 1000) {
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = c.cooldownMs / 1000;
    }
    return want;
  }
  if (target) {
    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const dist = Math.max(Math.hypot(dx, dz), 1e-3);
    e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), c.turnRateDeg * DEG * edt);
    if (dist < c.keepDistance) {
      want.x = -dx / dist;
      want.z = -dz / dist;
    }
  }
  if (!king || e.ai !== 'chase' || e.cooldown > 0) return want;
  setAi(e, 'chant');
  e.tele = { shape: 'circle', x: e.x, z: e.z, radius: c.radius + 0.6, yaw: 0, arcDeg: 360 };
  telegraphed(state, e);
  return want;
}

/** A fallen Wardstone no other Chanter is already raising, nearest `e` first; null when every stone stands. */
function fallenStone(state: SimState, e: EnemyState): EnemyState | null {
  let best: EnemyState | null = null;
  let bestD = Infinity;
  for (const o of state.enemies) {
    if (o.kind !== 'wardstone' || o.ai !== 'dead') continue;
    if (state.enemies.some((c) => c !== e && c.kind === 'chanter' && c.ai === 'chant' && Math.hypot(c.tele.x - o.x, c.tele.z - o.z) < 0.1)) continue;
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

/**
 * A Bone Chanter (M2; `docs/bosses.md` 2.2): keeps its distance from the heroes, and when a Wardstone
 * has fallen walks within `chanter.rebuildRange` of it and channels a violet circle on it; at the end
 * of `rebuildMs` the stone stands again. Any hit that lands breaks the channel (`breakChannel`); its
 * ward turns a spell aside, so the archer's arrow is the answer. The stone it raises is the fallen one
 * under its circle, so nothing new rides the wire.
 */
function chanterBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  const c = tuning.chanter;
  const want: Intent = { x: 0, z: 0 };
  const mason = masonBinds(state);
  if (e.ai === 'chant') {
    const stone = state.enemies.find((o) => o.kind === 'wardstone' && o.ai === 'dead' && Math.hypot(o.x - e.tele.x, o.z - e.tele.z) < 0.1);
    if (!mason || !stone) {
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = 0.3;
      return want;
    }
    e.yaw = turnToward(e.yaw, Math.atan2(stone.x - e.x, stone.z - e.z), c.turnRateDeg * DEG * edt);
    if (e.aiTime >= c.rebuildMs / 1000) {
      // Stood back up: it rises as it was raised, and holds the Mason Bound again.
      stone.hp = stone.maxHp * c.rebuildHpFrac;
      stone.poise = enemyStats('wardstone').maxPoise;
      setAi(stone, 'spawn');
      state.events.push({ kind: 'enemyRose', enemyId: stone.id, x: stone.x, z: stone.z });
      e.tele.shape = 'none';
      setAi(e, 'recover');
      e.recoverTime = 0.5;
    }
    return want;
  }
  if (target) {
    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const dist = Math.max(Math.hypot(dx, dz), 1e-3);
    if (dist < c.keepDistance) {
      want.x = -dx / dist;
      want.z = -dz / dist;
    }
  }
  const stone = mason && e.ai === 'chase' ? fallenStone(state, e) : null;
  if (!stone) return want;
  const sx = stone.x - e.x;
  const sz = stone.z - e.z;
  const sd = Math.max(Math.hypot(sx, sz), 1e-3);
  if (sd > c.rebuildRange || !lineOfSight(world, e, stone)) {
    // Out of reach of the stone: walk to it, whatever the heroes are doing.
    const goal = navGoal(world, e, stone);
    const gx = goal.x - e.x;
    const gz = goal.z - e.z;
    const gd = Math.max(Math.hypot(gx, gz), 1e-3);
    want.x = gx / gd;
    want.z = gz / gd;
    return want;
  }
  e.yaw = turnToward(e.yaw, Math.atan2(sx, sz), c.turnRateDeg * DEG * edt);
  if (e.cooldown > 0) return want;
  setAi(e, 'chant');
  e.tele = { shape: 'circle', x: stone.x, z: stone.z, radius: enemyStats('wardstone').radius + 0.5, yaw: 0, arcDeg: 360 };
  telegraphed(state, e);
  return { x: 0, z: 0 };
}

/** A Wardstone (M1) stands where it was raised and does nothing; it crumbles with its Mason. */
function wardstoneBrain(state: SimState, _world: World, e: EnemyState): Intent {
  e.vx = 0;
  e.vz = 0;
  // Its Mason fallen, or enraged past needing it (M3): it goes out for good.
  if (!masonBinds(state)) killEnemy(state, e, 0);
  return { x: 0, z: 0 };
}

/**
 * The Wraith (E1d, the caster): keeps its distance as the Priest does, and when a hero is in reach
 * channels a violet circle at their feet. The circle stays where it was cast; as it lands (after the
 * channel and the lag grace, so a step out that was on time on the player's screen counts) whoever
 * stands in it is Chilled. Any hit breaks the channel (`breakChannel`, from damageEnemy).
 */
function casterBrain(state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number): Intent {
  // The Silver Ring (H2) is a caster whose channel wards its hand instead of a circle under a hero.
  if (e.kind === 'silverRing') return wardBrain(state, world, e, target, edt);
  // The Bone Chanter (M2) channels on a fallen Wardstone instead.
  if (e.kind === 'chanter') return chanterBrain(state, world, e, target, edt);
  if (e.kind === 'crownbearer') return crownbearerBrain(state, e, target, edt);
  if (e.kind === 'stoneSinger') return singerBrain(state, e, target, edt);
  // The Goblin Shaman (E1i) is a Wraith in its numbers, its circle a hex that bursts instead of Chilling.
  // A road's Hedge Witch (towns 3) is one too, her own numbers, her circle a burst of thorns.
  const burst = e.kind === 'shaman' ? tuning.shaman : e.kind === 'hedgeWitch' ? tuning.hedgeWitch : null;
  // The Druid Ruins' Rooted Cultist (towns 6) is one too, its circle a ring of vines that roots.
  const w = burst ?? (e.kind === 'rootedCultist' ? tuning.rootedCultist : tuning.wraith);
  const want: Intent = { x: 0, z: 0 };
  if (!target) return want;
  const dx = target.x - e.x;
  const dz = target.z - e.z;
  const dist = Math.hypot(dx, dz);
  switch (e.ai) {
    case 'chase': {
      const goal = navGoal(world, e, target);
      const gx = goal.x - e.x;
      const gz = goal.z - e.z;
      const gd = Math.max(Math.hypot(gx, gz), 1e-3);
      const routed = goal.x !== target.x || goal.z !== target.z;
      if (routed || dist > w.keepDistance + 2) {
        want.x = gx / gd;
        want.z = gz / gd;
      } else if (dist < w.keepDistance) {
        want.x = -dx / Math.max(dist, 1e-3);
        want.z = -dz / Math.max(dist, 1e-3);
      }
      e.yaw = turnToward(e.yaw, Math.atan2(dx, dz), w.turnRateDeg * DEG * edt);
      // It casts at what it can see (G5's B): a hero behind a tomb or a pillar is out of its sight.
      if (e.cooldown > 0 || dist > w.castRange || routed || !lineOfSight(world, e, target)) break;
      setAi(e, 'chant');
      e.tele = { shape: 'circle', x: target.x, z: target.z, radius: w.circleRadius, yaw: 0, arcDeg: 360 };
      telegraphed(state, e);
      break;
    }
    case 'chant': {
      e.yaw = turnToward(e.yaw, Math.atan2(e.tele.x - e.x, e.tele.z - e.z), w.turnRateDeg * DEG * edt);
      if (e.aiTime >= w.channelMs / 1000 + tuning.coop.lagGraceMs / 1000) {
        let caught = 0;
        for (const p of state.players) {
          if (tuning.debug.passiveEnemies || p.mode === 'down' || Math.hypot(p.x - e.tele.x, p.z - e.tele.z) > e.tele.radius) continue;
          // A dodge's i-frames slip it, as they slip a hit.
          if (heroInvulnerable(p)) continue;
          // It lands on the floor: a hero high enough in the air is over it, by the jump's rule.
          if (clearsLow(p, e.y)) continue;
          // The lag grace is already waited out above, so the burst lands now.
          if (burst) hurtHero(state, p, { damage: hitDamage(e, burst.circleDamage), fromX: e.tele.x, fromZ: e.tele.z, enemyId: e.id, late: true, ...typed('magic') });
          else if (e.kind === 'rootedCultist') rootHero(state, p);
          else chillHero(state, p);
          caught++;
        }
        state.events.push({ kind: 'circleLanded', enemyId: e.id, x: e.tele.x, z: e.tele.z, caught });
        e.tele.shape = 'none';
        setAi(e, 'recover');
        e.recoverTime = w.recoveryMs / 1000;
      }
      break;
    }
  }
  return want;
}

export type Brain = (state: SimState, world: World, e: EnemyState, target: PlayerState | null, edt: number) => Intent;

/**
 * One brain a role (E1a): every kind steps through its role's, so a dungeon type's roster is a
 * dressing of these. Shield, charger, caster, leader and elite arrive with their first enemies
 * (E1b to E1f); until then no kind is dressed as them.
 */
const ROLE_BRAINS: Partial<Record<EnemyRole, Brain>> = {
  fodder: gruntBrain,
  archer: archerBrain,
  heavy: bruteBrain,
  boss: wardenBrain,
  shield: shieldBrain,
  charger: chargerBrain,
  leader: leaderBrain,
  elite: eliteBrain,
  caster: casterBrain,
};

/** The brain a kind steps through: its role's. */
export function brainFor(kind: EnemyKind): Brain | undefined {
  // Each boss keeps a brain of its own (roles.ts): the Warden's is the role's.
  if (kind === 'king') return kingBrain;
  if (kind === 'gravehand') return gravehandBrain;
  if (kind === 'mason') return masonBrain;
  if (kind === 'grubnose') return grubnoseBrain;
  if (kind === 'briarHeart') return heartBrain;
  return ROLE_BRAINS[roleOf(kind)];
}

/** Cooldown after an attack, per kind. */
function attackCooldown(e: EnemyState): number {
  switch (e.kind) {
    case 'grunt':
      return tuning.grunt.attackCooldownMs / 1000;
    case 'archer':
      return tuning.archer.cooldownMs / 1000;
    case 'skirmisher':
      return tuning.skirmisher.cooldownMs / 1000;
    case 'cutter':
      return tuning.cutter.attackCooldownMs / 1000;
    case 'ghoul':
      return tuning.ghoul.attackCooldownMs / 1000;
    case 'bandit':
      return tuning.bandit.attackCooldownMs / 1000;
    case 'thornling':
      return tuning.thornling.attackCooldownMs / 1000;
    case 'knotling':
      return tuning.knotling.attackCooldownMs / 1000;
    case 'cultist':
      return tuning.cultist.cooldownMs / 1000;
    case 'banditArcher':
      return tuning.banditArcher.cooldownMs / 1000;
    case 'slinger':
      return tuning.slinger.cooldownMs / 1000;
    case 'briarSpitter':
      return tuning.briarSpitter.cooldownMs / 1000;
    case 'potlid':
      return tuning.potlid.attackCooldownMs / 1000;
    case 'nestSlinger':
      return tuning.nestSlinger.cooldownMs / 1000;
    case 'lootPile':
      return tuning.grubnose.pileRefillMs / 1000;
    case 'potlidCrew':
      return tuning.potlidCrew.attackCooldownMs / 1000;
    case 'brute':
      return tuning.brute.cooldownMs / 1000;
    case 'ogre':
      return tuning.ogre.cooldownMs / 1000;
    case 'mossbackTreant':
      return tuning.mossbackTreant.cooldownMs / 1000;
    case 'shieldbearer':
      return tuning.shieldbearer.attackCooldownMs / 1000;
    case 'banditGuard':
      return tuning.banditGuard.attackCooldownMs / 1000;
    case 'barkshield':
      return tuning.barkshield.attackCooldownMs / 1000;
    case 'barkElder':
      return tuning.barkElder.attackCooldownMs / 1000;
    case 'hound':
      return tuning.hound.cooldownMs / 1000;
    case 'rats':
      return tuning.rats.cooldownMs / 1000;
    case 'wolf':
      return tuning.wolf.cooldownMs / 1000;
    case 'tuskedBoar':
      return tuning.tuskedBoar.cooldownMs / 1000;
    case 'warPig':
      return tuning.warPig.cooldownMs / 1000;
    case 'priest':
      return tuning.priest.raiseEveryMs / 1000;
    case 'packLeader':
      return tuning.packLeader.cryEveryMs / 1000;
    case 'hornblower':
      return tuning.hornblower.rallyEveryMs / 1000;
    case 'groveSpeaker':
      return tuning.groveSpeaker.mendEveryMs / 1000;
    case 'chieftain':
      return tuning.chieftain.attackCooldownMs / 1000;
    case 'cantor':
      return tuning.cantor.raiseEveryMs / 1000;
    case 'knight':
      return tuning.knight.attackCooldownMs / 1000;
    case 'banditCaptain':
      return tuning.banditCaptain.attackCooldownMs / 1000;
    case 'thornWarden':
      return tuning.thornWarden.attackCooldownMs / 1000;
    case 'wraith':
      return tuning.wraith.cooldownMs / 1000;
    case 'shaman':
      return tuning.shaman.cooldownMs / 1000;
    case 'hedgeWitch':
      return tuning.hedgeWitch.cooldownMs / 1000;
    case 'rootedCultist':
      return tuning.rootedCultist.cooldownMs / 1000;
    case 'warden':
      return wardenPace(e).cooldownMs / 1000;
    case 'king':
      return kingPace(e).cooldownMs / 1000;
    case 'gravehand':
      return tuning.gravehand.cooldownMs / 1000;
    case 'grubnose':
      if (e.phase === 2) return tuning.grubnose.stringCooldownMs / 1000;
      return e.attack === 'sling' ? tuning.grubnose.cooldownMs / 2000 : tuning.grubnose.cooldownMs / 1000;
    case 'ironRing':
      return tuning.ironRing.cooldownMs / 1000;
    case 'silverRing':
      return tuning.silverRing.cooldownMs / 1000;
    case 'boneRing':
      return tuning.grunt.attackCooldownMs / 1000;
    case 'mason':
      return tuning.mason.cooldownMs / 1000;
    case 'briarHeart':
      return tuning.briarHeart.cooldownMs / 1000;
    case 'mortarGuard':
      return tuning.shieldbearer.attackCooldownMs / 1000;
    case 'chanter':
      return tuning.chanter.cooldownMs / 1000;
    case 'crownbearer':
      return tuning.crownbearer.cooldownMs / 1000;
    case 'stoneSinger':
      return tuning.stoneSinger.cooldownMs / 1000;
    case 'wardstone':
      return 1;
  }
}

/**
 * Remains a Bone Priest can raise (E1e): a fallen skeleton (fodder, archer or shield) while a living
 * Priest is in the room, kept past its death time until the Priest falls. Haunted's own rise comes
 * first, and one a Priest has raised does not rise again under Haunted.
 */
export function raisable(state: SimState, e: EnemyState): boolean {
  if (e.ai !== 'dead' || willRise(state, e)) return false;
  const role = roleOf(e.kind);
  if (role !== 'fodder' && role !== 'archer' && role !== 'shield') return false;
  // A Bone Priest raises bones: a goblin (E1i) or the Crypt's flesh stays down.
  if (GOBLINS.has(e.kind) || NOT_BONES.has(e.kind) || RUIN_FOLK.has(e.kind)) return false;
  return state.enemies.some((o) => roleOf(o.kind) === 'leader' && o.ai !== 'dead');
}

/** Haunted (P8): a fallen enemy that has not yet got up, and will. The Warden falls once. */
export function willRise(state: SimState, e: EnemyState): boolean {
  // A Wardstone is scenery (M1): only a Chanter stands it up again (M2).
  return state.floor?.modifier === 'haunted' && e.ai === 'dead' && !e.risen && roleOf(e.kind) !== 'boss' && e.kind !== 'wardstone';
}

export function stepEnemies(state: SimState, dt: number, world: World): void {
  const c = tuning.combat;

  for (const e of state.enemies) {
    const stats = enemyStats(e.kind);
    // Hitstop freezes everything, knockback included; a boss's stagger window still runs out (staggerClock).
    if (e.hitstop > 0) {
      e.hitstop = Math.max(0, e.hitstop - dt);
      if (staggerClock(e)) e.aiTime += dt;
      continue;
    }
    // Bleed perk ticks.
    if (e.bleedTicks > 0 && e.ai !== 'dead') {
      e.bleedTimer -= dt;
      if (e.bleedTimer <= 0) {
        e.bleedTicks--;
        e.bleedTimer = tuning.gear.bleedTickMs / 1000;
        damageEnemy(state, e, {
          attackerId: e.bleedOwner,
          damage: tuning.gear.bleedDamage,
          poise: 0,
          knockback: 0,
          heavy: false,
          dirX: 0,
          dirZ: 0,
          x: e.x,
          y: e.y + stats.height * 0.6,
          z: e.z,
          style: 'sword',
          dot: true,
        });
      }
    }
    // Venom Volley's poison (the builds pass).
    if (e.venom) stepVenom(state, e, stats.height);
    const kbFromX = e.x;
    const kbFromZ = e.z;
    let kx = e.kbx * dt;
    let kz = e.kbz * dt;
    // A launch slides up to a metre a tick: stop it at the wall rather than through it.
    const slide = Math.hypot(kx, kz);
    const free = sweptDistance(e.x, e.y, e.z, kx, kz, stats.radius, world.colliders);
    if (free < slide) {
      kx *= free / slide;
      kz *= free / slide;
      e.kbx = 0;
      e.kbz = 0;
    }
    e.x += kx;
    e.z += kz;
    const friction = Math.exp(-c.knockbackFriction * dt);
    e.kbx *= friction;
    e.kbz *= friction;
    if ((kx !== 0 || kz !== 0) && knockedOver(state, world, e, kbFromX, kbFromZ)) continue;
    if (e.armour !== undefined) {
      e.armour -= dt;
      if (e.armour <= 0 && !armourHeld(e)) {
        delete e.armour;
        delete e.armourTells;
      }
    }

    let slow = e.slowTime > 0 ? 1 - tuning.magicCombo.burstSlowFrac : 1;
    // A Pack Leader's war cry (E1i): the whole step quickens, wind-ups, recoveries and walking alike.
    if (e.quickUntil !== undefined) {
      if (e.quickUntil > state.time) slow *= tuning.packLeader.quickMult;
      else delete e.quickUntil;
    }
    if (e.rallyUntil !== undefined && e.rallyUntil <= state.time) delete e.rallyUntil;
    e.slowTime = Math.max(0, e.slowTime - dt);
    const edt = dt * slow;
    e.cooldown = Math.max(0, e.cooldown - edt);

    if (e.ai !== 'stagger' && e.ai !== 'dead') {
      e.poiseWait -= edt;
      if (e.poiseWait <= 0) e.poise = Math.min(stats.maxPoise, e.poise + c.poiseRegenPerSec * edt);
    }

    // Frozen solid: no thinking, no moving, no attack tokens.
    if (e.frozen > 0) {
      e.frozen = Math.max(0, e.frozen - dt);
      e.vx = 0;
      e.vz = 0;
      e.hasToken = false;
      e.tele.shape = 'none';
      if (e.ai !== 'dead' && e.ai !== 'stagger' && e.ai !== 'spawn' && e.ai !== 'roar') e.ai = 'chase';
      settle(state, world, e, e.x, e.z);
      continue;
    }
    if (e.flinch > 0) {
      e.flinch = Math.max(0, e.flinch - dt);
      e.vx = 0;
      e.vz = 0;
      settle(state, world, e, e.x, e.z);
      continue;
    }

    e.aiTime += staggerClock(e) ? dt : edt;
    const target = nearestTarget(state, e);
    if (!target) e.hasToken = false;
    let want: Intent = { x: 0, z: 0 };

    switch (e.ai) {
      case 'spawn':
        if (e.aiTime >= stats.spawnMs / 1000) setAi(e, 'chase');
        break;
      case 'dead':
        break;
      case 'stagger':
        if (e.aiTime >= c.staggerMs / 1000) {
          e.poise = stats.maxPoise;
          if ((roleOf(e.kind) === 'heavy' || roleOf(e.kind) === 'boss')) e.armour = staggerArmourS(state, e.kind);
          if (roleOf(e.kind) === 'boss' && tuning.bosses.armourTells > 0) e.armourTells = tuning.bosses.armourTells;
          setAi(e, 'chase');
        }
        break;
      case 'recover': {
        const pace = bossPace(state, e.kind);
        if (e.aiTime >= e.recoverTime * pace) {
          e.hasToken = false;
          // The King's crown, back in his hand while a Crownbearer channels (K1), is ready at once.
          const ready = e.kind === 'king' && e.attack === 'crown' && crownbearerChanting(state);
          e.cooldown = ready ? 0 : attackCooldown(e) * pace;
          bossAttackDone(e);
          setAi(e, 'chase');
        }
        break;
      }
      default:
        want = brainFor(e.kind)!(state, world, e, target, edt);
    }

    // Spread out from other enemies.
    for (const o of state.enemies) {
      if (o === e || o.ai === 'dead') continue;
      const ox = e.x - o.x;
      const oz = e.z - o.z;
      const od = Math.hypot(ox, oz);
      const room = (stats.radius + enemyStats(o.kind).radius) * 1.6;
      if (od > 0.01 && od < room) {
        const push = (room - od) / room;
        want.x += (ox / od) * push;
        want.z += (oz / od) * push;
      }
    }

    const len = Math.hypot(want.x, want.z);
    // The Briar Heart is rooted (its moveSpeed 0) until it tears free (towns 6, phase 3).
    const speed = (e.kind === 'briarHeart' && e.phase >= 3 ? tuning.briarHeart.uprootedSpeed : stats.moveSpeed) * Math.min(1.5, len) * slow;
    const tx = len > 1e-3 ? (want.x / len) * speed : 0;
    const tz = len > 1e-3 ? (want.z / len) * speed : 0;
    const dvx = tx - e.vx;
    const dvz = tz - e.vz;
    const dv = Math.hypot(dvx, dvz);
    const maxDv = STEER_ACCEL * dt;
    if (dv <= maxDv) {
      e.vx = tx;
      e.vz = tz;
    } else {
      e.vx += (dvx / dv) * maxDv;
      e.vz += (dvz / dv) * maxDv;
    }
    const fromX = e.x;
    const fromZ = e.z;
    // A Ranger's root (the builds pass) stops the walk only: knockback above still moves it.
    if (isRooted(state, e)) {
      e.vx = 0;
      e.vz = 0;
    }
    if (e.ai !== 'dead' && e.ai !== 'stagger' && e.ai !== 'spawn' && e.ai !== 'roar') {
      e.x += e.vx * dt;
      e.z += e.vz * dt;
    }
    // On a floor, a walk keeps to the ledge it is on while its target is up there too: circling for a
    // token on a 4 m gallery stepped it off the front, back to the stair's foot, over and over (7 Dec).
    const keepUp = !!world.level.dungeon && !!target && target.y > e.y - tuning.combat.stepHeight;
    settle(state, world, e, fromX, fromZ, keepUp);
  }

  stepLaunched(state);

  // Haunted (P8): each enemy gets up once, at half its health, a moment after it falls.
  for (const e of state.enemies) {
    if (!willRise(state, e) || e.aiTime < tuning.dungeon.hauntedRiseMs / 1000) continue;
    e.risen = true;
    e.hp = e.maxHp * tuning.dungeon.hauntedHp;
    e.poise = enemyStats(e.kind).maxPoise;
    setAi(e, 'spawn');
    state.events.push({ kind: 'enemyRose', enemyId: e.id, x: e.x, z: e.z });
  }
  // A fallen Wardstone lies where it fell while its Mason stands, for a Chanter to raise (M2).
  const mason = masonBinds(state);
  state.enemies = state.enemies.filter((e) => !(e.ai === 'dead' && e.aiTime >= enemyStats(e.kind).deathMs / 1000 && !willRise(state, e) && !raisable(state, e) && !(mason && e.kind === 'wardstone')));
}

/**
 * Push an enemy and a hero out of each other's bodies. Exported so a joiner's prediction can apply
 * the same push against the enemies as it last saw them (T2): the host does it in the enemy step,
 * which a joiner never runs, so every brush with an enemy used to correct the joiner's hero.
 */
export function separateBodies(e: EnemyState, p: PlayerState, world?: World): void {
  if (Math.abs(p.y - e.y) > LEVEL_GAP) return;
  // The edge rule (dungeon scale 5): a push never takes a hero over a drop. Prediction pushes against
  // enemies a snapshot old, so a push there is a guess; where the hero's share would cross an edge the
  // enemy gives way instead, on the host and in prediction alike.
  if (world?.level.dungeon?.heights) {
    const hx = p.x;
    const hz = p.z;
    const ex = e.x;
    const ez = e.z;
    separateBodies(e, p);
    if (groundHeight(world, p.x, p.z) < p.y - tuning.combat.stepHeight) {
      e.x = ex - (p.x - hx);
      e.z = ez - (p.z - hz);
      p.x = hx;
      p.z = hz;
    }
    return;
  }
  // The Gravehand floats over the party (H1): heroes walk under it.
  if (handAloft(e)) return;
  // Nor does it shove the hero in its grip.
  if (p.held?.by === e.id) return;
  const s = enemyStats(e.kind);
  const dx = e.x - p.x;
  const dz = e.z - p.z;
  const d = Math.hypot(dx, dz);
  const min = s.radius + tuning.movement.radius;
  if (d < min && d > 1e-4) {
    // Big enemies shove the hero more than they get shoved; the Briar Heart, rooted in the floor, not at all.
    const share = e.kind === 'briarHeart' ? 0 : roleOf(e.kind) === 'fodder' || roleOf(e.kind) === 'archer' ? 0.7 : 0.15;
    const overlap = min - d;
    if (e.kind === 'gravehand') {
      // It comes down on top of its hero (a slam, a grab), a whole body's overlap at once: by a wall,
      // that shove put the hero's middle into the stone, and their next step resolved them out through
      // its far side (Session 224). Its push on a hero is kept under their radius a tick, and the hand
      // takes the rest.
      const heroPush = Math.min(overlap * (1 - share), tuning.gravehand.shoveMaxM);
      e.x += (dx / d) * (overlap - heroPush);
      e.z += (dz / d) * (overlap - heroPush);
      p.x -= (dx / d) * heroPush;
      p.z -= (dz / d) * heroPush;
      return;
    }
    e.x += (dx / d) * overlap * share;
    e.z += (dz / d) * overlap * share;
    p.x -= (dx / d) * overlap * (1 - share);
    p.z -= (dz / d) * overlap * (1 - share);
  }
}

/**
 * Keep an enemy on walkable ground (no stepping up ledges or ramp sides),
 * out of walls and pillars, off the players, and archers on their ledge.
 */
function settle(state: SimState, world: World, e: EnemyState, fromX: number, fromZ: number, keepUp = false): void {
  const s = enemyStats(e.kind);
  // Up nothing taller than a lip; down a ledge, but (dungeon scale 5) never by its own feet over a drop deep
  // enough to fall, nor (`keepUp`) off higher ground its target stands on.
  const walkable = (x: number, z: number) => {
    const g = groundHeight(world, x, z);
    return g <= e.y + tuning.combat.stepHeight && g >= e.y - (keepUp ? tuning.combat.stepHeight : tuning.height.fallDepth);
  };
  if (!walkable(e.x, e.z)) {
    // Slide along the edge: keep the step's share along it. Undoing the whole step held a body walking
    // slantwise at a stair's side pressed there for good (a gallery room's party never reached, 7 Dec).
    if (walkable(e.x, fromZ)) e.z = fromZ;
    else if (walkable(fromX, e.z)) e.x = fromX;
    else {
      e.x = fromX;
      e.z = fromZ;
    }
  }
  const safeX = e.x;
  const safeZ = e.z;
  if (e.ai !== 'dead') {
    for (const p of state.players) separateBodies(e, p, world);
  }
  resolveCircle(e, s.radius, e.y + 0.3, e.y + s.height, world.colliders);
  // A body's push stops at a drop (the edge rule): a hero's shove once left a cultist standing alive at
  // a pit's bottom, and the room waited on it for good (7 Dec).
  if (groundHeight(world, e.x, e.z) < e.y - tuning.height.fallDepth) {
    e.x = safeX;
    e.z = safeZ;
  }
  if (e.kind === 'archer' && e.y > world.level.ledge.height - 0.1) {
    const l = world.level.ledge;
    e.x = clamp(e.x, l.minX + 0.6, l.maxX - 0.6);
    e.z = clamp(e.z, l.minZ + 0.6, l.maxZ - 0.6);
  }
  e.y = groundHeight(world, e.x, e.z);
}

/**
 * An enemy a blow has thrown over a drop deeper than `height.fallDepth` (dungeon scale 5; Michael, 4 Dec,
 * A: "an enemy that falls is gone"): it dies where it went over, so what it drops lies on the edge, not
 * down the pit. A boss is stopped at the edge instead: no fight is won by one shove. True when it fell.
 */
function knockedOver(state: SimState, world: World, e: EnemyState, fromX: number, fromZ: number): boolean {
  if (groundHeight(world, e.x, e.z) >= e.y - tuning.height.fallDepth) return false;
  e.x = fromX;
  e.z = fromZ;
  e.kbx = 0;
  e.kbz = 0;
  if (roleOf(e.kind) === 'boss' || e.ai === 'dead' || !isTargetable(e)) return false;
  state.events.push({ kind: 'enemyFell', enemyId: e.id, x: e.x, z: e.z });
  damageEnemy(state, e, { attackerId: '', damage: e.hp + 1, poise: 0, knockback: 0, heavy: false, dirX: 0, dirZ: 0, x: e.x, y: e.y, z: e.z, dot: true });
  return true;
}
