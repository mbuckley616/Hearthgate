import { enemyStats, tuning, type Style } from '../config/tuning';
import { readHenchWorn } from '../net/validate';
import { chasmWaypoint, type ChasmHall } from '../level/chasm';
import { heightWaypoint, ledgeAt, pitWaypoint, type Heights } from '../level/heights';
import { lavaAt, lavaWaypoint, type LavaStrip } from '../level/lava';
import type { Rect } from '../level/floor';
import { rectDistance } from '../level/setPieces';
import { abilityReady } from './abilities';
import { staminaReady } from './stamina';
import { lookOf, wornMods, type GearItem, type Worn } from './catalogue';
import { KIT_CLASS, heroAbilities, isHenchKit, kitOf, type HenchKit } from './classes';
import type { Loadout } from './coop';
import { emptyMods } from './gear';
import { isTargetable, nextRandom } from './combat';
import { roleOf } from './roles';
import { idleCommand, type EnemyState, type PlayerCommand, type PlayerState, type SimState } from './types';

/**
 * A henchman (P3; Michael, 28 Oct: henchmen only, no companions yet): a hero in a party slot with no
 * browser behind it. Its brain writes its PlayerCommand each tick from the sim state, so the fight,
 * the snapshots and everyone's views need nothing new; it runs on the server only, deterministic,
 * its few rolls from the sim's own rng.
 *
 * Each follows the party and fights the nearest enemy (or, now and then, one set up for a combo, to pay
 * it off): the sword closes and chains, the bow and the staff keep to their range and step back from
 * anything that comes close (P6). Each uses its abilities now and then, and goes to revive a downed
 * friend when nothing is threatening it. Standing in
 * an enemy's telegraph it notices only after tuning.hirelings.reactMs, then dodges out of it or raises
 * its guard. A player reacts sooner and always can, so a friend is still the better partner (the design
 * doc: below the Tavern's top tiers, henchmen are clearly worse than a competent human).
 */

/** What the brain remembers between ticks: the telegraph it is reacting to, and its guard. */
export interface HenchmanBrain {
  /** The enemy whose telegraph it stands in, or -1, and when it first stood there. */
  threat: number;
  seenAt: number;
  /** The last telegraph it has answered (dodged or guarded), so it answers each once. */
  answered: number;
  /** Sim time until which it holds its guard up. */
  guardUntil: number;
  /** Hired from a Tavern at its top tier (P10): it reads telegraphs quicker. */
  quick?: boolean;
  /** The highest level its Tavern lets it reach (P12): XP past it is not earned. */
  cap?: number;
  /**
   * The hero who hired it (the sim's player id), whom it keeps to while they stand: Michael's playtest
   * with Nick (15 Nov) had the hires follow whoever stood nearer. Unset, or that hero down or gone, it
   * keeps to the nearest.
   */
  leader?: string;
  /** Where and when it last started trying to walk, to tell when it is stuck (unstickHenchmen). */
  walkX?: number;
  walkZ?: number;
  walkSince?: number;
}

/**
 * The Tavern's hires (P10; Michael's mockup), one of each kit: who stands by Old Fenn's hearth. A class
 * each since the henchmen-as-classes item (`docs/progression.md`, "Henchmen are a class each").
 */
export const HIRES: Record<HenchKit, { name: string; title: string }> = {
  sword: { name: 'Garrick', title: 'Knight' },
  bow: { name: 'Bryn', title: 'Ranger' },
  staff: { name: 'Tamsin', title: 'Sorceress' },
  rogue: { name: 'Sable', title: 'Rogue' },
};

/** What the Rogue fights with when its hirer has given it no weapon: plain daggers (the gate: "a Rogue henchman fights with daggers"). */
const ROGUE_DAGGERS: GearItem = { uid: 'tavern-daggers', id: 'bronze-daggers', rarity: 'common', perk: null, bonus: null };

/** A henchman as it travels from room to room (P10): who it is, not where it stands. */
export interface HenchmanCard {
  name: string;
  /** Its kit (henchmen as classes): a style, or the Rogue. The field keeps its old name so an older room's card still reads. */
  style: HenchKit;
  xp: number;
  quick?: boolean;
  /** The Tavern's cap on its level (P12). */
  cap?: number;
  /** Who hired it, as the server's connection to them (a session id), set only by the server as it hands the party on. */
  leader?: string;
  /** Its health as it took the ring to the next floor (Michael, 4 Dec: a floor's ring heals nobody); absent, it arrives whole. */
  hp?: number;
  /** What it wears (Michael, 4 Dec), from its hirer's save; absent, it fights in the Tavern's plain kit. */
  worn?: Worn;
}

/**
 * The loadout a henchman fights with: its name, XP and class (its kit's), no talents, and what it
 * wears made into mods and a look by the player's own rules (wornMods, lookOf), so a sword on Garrick
 * counts as it would in the player's hand and is drawn on him the same way. A Rogue with no weapon given
 * holds the Tavern's plain daggers.
 */
export function henchmanLoadout(name: string, xp: Record<Style, number>, worn: Worn | undefined, kit?: HenchKit): Loadout {
  const held = kit === 'rogue' && !worn?.weapon ? { ...worn, weapon: ROGUE_DAGGERS } : worn;
  const mods = held ? wornMods(held) : emptyMods();
  const look = held ? lookOf(held) : [];
  return { name, xp: { ...xp }, mods, maxHp: tuning.combat.heroMaxHp + mods.maxHp, ...(kit ? { heroClass: KIT_CLASS[kit] } : {}), ...(look.length > 0 ? { look } : {}) };
}

export function henchmanCard(p: PlayerState): HenchmanCard {
  return { name: p.name, style: kitOf(p), xp: p.xp[p.style], ...(p.brain?.quick ? { quick: true } : {}), ...(p.brain?.cap ? { cap: p.brain.cap } : {}) };
}

/**
 * Whom a henchman keeps to: the hero who hired it while they stand, else the nearest standing hero
 * (never another henchman or a summon).
 */
export function leaderOf(state: SimState, h: PlayerState): PlayerState | null {
  // A summon keeps to its Necromancer the same way.
  const want = h.brain?.leader ?? h.summon?.owner;
  const hirer = want === undefined ? undefined : state.players.find((p) => p.id === want && !p.henchman && p.mode !== 'down');
  if (hirer) return hirer;
  let best: PlayerState | null = null;
  for (const p of state.players) {
    if (p.henchman || p.mode === 'down') continue;
    if (!best || Math.hypot(p.x - h.x, p.z - h.z) < Math.hypot(best.x - h.x, best.z - h.z)) best = p;
  }
  return best;
}

/** Cards from a room's create options (the server's own), each field checked. */
export function readHenchmanCards(v: unknown): HenchmanCard[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((c) => {
    if (typeof c !== 'object' || c === null) return [];
    const o = c as Record<string, unknown>;
    if (typeof o.name !== 'string' || !isHenchKit(o.style) || typeof o.xp !== 'number' || !Number.isFinite(o.xp)) return [];
    const cap = typeof o.cap === 'number' && Number.isInteger(o.cap) && o.cap >= 1 ? { cap: o.cap } : {};
    const leader = typeof o.leader === 'string' && o.leader.length > 0 && o.leader.length <= 64 ? { leader: o.leader } : {};
    const hp = typeof o.hp === 'number' && Number.isFinite(o.hp) && o.hp > 0 ? { hp: o.hp } : {};
    const read = o.worn === undefined ? null : readHenchWorn(o.worn, o.style);
    const worn = read && Object.keys(read).length > 0 ? { worn: read } : {};
    return [{ name: o.name.slice(0, 16), style: o.style, xp: Math.max(0, o.xp), ...(o.quick === true ? { quick: true } : {}), ...cap, ...leader, ...hp, ...worn }];
  });
}

/** Whether this point stands inside an enemy's telegraph, with a hero's radius of slack. */
export function inTelegraph(e: EnemyState, x: number, z: number): boolean {
  const t = e.tele;
  const r = tuning.movement.radius;
  if (t.shape === 'none') return false;
  if (t.shape === 'circle') return Math.hypot(x - t.x, z - t.z) <= t.radius + r;
  if (t.shape === 'cone') {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d > t.radius + r) return false;
    const off = Math.atan2(x - t.x, z - t.z) - t.yaw;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= ((t.arcDeg / 2) * Math.PI) / 180 + 0.15;
  }
  // A line: from the enemy along its yaw for the telegraph's length.
  const fx = Math.sin(t.yaw);
  const fz = Math.cos(t.yaw);
  const along = (x - e.x) * fx + (z - e.z) * fz;
  if (along < 0 || along > t.radius + r) return false;
  return Math.abs((x - e.x) * fz - (z - e.z) * fx) <= r + 0.5;
}

/**
 * A henchman pressing into a corner it cannot path round (the brain walks straight at what it wants)
 * is put beside its player once it has tried for long enough. Standing still to shoot is not trying:
 * only a command that moves counts. Server only, in the sim's step, after the doors.
 */
export function unstickHenchmen(state: SimState, commands: Record<string, PlayerCommand>): void {
  const c = tuning.hirelings;
  for (const h of state.players) {
    const b = h.brain;
    if (!h.henchman || !b || h.mode === 'down') continue;
    const cmd = commands[h.id];
    const trying = !!cmd && Math.hypot(cmd.moveX, cmd.moveZ) > 0.1;
    if (!trying || b.walkSince === undefined || Math.hypot(h.x - b.walkX!, h.z - b.walkZ!) > c.stuckMoveM) {
      b.walkX = h.x;
      b.walkZ = h.z;
      // State is plain data: an unset field is deleted, not undefined.
      if (trying) b.walkSince = state.time;
      else delete b.walkSince;
      continue;
    }
    if ((state.time - b.walkSince) * 1000 < c.stuckMs) continue;
    delete b.walkSince;
    const leader = leaderOf(state, h);
    if (!leader || Math.hypot(leader.x - h.x, leader.z - h.z) <= c.followDistance + 1) continue;
    // On the player's own spot and height: the spacing steps it apart, and the walls it then meets are theirs.
    h.x = leader.x;
    h.z = leader.z;
    h.y = leader.y;
    h.vx = 0;
    h.vz = 0;
  }
}

/** A floor's lava room, for a henchman's brain: its strips and the room's floor they lie in. */
export interface LavaRoom {
  strips: readonly LavaStrip[];
  inner: Rect;
}

/** The floor's lava room, or null: what HostSession hands the brain. */
export function lavaRoomOf(lava: readonly LavaStrip[] | undefined, pieces: readonly { inner: Rect }[] | undefined): LavaRoom | null {
  if (!lava?.length || !pieces) return null;
  const room = pieces[lava[0].piece];
  return room ? { strips: lava, inner: room.inner } : null;
}

/** The command a henchman gives itself this tick. */
export function henchmanCommand(state: SimState, h: PlayerState, chasm?: ChasmHall | null, heights?: Heights | null, lava?: LavaRoom | null): PlayerCommand {
  const cmd = brainCommand(state, h, chasm, heights, lava);
  if (lava && h.mode !== 'down') offLava(cmd, h, lava);
  return cmd;
}

/** How far a henchman's body is from the nearest lava (0 inside a strip). */
function lavaDistance(lava: LavaRoom, x: number, z: number): number {
  return Math.min(...lava.strips.map((l) => rectDistance(l, x, z)));
}

/**
 * The last word on a henchman's feet near lava (Michael, 7 Dec: henchmen "should actively avoid it,
 * and take damage if they touch it"): one standing in it walks to the nearest stone; otherwise no step,
 * back-step or roll takes its body nearer the lava than a radius (or nearer than it stands, pressed to
 * an edge). A move that would is tried along each axis alone, then dropped; a roll that would becomes
 * a raised guard.
 */
function offLava(cmd: PlayerCommand, h: PlayerState, lava: LavaRoom): void {
  const r = tuning.movement.radius;
  if (h.grounded && lavaAt(lava.strips, h.x, h.y, h.z)) {
    // Out by the shortest way: the nearest point on a ring round it that is clear stone in the room.
    // In the room, a body's width inside its walls: a strip along a wall is nearer the stone past the
    // wall than the room's own, and a henchman sent there slides along the wall in the lava (the
    // ember-lake demo's bow, 19 Dec).
    const i = lava.inner;
    let best: { x: number; z: number } | null = null;
    for (let ring = 1; ring <= 8 && !best; ring++)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = h.x + Math.cos(a) * ring * 0.5;
        const z = h.z + Math.sin(a) * ring * 0.5;
        if (x < i.minX + r || x > i.maxX - r || z < i.minZ + r || z > i.maxZ - r) continue;
        if (lavaDistance(lava, x, z) > r) {
          best = { x, z };
          break;
        }
      }
    if (best) {
      const d = Math.hypot(best.x - h.x, best.z - h.z) || 1;
      cmd.moveX = (best.x - h.x) / d;
      cmd.moveZ = (best.z - h.z) / d;
      cmd.dodge = false;
    }
    return;
  }
  if (Math.abs(h.y - lava.strips[0].y) > 0.3) return;
  const now = lavaDistance(lava, h.x, h.z);
  const keep = Math.min(r, now - 0.02);
  const safe = (mx: number, mz: number, ahead: number) => {
    const d = Math.hypot(mx, mz);
    if (d < 1e-6) return true;
    // Sampled along the way, so a roll cannot pass over a strip either.
    for (let t = 0.25; t <= ahead + 1e-9; t += 0.25) if (lavaDistance(lava, h.x + (mx / d) * t, h.z + (mz / d) * t) < keep) return false;
    return true;
  };
  // A blink lands at its windup's end along that tick's stick, or the way it faces without one: while
  // one is winding up, the stick points along a line clear of lava (or the walk check below would drop
  // it, and the blink go the way it faced, into the strip: the ember-lake demo's staff, 21 Dec).
  if (h.mode === 'ability' && h.ability === 'blink' && !h.abilityFired) {
    const still = Math.hypot(cmd.moveX, cmd.moveZ) <= 0.1;
    const base = still ? h.yaw : Math.atan2(cmd.moveX, cmd.moveZ);
    for (let k = 0; k < 16; k++) {
      const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      if (!safe(Math.sin(a), Math.cos(a), tuning.abilities.blinkDistance)) continue;
      if (k > 0 || still) {
        cmd.moveX = Math.sin(a);
        cmd.moveZ = Math.cos(a);
      }
      return;
    }
    return;
  }
  // A leap is a roll by another name: the bow's backflip off its aim, a charge along it. One that would
  // land in the lava is not pressed (the ember-lake demo's bow backflipped into the strip by the wall).
  for (const slot of [0, 1] as const) {
    if (!(slot === 0 ? cmd.ability1 : cmd.ability2)) continue;
    const kind = heroAbilities(h)[slot];
    const a = tuning.abilities;
    // A blink goes along the stick, or the way it faces without one (`stepAbility`), and a wall can
    // stop it anywhere short, so one with lava anywhere on its line is not pressed: the ember-lake
    // demo's staff blinked 7 m into the strip twice in one fight (the critic, 21 Dec).
    if (kind === 'blink') {
      const still = Math.hypot(cmd.moveX, cmd.moveZ) <= 0.1;
      if (!safe(still ? Math.sin(h.yaw) : cmd.moveX, still ? Math.cos(h.yaw) : cmd.moveZ, a.blinkDistance)) {
        if (slot === 0) cmd.ability1 = false;
        else cmd.ability2 = false;
      }
      continue;
    }
    const leap = kind === 'disengage' ? -a.disengageDistance : kind === 'charge' ? a.chargeDistance : 0;
    if (leap && !safe(Math.sign(leap) * cmd.aimX, Math.sign(leap) * cmd.aimZ, Math.abs(leap))) {
      if (slot === 0) cmd.ability1 = false;
      else cmd.ability2 = false;
    }
  }
  if (cmd.dodge && !safe(cmd.moveX, cmd.moveZ, tuning.dodge.distance)) {
    cmd.dodge = false;
    cmd.block = true;
    cmd.moveX = 0;
    cmd.moveZ = 0;
    return;
  }
  if (safe(cmd.moveX, cmd.moveZ, 0.75)) return;
  if (Math.abs(cmd.moveX) > 1e-6 && safe(cmd.moveX, 0, 0.75)) cmd.moveZ = 0;
  else if (Math.abs(cmd.moveZ) > 1e-6 && safe(0, cmd.moveZ, 0.75)) cmd.moveX = 0;
  else {
    cmd.moveX = 0;
    cmd.moveZ = 0;
  }
  cmd.sprint = false;
}

function brainCommand(state: SimState, h: PlayerState, chasm?: ChasmHall | null, heights?: Heights | null, lava?: LavaRoom | null): PlayerCommand {
  const cmd = idleCommand();
  if (h.mode === 'down') return cmd;
  const c = tuning.hirelings;
  const b = (h.brain ??= { threat: -1, seenAt: 0, answered: -1, guardUntil: -1 });
  const toward = (x: number, z: number) => {
    const dx = x - h.x;
    const dz = z - h.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d, d };
  };
  // Where to walk for (x, z): straight, or by a bridge when the chasm hall's drop is between (dungeon scale 4).
  const walkTo = (x: number, z: number) => {
    const over = chasm ? chasmWaypoint(chasm, h, { x, z }, tuning.movement.radius) : null;
    if (over) return toward(over.x, over.z);
    // A room with height (dungeon scale 5): by the stair to another level, and round a pit, never a jump.
    if (heights) {
      const goal = heightWaypoint(heights, h, { x, z }) ?? { x, z };
      const round = pitWaypoint(heights.pits, h, goal, tuning.movement.radius);
      return round ? toward(round.x, round.z) : toward(goal.x, goal.z);
    }
    // The lava room (D6, the ember lake): round the strips by their corners, never across, from inside the room.
    if (lava) {
      const i = lava.inner;
      if (h.x > i.minX - 0.5 && h.x < i.maxX + 0.5 && h.z > i.minZ - 0.5 && h.z < i.maxZ + 0.5) {
        const by = lavaWaypoint(lava.strips, i, h, { x, z }, tuning.movement.radius);
        if (by) return toward(by.x, by.z);
      }
    }
    return toward(x, z);
  };

  // A telegraph it stands in: noticed late, answered once, by a dodge out of it or a raised guard.
  const threat = state.enemies.find((e) => e.ai === 'windup' && inTelegraph(e, h.x, h.z));
  if (threat) {
    if (b.threat !== threat.id) {
      b.threat = threat.id;
      b.seenAt = state.time;
    }
    if (b.answered !== threat.id && (state.time - b.seenAt) * 1000 >= c.reactMs * (b.quick ? c.quickReact : 1)) {
      b.answered = threat.id;
      // A dodge it cannot pay (out of stamina) is a guard instead, as a player's would have to be.
      if (nextRandom(state) < c.dodgeChance && staminaReady(h)) {
        const away = toward(threat.x, threat.z);
        cmd.moveX = -away.x;
        cmd.moveZ = -away.z;
        cmd.aimX = -away.x;
        cmd.aimZ = -away.z;
        cmd.dodge = true;
        return cmd;
      }
      b.guardUntil = state.time + c.guardMs / 1000;
    }
  } else b.threat = -1;
  if (b.guardUntil > state.time && threat) {
    const at = toward(threat.x, threat.z);
    cmd.aimX = at.x;
    cmd.aimZ = at.z;
    cmd.block = true;
    return cmd;
  }

  // A friend down (P6): go to them and hold talk until they are up, players before other henchmen.
  if (!threat) {
    const down = state.players
      .filter((p) => p !== h && p.mode === 'down' && (p.bleed === undefined || p.bleed > 0))
      .sort((p, q) => Number(!!p.henchman) - Number(!!q.henchman) || Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z))[0];
    if (down) {
      const at = toward(down.x, down.z);
      cmd.aimX = at.x;
      cmd.aimZ = at.z;
      if (at.d > tuning.coop.reviveRadius - 0.3) {
        const go = walkTo(down.x, down.z);
        cmd.moveX = go.x;
        cmd.moveZ = go.z;
        cmd.sprint = at.d > 4 && canSprint(h);
      } else cmd.interact = true;
      return cmd;
    }
  }

  // The party it keeps to: its hirer, or the nearest standing player who is not a henchman.
  const leader = leaderOf(state, h);

  // Up on a gallery or its stair, or with its enemy there (dungeon scale 6): a shot pitches to the foe
  // and a sword walks round by the stair, so the level between counts for nothing. A party held up
  // there once watched the room's last enemies below for good (7 Dec).
  const raised = (b: { x: number; z: number }) => !!heights && (ledgeAt(heights, b.x, b.z) >= 0 || heights.stairs.some((s) => b.x > s.minX && b.x < s.maxX && b.z > s.minZ && b.z < s.maxZ));
  // Its enemy: the nearest that it or its leader is close to.
  const shoots = (e: EnemyState) => roleOf(e.kind) === 'archer' || roleOf(e.kind) === 'caster';
  // One that shoots counts as far as it can shoot, or it holds past the aggro range and is never answered.
  const near = (e: EnemyState, x: number, z: number) => Math.hypot(e.x - x, e.z - z) <= (shoots(e) ? Math.max(c.aggroRange, c.answerShotRange) : c.aggroRange);
  const foes = state.enemies
    .filter((e) => isTargetable(e) && (Math.abs(e.y - h.y) < 1.5 || raised(e) || raised(h)) && (near(e, h.x, h.z) || (leader && near(e, leader.x, leader.z))))
    .sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z));
  // Now and then it turns on one someone has set up (P6): a combo to pay off. Which ticks it does so
  // comes from the tick and its own id, so it needs no roll.
  const marked = foes.find((e) => e.shatterUntil > state.time || e.skewerUntil > state.time || e.detonateUntil > state.time);
  const seed = Number(h.id.replace(/\D/g, '')) * 37;
  const target = marked && (state.tick + seed) % 100 < c.comboChance * 100 ? marked : foes[0];
  if (target) {
    const at = toward(target.x, target.z);
    cmd.aimX = at.x;
    cmd.aimZ = at.z;
    cmd.lockTarget = target.id;
    const ranged = h.style !== 'sword';
    const range = h.style === 'bow' ? c.bowRange : h.style === 'staff' ? c.staffRange : c.reach + enemyStats(target.kind).radius;
    if (ranged && at.d < c.rangedMin) {
      // Too close for a bow or a staff: step back, still facing it.
      cmd.moveX = -at.x;
      cmd.moveZ = -at.z;
    } else if (at.d > range) {
      const go = walkTo(target.x, target.z);
      cmd.moveX = go.x;
      cmd.moveZ = go.z;
      cmd.sprint = at.d > range + 6 && canSprint(h);
    }
    spread(state, h, cmd);
    const inReach = at.d <= range + (ranged ? 1 : 0);
    if (inReach && state.tick % Math.max(1, Math.round(c.attackEveryTicks)) === 0) cmd.attack = true;
    // Its abilities, now and then.
    if (inReach && state.tick % Math.max(1, Math.round(c.abilityCheckTicks)) === 0) {
      for (const slot of [0, 1] as const) {
        if (!abilityReady(h, slot) || nextRandom(state) >= c.abilityChance) continue;
        if (slot === 0) cmd.ability1 = true;
        else cmd.ability2 = true;
        break;
      }
    }
    return cmd;
  }

  // Nothing to fight: keep up with the party.
  if (leader) {
    const at = toward(leader.x, leader.z);
    if (at.d > c.followDistance) {
      const go = walkTo(leader.x, leader.z);
      cmd.moveX = go.x;
      cmd.moveZ = go.z;
      cmd.aimX = at.x;
      cmd.aimZ = at.z;
      cmd.sprint = at.d > 8 && canSprint(h);
    }
  }
  spread(state, h, cmd);
  return cmd;
}

/**
 * The three bars (the henchmen-as-classes item): a henchman sprints only while its stamina stays above
 * `hirelings.sprintKeep`, so a run to catch up never leaves it without the dodge a telegraph asks for.
 * Its abilities already wait on Magicka (`abilityReady`).
 */
export function canSprint(h: PlayerState): boolean {
  return staminaReady(h) && h.stamina > tuning.hirelings.sprintKeep;
}

/**
 * Step apart from any hero standing too close: hired together and following one leader, henchmen
 * otherwise walk the same line to the same spot and are drawn as one figure. Two on the very same
 * point part along a direction from their ids, so the sim stays free of rolls.
 */
function spread(state: SimState, h: PlayerState, cmd: PlayerCommand): void {
  const gap = tuning.hirelings.spacing;
  let px = 0;
  let pz = 0;
  for (const o of state.players) {
    if (o === h || o.mode === 'down') continue;
    const dx = h.x - o.x;
    const dz = h.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d >= gap) continue;
    const w = (gap - d) / gap;
    if (d > 1e-3) {
      px += (dx / d) * w;
      pz += (dz / d) * w;
    } else {
      // The golden angle apart for each id, so a whole stack fans out rather than pairing off.
      const a = (Number(h.id.replace(/\D/g, '')) || 0) * 2.39996;
      px += Math.sin(a) * w;
      pz += Math.cos(a) * w;
    }
  }
  if (px === 0 && pz === 0) return;
  const x = cmd.moveX + px;
  const z = cmd.moveZ + pz;
  const len = Math.hypot(x, z);
  cmd.moveX = len > 1 ? x / len : x;
  cmd.moveZ = len > 1 ? z / len : z;
}
