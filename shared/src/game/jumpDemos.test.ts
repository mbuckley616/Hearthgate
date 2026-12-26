import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION } from '../net/protocol';
import { emptyMods } from '../sim/gear';
import { idleCommand, type PlayerCommand } from '../sim/types';
import { demoClock, demoFightOn, demoHomeStick, demoStepAt, JUMPS, type DemoStep, type DemoWait } from './jumps';
import { FloorRules } from './room/FloorRules';
import type { Lobby, RoomLink } from './room/RoomRules';

// A jump's clip (docs/jump-ins.md, the desktop runner) is 45 to 60 s of its `&demo`: the scripted keys
// for a few seconds, then nobody at the keys. The 19 Dec batch's runner found three demos wiping
// inside the clip, so most of it was the defeat card. This plays each fight demo through the room as
// the page would send it (the stick turned by a camera behind the hero, a fresh attack press every
// half second as `JumpDemo` makes), then stands still, and requires the party to be standing at 50 s.

const TICK = 1 / 60;

function room(jump: string) {
  const lobby = { create: async () => 'X', find: () => undefined, reserve: async () => ({ seat: 's', peer: 'p' }), purses: new Map() } as Lobby<string>;
  const link: RoomLink<string> = {
    code: 'DEMO',
    lobby,
    cheats: false,
    send: () => {},
    peers: () => ['a'],
    log: () => {},
    error: () => {},
    now: () => 0,
    random: () => 0.5,
    after: () => {},
    keepOpen: () => {},
    close: () => {},
  };
  const rules = new FloorRules(link, { jump });
  rules.open({ jump });
  rules.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout: { name: 'a', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 } });
  return rules;
}

/**
 * The command `JumpDemo` and `Game.buildCommand` make at time `t`, the camera behind the hero at `yaw`;
 * `hero` is where it stands and `home` where it stood as the demo began (kept in `home.at`).
 */
function demoCommand(
  steps: readonly DemoStep[],
  t: number,
  yaw: number,
  hero: { x: number; z: number },
  home: { at?: { x: number; z: number }; wait?: DemoWait },
  fightOn: boolean,
): PlayerCommand {
  const cmd = idleCommand();
  home.wait ??= { held: 0 };
  const waiting = !home.wait.done;
  const now = demoStepAt(steps, demoClock(steps, t, home.wait, fightOn));
  if (waiting && home.wait.done && steps.some((d) => d.untilFight)) home.at = { x: hero.x, z: hero.z };
  if (!now) return cmd;
  const { step: s, at } = now;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = -fz, rz = fx;
  home.at ??= { x: hero.x, z: hero.z };
  const [x, y] = s.home ? (home.at ? demoHomeStick(hero, home.at, { x: fx, z: fz }, { x: rx, z: rz }) : [0, 0]) : (s.move ?? [0, 0]);
  cmd.moveX = fx * y + rx * x;
  cmd.moveZ = fz * y + rz * x;
  cmd.aimX = fx;
  cmd.aimZ = fz;
  const starting = at < TICK;
  if (s.attack) {
    cmd.attackHeld = true;
    if (starting || Math.floor((at + TICK) / 0.5) !== Math.floor(at / 0.5)) cmd.attack = true;
  }
  if (s.block) cmd.block = true;
  if (s.dodge && starting) cmd.dodge = true;
  return cmd;
}

/** Seconds until the party is wiped (every hero and henchman down or out, or the run lost), or null for none inside `seconds`. */
export function demoWipesAt(jump: string, seconds: number, watch?: (t: number, host: FloorRules<string>['host']) => void): number | null {
  const rules = room(jump);
  const host = rules.host;
  const me0 = host.sim.players.find((p) => !p.henchman)!;
  const yaw = me0.yaw;
  const home = {};
  for (let n = 0; n < seconds * 60; n++) {
    const t = n * TICK;
    const steps = JUMPS.find((j) => j.id === jump)!.demo;
    const me = host.sim.players.find((p) => p.id === me0.id) ?? me0;
    rules.onMessage('a', { k: 'input', cmds: [{ seq: n + 1, cmd: demoCommand(steps, t, yaw, me, home, demoFightOn(host.sim.floor)) }] });
    host.tick();
    watch?.(t, host);
    const party = host.sim.players.filter((p) => !p.summon);
    if (host.sim.run.phase === 'lost' || party.every((p) => p.mode === 'down' || p.hp <= 0)) return t;
  }
  return null;
}

describe('jump demos', () => {
  // The critic, 21 Dec: the fixed walk stopped short of the room, and the staff blinked into the lava.
  it('ember-lake: the fight starts on the walk in, and the knight and the staff never burn', () => {
    let fightAt: number | null = null;
    const burnt = new Set<string>();
    expect(
      demoWipesAt('ember-lake', 60, (t, host) => {
        if (fightAt === null && (host.sim.floor?.fights ?? 0) > 0) fightAt = t;
        for (const p of host.sim.players) if (p.burn != null && (!p.henchman || p.style === 'staff')) burnt.add(p.henchman ? p.style : 'hero');
      }),
    ).toBeNull();
    expect(fightAt).not.toBeNull();
    expect(fightAt!).toBeLessThan(4.5);
    expect([...burnt]).toEqual([]);
  });

  for (const j of JUMPS.filter((j) => !j.village && !j.road && j.demo.some((s) => s.attack))) {
    it(`${j.id}: the party is still standing 50 s into its clip`, () => {
      expect(demoWipesAt(j.id, 50)).toBeNull();
    });
  }
});
