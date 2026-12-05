import { tuning } from '../config/tuning';
import { arena, buildWorld, type LevelDef, type World } from '../level/arena';
import { floorLevel, walkRoute } from '../level/floor';
import type { FloorSpec } from '../level/generate';
import { addPlayer, removePlayer } from '../sim/coop';
import { restartRun, skipToWave } from '../sim/run';
import { createSimState, stepSim } from '../sim/world';
import type { PlayerCommand, SimState } from '../sim/types';

/**
 * Scripted parties, played tick by tick through Hearthgate's fight and hashed (replay.test.ts).
 * They began as the parity scenarios that held Hearthgate's copy to the combat slice's to the bit;
 * since that line was retired (Michael, 3 Dec) they guard determinism: the same script twice, or
 * resumed from a JSON copy of its state as a browser resumes from a snapshot, must give the same
 * states to the bit. The bots read only the state and a seeded generator.
 */
export interface Scenario {
  name: string;
  ticks: number;
  /** Changes between ticks, as the host makes them: joins, leaves, debug skips. */
  at: Record<number, (s: SimState, world: World) => void>;
  seed: number;
  /** A generated floor to play instead of the arena; the bots walk its route between fights. */
  floor?: FloorSpec;
}

/** A loadout as the slice's Profile makes one: some levels, talents and gear, so those paths run. */
function loadout(name: string, level: number) {
  const xp = [0, 0, 120, 400, 900, 1600][level] ?? 0;
  return {
    name,
    xp: { sword: xp, bow: Math.floor(xp / 2), staff: xp },
    talents: { sword: { might: 1, q: 1 }, bow: { haste: 1 }, staff: { focus: 1, e: 1 } },
    mods: { damage: { sword: 0.1, bow: 0, staff: 0.05 }, poise: { sword: 0.1, bow: 0, staff: 0 }, maxHp: 20, cooldowns: 0.1, dodgeRecharge: 0.05, perks: ['bleed', 'chainBolt'] },
    maxHp: 120,
  };
}

const join = (id: string, level: number) => (s: SimState, world: World) => {
  addPlayer(s, world, id, loadout(id, level) as unknown as Parameters<typeof addPlayer>[3], true);
};

export const SCENARIOS: Scenario[] = [
  {
    // Through the gate and into the waves; a fourth player joins mid-fight and another leaves.
    name: 'party run',
    ticks: 9000,
    at: {
      0: (s, w) => {
        join('p1', 1)(s, w);
        join('p2', 3)(s, w);
        join('p3', 5)(s, w);
      },
      3600: join('p4', 2),
      6000: (s) => removePlayer(s, 'p2'),
    },
    seed: 0x5eed1,
  },
  {
    // The Warden from the debug skip, then a restart when the run ends, and the gate again.
    name: 'warden and restart',
    ticks: 9000,
    at: {
      0: (s, w) => {
        join('p1', 4)(s, w);
        join('p2', 4)(s, w);
      },
      120: (s, w) => skipToWave(s, w, 4),
    },
    seed: 0xbadd1e,
  },
  {
    // A generated floor's rooms, props and loot (what the arena never steps), room by room to the rest room.
    name: 'a floor',
    ticks: 9000,
    at: {
      0: (s, w) => {
        join('p1', 5)(s, w);
        join('p2', 3)(s, w);
        join('p3', 4)(s, w);
      },
    },
    seed: 0xf100d,
    floor: { seed: 202, pieces: 18, floor: 1, floors: 3 },
  },
  {
    // A run's last floor from outside its boss's hall (a jump-in's start): the boss rules and their drops.
    name: 'the last floor',
    ticks: 12000,
    at: {
      0: (s, w) => {
        join('p1', 5)(s, w);
        join('p2', 5)(s, w);
      },
    },
    seed: 0x1a57,
    floor: { seed: 909, pieces: 12, floor: 3, floors: 3, start: 'exit' },
  },
];

/** The bots' generator; `seed()` reads where it has got to, so a resumed play picks it up. */
function mulberry32(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, { seed: () => seed });
}

/** FNV-1a over a string: equal hashes mean equal JSON, and JSON keeps every float exactly. */
export function hashString(text: string, h = 0x811c9dc5): number {
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const STYLES = ['sword', 'bow', 'staff'] as const;

/** Per player: what they are doing for a few ticks, so swings chain and guards are held. */
interface BotMind {
  until: number;
  strafe: number;
  block: boolean;
  sprint: boolean;
  /** On a floor: the next point of the route from entrance to exit. */
  waypoint: number;
}

/** One tick's command for a bot: walk through the gate, then fight the nearest enemy with everything the hero has. */
function botCommand(s: SimState, id: string, rnd: () => number, mind: BotMind, entryZ: number, route: { x: number; z: number }[]): PlayerCommand {
  const me = s.players.find((p) => p.id === id)!;
  const cmd: PlayerCommand = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    dodge: false,
    attack: false,
    aimX: 0,
    aimZ: -1,
    swapTo: null,
    ability1: false,
    ability2: false,
    lockTarget: -1,
    jump: false,
    block: false,
    interact: false,
  };
  const downed = s.players.find((p) => p.mode === 'down' && p.id !== id && Math.hypot(p.x - me.x, p.z - me.z) < 6);
  if (s.run.phase === 'won' || s.run.phase === 'lost') return cmd;
  if (route.length) {
    // Between fights on a floor: on along the route, unless an enemy is near or a friend is down.
    const near = s.enemies.some((e) => e.ai !== 'dead' && Math.hypot(e.x - me.x, e.z - me.z) < 14);
    const at = route[Math.min(mind.waypoint, route.length - 1)];
    if (Math.hypot(at.x - me.x, at.z - me.z) < 1.5 && mind.waypoint < route.length - 1) mind.waypoint++;
    if (!near && !downed) {
      const dx = at.x - me.x;
      const dz = at.z - me.z;
      const d = Math.hypot(dx, dz) || 1;
      cmd.moveX = dx / d;
      cmd.moveZ = dz / d;
      cmd.aimX = cmd.moveX;
      cmd.aimZ = cmd.moveZ;
      cmd.sprint = rnd() < 0.5;
      cmd.jump = rnd() < 0.01;
      return cmd;
    }
  } else if (s.run.phase === 'ante') {
    // Into the arena (north is -z), spreading a little so nobody walks in a line.
    cmd.moveZ = me.z > entryZ - 4 ? -1 : 0;
    cmd.moveX = Math.sin(s.tick / 40 + id.charCodeAt(1)) * 0.4;
    cmd.sprint = rnd() < 0.5;
    cmd.jump = rnd() < 0.01;
    return cmd;
  }
  if (downed && me.mode !== 'down') {
    const dx = downed.x - me.x;
    const dz = downed.z - me.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 1.2) {
      cmd.moveX = dx / d;
      cmd.moveZ = dz / d;
    } else cmd.interact = true;
    return cmd;
  }
  let target = null as SimState['enemies'][number] | null;
  let best = Infinity;
  for (const e of s.enemies) {
    if (e.ai === 'dead') continue;
    const d = Math.hypot(e.x - me.x, e.z - me.z);
    if (d < best) {
      best = d;
      target = e;
    }
  }
  if (s.tick >= mind.until) {
    mind.until = s.tick + 20 + Math.floor(rnd() * 70);
    mind.strafe = rnd() < 0.5 ? -1 : 1;
    mind.block = rnd() < 0.15;
    mind.sprint = rnd() < 0.25;
  }
  if (!target) {
    // Between waves: wander toward the middle.
    const d = Math.hypot(me.x, me.z) || 1;
    if (d > 3) {
      cmd.moveX = -me.x / d;
      cmd.moveZ = -me.z / d;
    }
    cmd.aimX = cmd.moveX || 0;
    cmd.aimZ = cmd.moveZ || -1;
    return cmd;
  }
  const dx = target.x - me.x;
  const dz = target.z - me.z;
  const d = Math.hypot(dx, dz) || 1;
  cmd.aimX = dx / d;
  cmd.aimZ = dz / d;
  const reach = me.style === 'sword' ? 2.2 : 9;
  if (d > reach) {
    cmd.moveX = dx / d;
    cmd.moveZ = dz / d;
    cmd.sprint = mind.sprint;
  } else {
    // Circle the target.
    cmd.moveX = (-dz / d) * mind.strafe * 0.7;
    cmd.moveZ = (dx / d) * mind.strafe * 0.7;
    if (d < reach * 0.4 && me.style !== 'sword') {
      cmd.moveX -= (dx / d) * 0.6;
      cmd.moveZ -= (dz / d) * 0.6;
    }
  }
  cmd.block = mind.block;
  cmd.attack = !mind.block && rnd() < 0.3;
  cmd.dodge = rnd() < 0.015;
  cmd.jump = rnd() < 0.006;
  cmd.ability1 = rnd() < 0.008;
  cmd.ability2 = rnd() < 0.008;
  if (rnd() < 0.002) cmd.swapTo = STYLES[Math.floor(rnd() * 3)];
  if (rnd() < 0.5) cmd.lockTarget = target.id;
  return cmd;
}

export interface Trace {
  name: string;
  /** Hash of the whole state after every 60th tick, and after the last. */
  checkpoints: number[];
  /** Hash over every tick's state, folded. */
  all: number;
  /** Where the run got to, as a sanity line in the report. */
  summary: string;
  /** Where a play stopped by `onTick` can be taken up again. */
  resume?: Resume;
}

/** A play's state between two ticks, as plain data: the sim's, the bots' generator and their minds. */
export interface Resume {
  tick: number;
  state: string;
  rngSeed: number;
  minds: string;
}

/** The route point nearest a hero: where a party that starts partway (a jump's start) joins it. */
function nearest(route: { x: number; z: number }[], at: { x: number; z: number }): number {
  let best = 0;
  route.forEach((r, i) => {
    if (Math.hypot(r.x - at.x, r.z - at.z) < Math.hypot(route[best].x - at.x, route[best].z - at.z)) best = i;
  });
  return best;
}

/** The level a scenario plays and its world. */
export function scenarioLevel(sc: Scenario): { level: LevelDef; world: World } {
  const level = sc.floor ? floorLevel(sc.floor) : arena;
  return { level, world: buildWorld(level) };
}

/**
 * Play a scenario. `from` resumes one at a tick from a copy of its state (and the bots' generator
 * and minds), as a browser takes up a snapshot; `onTick` sees each tick's whole state as JSON, and
 * stops the play by returning false.
 */
export function playScenario(sc: Scenario, onTick?: (tick: number, json: string) => boolean | void, from?: Resume): Trace {
  const { level, world } = scenarioLevel(sc);
  const s: SimState = from ? JSON.parse(from.state) : createSimState(level, [], world);
  const rnd = mulberry32(from?.rngSeed ?? sc.seed);
  const minds = new Map<string, BotMind>(from ? JSON.parse(from.minds) : []);
  const route = level.dungeon ? walkRoute(level.dungeon, level.dungeon.def.entrance, level.dungeon.def.exit) : [];
  const dt = 1 / tuning.sim.tickRate;
  const checkpoints: number[] = [];
  let all = 0x811c9dc5;
  let phases = '';
  for (let t = from?.tick ?? 0; t < sc.ticks; t++) {
    sc.at[t]?.(s, world);
    // The slice's host restarted on a press of F once the run was over; the bots do it two seconds after.
    if (!sc.floor && (s.run.phase === 'won' || s.run.phase === 'lost') && s.run.timer > 2) restartRun(s, world);
    const commands: Record<string, PlayerCommand> = {};
    for (const p of s.players) {
      let mind = minds.get(p.id);
      if (!mind) minds.set(p.id, (mind = { until: 0, strafe: 1, block: false, sprint: false, waypoint: nearest(route, p) }));
      commands[p.id] = botCommand(s, p.id, rnd, mind, level.arenaEntryZ, route);
    }
    stepSim(s, commands, dt, world);
    const json = JSON.stringify(s);
    all = hashString(json, all);
    if (t % 60 === 59 || t === sc.ticks - 1) checkpoints.push(hashString(json));
    if (!phases.endsWith(s.run.phase)) phases += (phases ? '>' : '') + s.run.phase;
    if (onTick?.(t, json) === false) {
      const resume = { tick: t + 1, state: json, rngSeed: rnd.seed(), minds: JSON.stringify([...minds]) };
      return { name: sc.name, checkpoints, all, summary: '', resume };
    }
  }
  const alive = s.enemies.filter((e) => e.ai !== 'dead').length;
  const rooms = s.floor ? `; ${s.floor.cleared?.length ?? 0} rooms cleared` : '';
  return { name: sc.name, checkpoints, all, summary: `${phases}; wave ${s.run.wave}; ${s.players.length} players; ${alive} enemies up; ${s.nextId} ids${rooms}` };
}
