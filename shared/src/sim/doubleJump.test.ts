import { describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { arena, buildWorld } from '../level/arena';
import { addPlayer, type Loadout } from './coop';
import { emptyMods } from './gear';
import { canAirJump, canGlide } from './player';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from './types';
import { createSimState, stepSim } from './world';

/*
 * Dungeon scale 7, the Double Jump card (`docs/dungeon-scale.md` step 3): Jump pressed in the air jumps
 * again, once a time off the ground, for a hero who learned the card. Gate: a 1.8 m ledge reached (the
 * arena's), and the same steps however the state was taken up.
 */

const world = buildWorld(arena);
const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };

function scene(card: boolean): { s: SimState; p: PlayerState } {
  const s = createSimState(arena, [], world);
  const p = addPlayer(s, world, 'p1', loadout, false);
  // Below the middle of the arena's ledge (1.8 m, front at z -11.5), clear of its ramps and pillars.
  Object.assign(p, { x: 0, z: -9.5, yaw: Math.PI, heroClass: 'knight', cards: card ? ['shared.double-jump'] : [] });
  return { s, p };
}

const north = (extra: Partial<PlayerCommand> = {}): PlayerCommand => ({ ...idleCommand(), moveZ: -1, aimZ: -1, ...extra });

/** Jump, press again near the top of the rise, and keep walking at the ledge for two seconds. */
function hopOnto(s: SimState, p: PlayerState, cmds: (t: number) => Partial<PlayerCommand>): number {
  let peak = 0;
  for (let t = 0; t < 120; t++) {
    stepSim(s, { p1: north(cmds(t)) }, DT, world);
    peak = Math.max(peak, p.y);
  }
  return peak;
}

const atApex = (t: number): Partial<PlayerCommand> => (t === 0 || t === 16 ? { jump: true } : {});

describe('the Double Jump card (dungeon scale 7)', () => {
  it('jumps again in the air and reaches the arena\'s 1.8 m ledge', () => {
    const { s, p } = scene(true);
    const peak = hopOnto(s, p, atApex);
    expect(peak).toBeGreaterThan(tuning.jump.height + 0.8);
    expect(p.grounded).toBe(true);
    expect(p.y).toBeCloseTo(arena.ledge.height, 3);
    expect(p.z).toBeLessThan(arena.ledge.maxZ);
    expect(p.airJumps).toBeUndefined();
  });

  it('does nothing without the card: the ledge stays out of reach', () => {
    const { s, p } = scene(false);
    const peak = hopOnto(s, p, atApex);
    expect(peak).toBeLessThan(tuning.jump.height + 0.05);
    expect(p.y).toBe(0);
    expect(p.z).toBeGreaterThan(arena.ledge.maxZ);
  });

  it('jumps once in the air until the feet touch ground again', () => {
    const { s, p } = scene(true);
    Object.assign(p, { x: 0, z: 0 + 5 });
    const presses = (t: number): Partial<PlayerCommand> => (t === 0 || t === 10 || t === 20 || t === 30 ? { jump: true } : {});
    let airJumps = 0;
    for (let t = 0; t < 40; t++) {
      stepSim(s, { p1: { ...idleCommand(), ...presses(t) } }, DT, world);
      airJumps += s.events.filter((e) => e.kind === 'airJump').length;
    }
    expect(airJumps).toBe(1);
    expect(p.airJumps).toBe(1);
    for (let t = 0; t < 120 && !p.grounded; t++) stepSim(s, { p1: idleCommand() }, DT, world);
    expect(p.grounded).toBe(true);
    expect(p.airJumps).toBeUndefined();
    // Landed, the card is fresh again.
    stepSim(s, { p1: { ...idleCommand(), jump: true } }, DT, world);
    stepSim(s, { p1: idleCommand() }, DT, world);
    expect(canAirJump(p)).toBe(true);
  });

  it('is a hero\'s alone: a henchman with the card never jumps in the air', () => {
    const { p } = scene(true);
    Object.assign(p, { grounded: false, henchman: true });
    expect(canAirJump(p)).toBe(false);
    Object.assign(p, { henchman: undefined, heroClass: undefined });
    expect(canAirJump(p)).toBe(false);
  });

  it('steps the same from a JSON copy taken mid-air, as a browser takes up a snapshot', () => {
    const a = scene(true);
    for (let t = 0; t < 20; t++) stepSim(a.s, { p1: north(atApex(t)) }, DT, world);
    expect(a.p.airJumps).toBe(1);
    const b: SimState = JSON.parse(JSON.stringify(a.s));
    for (let t = 20; t < 90; t++) {
      stepSim(a.s, { p1: north({ jump: t === 25 }) }, DT, world);
      stepSim(b, { p1: north({ jump: t === 25 }) }, DT, world);
    }
    const pb = b.players[0];
    expect([pb.x, pb.y, pb.z, pb.grounded]).toEqual([a.p.x, a.p.y, a.p.z, a.p.grounded]);
  });
});

/** Off the arena's 1.8 m ledge at a run, Jump held or not: how far out from its front the hero lands. */
function offTheLedge(card: boolean, held: boolean): { s: SimState; p: PlayerState; out: number; airTicks: number; staminaUsed: number } {
  const { s, p } = scene(false);
  Object.assign(p, { x: 0, z: -13, y: arena.ledge.height, yaw: 0, cards: card ? ['shared.glide'] : [] });
  const stamina0 = p.stamina;
  let airTicks = 0;
  for (let t = 0; t < 240; t++) {
    stepSim(s, { p1: { ...idleCommand(), moveZ: 1, aimZ: 1, ...(held ? { jumpHeld: true } : {}) } }, DT, world);
    if (!p.grounded) airTicks++;
    if (p.grounded && airTicks > 0) break;
  }
  return { s, p, out: p.z - arena.ledge.maxZ, airTicks, staminaUsed: stamina0 - p.stamina };
}

describe('the Glide card (dungeon scale 8)', () => {
  it('holding Jump off a ledge falls at the glide\'s speed and carries the hero far further', () => {
    const plain = offTheLedge(true, false);
    const glide = offTheLedge(true, true);
    expect(glide.p.grounded).toBe(true);
    expect(glide.p.gliding).toBeUndefined();
    // 1.8 m at 2 m/s is about 0.9 s in the air, to about 0.39 s falling freely.
    expect(glide.airTicks).toBeGreaterThan(plain.airTicks * 2);
    expect(glide.out).toBeGreaterThan(plain.out + 2);
  });

  it('drains stamina as it goes, and ends when the bar runs out', () => {
    const glide = offTheLedge(true, true);
    expect(glide.staminaUsed).toBeGreaterThan(tuning.jump.glideStaminaPerS * 0.6);
    const { s, p } = scene(false);
    Object.assign(p, { x: 0, z: -13, y: arena.ledge.height, cards: ['shared.glide'], stamina: 0, staminaOut: true });
    stepSim(s, { p1: { ...idleCommand(), moveZ: 1, jumpHeld: true } }, DT, world);
    for (let t = 0; t < 30 && !p.grounded; t++) {
      stepSim(s, { p1: { ...idleCommand(), moveZ: 1, jumpHeld: true } }, DT, world);
      expect(p.gliding).toBeUndefined();
    }
  });

  it('does nothing without the card, nor for a henchman, nor while rising', () => {
    const none = offTheLedge(false, true);
    const plain = offTheLedge(true, false);
    expect(none.airTicks).toBe(plain.airTicks);
    const { p } = scene(false);
    Object.assign(p, { grounded: false, vy: -1, cards: ['shared.glide'] });
    const held = { ...idleCommand(), jumpHeld: true };
    expect(canGlide(p, held)).toBe(true);
    expect(canGlide(p, idleCommand())).toBe(false);
    expect(canGlide({ ...p, vy: 2 }, held)).toBe(false);
    expect(canGlide({ ...p, henchman: true }, held)).toBe(false);
  });

  it('steps the same from a JSON copy taken mid-glide', () => {
    const { s, p } = scene(false);
    Object.assign(p, { x: 0, z: -13, y: arena.ledge.height, cards: ['shared.glide'] });
    const cmd = { ...idleCommand(), moveZ: 1, aimZ: 1, jumpHeld: true };
    for (let t = 0; t < 30; t++) stepSim(s, { p1: cmd }, DT, world);
    expect(p.gliding).toBe(true);
    const b: SimState = JSON.parse(JSON.stringify(s));
    for (let t = 0; t < 60; t++) {
      stepSim(s, { p1: cmd }, DT, world);
      stepSim(b, { p1: cmd }, DT, world);
    }
    const pb = b.players[0];
    expect([pb.x, pb.y, pb.z, pb.stamina, pb.grounded]).toEqual([p.x, p.y, p.z, p.stamina, p.grounded]);
  });
});
