import { afterEach, describe, expect, it } from 'vitest';
import { tuning } from '../config/tuning';
import { HostSession } from '../game/HostSession';
import { floorSpecFor, readRunPlan } from '../game/runPlan';
import { PROTOCOL_VERSION } from '../net/protocol';
import { addPlayer, type Loadout } from '../sim/coop';
import { createEnemy, separateBodies, stepEnemies } from '../sim/enemies';
import { emptyMods } from '../sim/gear';
import { stepPlayer } from '../sim/player';
import { idleCommand, type PlayerCommand, type PlayerState, type SimState } from '../sim/types';
import { createSimState, stepSim, worldNow } from '../sim/world';
import { buildWorld, groundHeight, type World } from './arena';
import { floorLevel, openMiddle, type PieceInfo } from './floor';
import type { FloorSpec } from './generate';
import { heightWaypoint, ledgeAt, nearHeights, pitAt, PIT_DEPTH, pitWaypoint, type HeightRoom } from './heights';

// Dungeon scale 5 (`docs/dungeon-scale.md`, step 2; Michael, 4 Dec: A on "How far height goes" and on
// "What a fall costs"): ground below the floor, falls, the edge rule, and the walk graph across heights.

const DT = 1 / 60;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const kept = { god: tuning.debug.godMode, passive: tuning.debug.passiveEnemies, hall: tuning.dungeon.galleryHall, share: tuning.dungeon.galleryShare };
afterEach(() => {
  tuning.debug.godMode = kept.god;
  tuning.debug.passiveEnemies = kept.passive;
  tuning.dungeon.galleryHall = kept.hall;
  tuning.dungeon.galleryShare = kept.share;
});

const specFor = (seed: number, heights = true): FloorSpec => ({
  ...floorSpecFor(readRunPlan({ seed, floors: 3, size: 'medium', difficulty: 1, type: 'hauntedCrypt' }), 1),
  ...(heights ? { heights: 'gallery' as const, start: 'heights' as const } : {}),
});

/** The jump's floor (`height-gallery`), and a few more that take the room. */
const SEEDS = [1051, 1014, 1028, 1038];

function roomOf(seed: number): { level: ReturnType<typeof floorLevel>; world: World; h: HeightRoom; room: PieceInfo } {
  const level = floorLevel(specFor(seed));
  const h = level.dungeon!.heights!;
  return { level, world: buildWorld(level), h, room: level.dungeon!.pieces[h.piece] };
}

const toward = (from: { x: number; z: number }, to: { x: number; z: number }): PlayerCommand => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  return { ...idleCommand(), moveX: dx / len, moveZ: dz / len, aimX: dx / len, aimZ: dz / len };
};

/** A point on the room's floor a metre and a half out from the pit's side nearest the middle, and the pit's centre. */
function besidePit(h: HeightRoom, room: PieceInfo) {
  const p = h.pits[0];
  const m = openMiddle(room);
  const c = { x: (p.minX + p.maxX) / 2, z: (p.minZ + p.maxZ) / 2 };
  const dx = m.x - c.x;
  const dz = m.z - c.z;
  const start = Math.abs(dx) > Math.abs(dz) ? { x: dx > 0 ? p.maxX + 1.5 : p.minX - 1.5, z: c.z } : { x: c.x, z: dz > 0 ? p.maxZ + 1.5 : p.minZ - 1.5 };
  return { start, centre: c };
}

function heroAt(state: SimState, world: World, x: number, z: number): PlayerState {
  const hero = addPlayer(state, world, 'p1', loadout, false);
  Object.assign(hero, { x, z, y: groundHeight(world, x, z), mode: 'move', invulnTime: 0, invulnerable: false });
  return hero;
}

describe('a room with height (dungeon scale 5)', () => {
  it('is on a floor whose spec asks for it, which is otherwise the seed\'s floor (the gallery hall switched off)', () => {
    tuning.dungeon.galleryHall = false;
    for (const seed of SEEDS) {
      const { level, h, room } = roomOf(seed);
      expect(room.fight).toBe(true);
      expect(h.ledges.length).toBe(1);
      expect(h.stairs.length).toBe(1);
      expect(h.pits.length).toBe(1);
      const plain = floorLevel(specFor(seed, false));
      expect(plain.dungeon!.heights).toBeNull();
      expect(plain.dungeon!.def.pieces).toEqual(level.dungeon!.def.pieces);
      // The same spec builds the same room, as the server and each browser must.
      expect(floorLevel(specFor(seed)).dungeon!.heights).toEqual(h);
    }
  });

  it('keeps spots, props and the way through off its pits and stair, and puts what stood under the gallery on it', () => {
    for (const seed of SEEDS) {
      const { level, h, room } = roomOf(seed);
      for (const s of room.spots) expect(nearHeights(h, s.x, s.z, 0.9)).toBe(false);
      for (const p of level.dungeon!.props.filter((pp) => pp.piece === room.id)) {
        expect(pitAt(h.pits, p.x, p.z)).toBeUndefined();
        if (ledgeAt(h, p.x, p.z) >= 0) expect(p.y).toBe(h.ledges[0].y);
      }
      level.dungeon!.props.forEach((p, i) => expect(p.id).toBe(i));
      const m = openMiddle(room);
      expect(nearHeights(h, m.x, m.z, 2)).toBe(false);
      // The jump's start is outside one of its doorways.
      expect(Math.min(...room.doors.filter((d) => d.open).map((d) => Math.hypot(d.x - level.spawn.x, d.z - level.spawn.z)))).toBeLessThan(3.5);
    }
  });

  it('has one ground height under every point: a pit\'s bottom, the gallery\'s top, the stair between', () => {
    const { world, h, room } = roomOf(1051);
    const p = h.pits[0];
    expect(groundHeight(world, (p.minX + p.maxX) / 2, (p.minZ + p.maxZ) / 2)).toBe(room.y - PIT_DEPTH);
    const l = h.ledges[0];
    expect(groundHeight(world, (l.minX + l.maxX) / 2, (l.minZ + l.maxZ) / 2)).toBeCloseTo(l.y);
    const s = h.stairs[0];
    const mid = groundHeight(world, (s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2);
    expect(mid).toBeGreaterThan(room.y + 0.5);
    expect(mid).toBeLessThan(l.y - 0.5);
  });

  it('a hero who walks into a pit is put back where they left the ground, a quarter of their health lighter, and prediction puts them back on the same tick', () => {
    for (const seed of SEEDS) {
      const { level, world, h, room } = roomOf(seed);
      const host = createSimState(level, [], world);
      const { start, centre } = besidePit(h, room);
      const hero = heroAt(host, world, start.x, start.z);
      const hp = hero.hp;
      // The browser predicts the same hero from a copy, stepping only it.
      const pred: SimState = JSON.parse(JSON.stringify(host));
      const me = pred.players[0];
      let fell = -1;
      for (let t = 0; t < 120; t++) {
        const cmd = toward(hero, centre);
        stepSim(host, { p1: cmd }, DT, world);
        stepPlayer(me, cmd, DT, worldNow(world, pred), pred);
        expect({ x: me.x, y: me.y, z: me.z }).toEqual({ x: hero.x, y: hero.y, z: hero.z });
        if (host.events.some((e) => e.kind === 'fell')) {
          fell = t;
          break;
        }
      }
      expect(fell, `seed ${seed}`).toBeGreaterThan(0);
      expect(hero.grounded).toBe(true);
      expect(hero.y).toBe(room.y);
      expect(pitAt(h.pits, hero.x, hero.z)).toBeUndefined();
      expect(Math.hypot(hero.x - centre.x, hero.z - centre.z)).toBeLessThan(Math.hypot(start.x - centre.x, start.z - centre.z));
      expect(hero.hp).toBeCloseTo(hp - hero.maxHp * tuning.height.fallHeroFrac);
      expect(hero.invulnTime).toBeGreaterThan(0);
      // Prediction moved the hero but never charged the health: that is the host's.
      expect(me.hp).toBe(hp);
    }
  });

  it('a fall at a quarter of health or less downs the hero; a henchman is only put back', () => {
    const { world, h, room } = roomOf(1051);
    const host = new HostSession(world, () => {}, true, () => {});
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const me = host.sim.players[0];
    const hench = host.addHenchman(me, 'sword')!;
    const { start, centre } = besidePit(h, room);
    Object.assign(me, { x: start.x, z: start.z, y: room.y, mode: 'move', invulnTime: 0 });
    Object.assign(hench, { x: start.x + 0.1, z: start.z, y: room.y, mode: 'move' });
    me.hp = me.maxHp * 0.2;
    const henchHp = hench.hp;
    const s = host.sim;
    let downed = false;
    let henchFell = false;
    for (let t = 0; t < 120 && !(downed && henchFell); t++) {
      stepSim(s, { [me.id]: me.mode === 'down' ? idleCommand() : toward(me, centre), [hench.id]: toward(hench, centre) }, DT, world);
      if (s.events.some((e) => e.kind === 'heroDown' && e.playerId === me.id)) downed = true;
      if (s.events.some((e) => e.kind === 'fell' && e.playerId === hench.id)) henchFell = true;
    }
    expect(downed).toBe(true);
    expect(henchFell).toBe(true);
    expect(hench.hp).toBe(henchHp);
    expect(pitAt(h.pits, hench.x, hench.z)).toBeUndefined();
  });

  it('a step off the gallery onto the floor is a drop, not a fall', () => {
    const { level, world, h, room } = roomOf(1051);
    const s = createSimState(level, [], world);
    const l = h.ledges[0];
    const st = h.stairs[0];
    // From the ledge's middle, straight out over its front toward the room's middle.
    const from = { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 };
    // Not over the stair: move along the ledge away from it first.
    const awayX = Math.abs(from.x - (st.minX + st.maxX) / 2) < 3 ? 4 : 0;
    const awayZ = Math.abs(from.z - (st.minZ + st.maxZ) / 2) < 3 ? 4 : 0;
    const hero = heroAt(s, world, from.x + (l.maxX - l.minX > l.maxZ - l.minZ ? awayX : 0), from.z + (l.maxX - l.minX > l.maxZ - l.minZ ? 0 : awayZ));
    expect(hero.y).toBeCloseTo(l.y);
    const hp = hero.hp;
    const m = openMiddle(room);
    const goal = l.maxX - l.minX > l.maxZ - l.minZ ? { x: hero.x, z: m.z } : { x: m.x, z: hero.z };
    for (let t = 0; t < 90; t++) stepSim(s, { p1: toward(hero, goal) }, DT, world);
    expect(hero.y).toBe(room.y);
    expect(hero.hp).toBe(hp);
    expect(ledgeAt(h, hero.x, hero.z)).toBe(-1);
  });

  it('a knockback stops at the edge of a pit, and so does an enemy\'s push', () => {
    const { level, world, h, room } = roomOf(1051);
    const s = createSimState(level, [], world);
    const { start, centre } = besidePit(h, room);
    const hero = heroAt(s, world, start.x, start.z);
    const d = toward(hero, centre);
    // A big shove straight at the pit.
    Object.assign(hero, { mode: 'hurt', hurtTime: 0.6, kbx: d.moveX * 14, kbz: d.moveZ * 14 });
    for (let t = 0; t < 60; t++) stepPlayer(hero, idleCommand(), DT, worldNow(world, s), s);
    expect(hero.grounded).toBe(true);
    expect(hero.y).toBe(room.y);
    expect(pitAt(h.pits, hero.x, hero.z)).toBeUndefined();
    // An enemy pressed into a hero at the pit's edge gives way itself.
    const pit = h.pits[0];
    // 0.45 m out from the pit's side.
    const edge = { x: start.x + d.moveX * 1.05, z: start.z + d.moveZ * 1.05 };
    expect(pitAt([pit], edge.x, edge.z)).toBeUndefined();
    Object.assign(hero, { x: edge.x, z: edge.z, mode: 'move' });
    const e = createEnemy(s, world, 'grunt', edge.x - d.moveX * 0.5, edge.z - d.moveZ * 0.5, 0);
    for (let k = 0; k < 10; k++) separateBodies(e, hero, worldNow(world, s));
    expect(pitAt(h.pits, hero.x, hero.z)).toBeUndefined();
    expect(groundHeight(world, hero.x, hero.z)).toBe(room.y);
  });

  it('an enemy knocked into a pit is gone, and what it drops lies on the edge', () => {
    tuning.debug.passiveEnemies = true;
    const { level, world, h, room } = roomOf(1051);
    const s = createSimState(level, [], world);
    const { start, centre } = besidePit(h, room);
    const e = createEnemy(s, world, 'grunt', start.x, start.z, 0);
    Object.assign(e, { ai: 'chase', aiTime: 0 });
    const d = toward(start, centre);
    e.kbx = d.moveX * 22;
    e.kbz = d.moveZ * 22;
    let gone = false;
    for (let t = 0; t < 60 && !gone; t++) {
      s.events = [];
      stepEnemies(s, DT, worldNow(world, s));
      if (s.events.some((ev) => ev.kind === 'enemyFell')) gone = true;
    }
    expect(gone).toBe(true);
    expect(e.ai === 'dead' || !s.enemies.includes(e)).toBe(true);
    expect(pitAt(h.pits, e.x, e.z)).toBeUndefined();
    void room;
  });

  it('an enemy never walks into a pit, and goes round one to reach a hero', () => {
    tuning.debug.passiveEnemies = false;
    for (const seed of SEEDS) {
      const { level, world, h, room } = roomOf(seed);
      const s = createSimState(level, [], world);
      const p = h.pits[0];
      const c = { x: (p.minX + p.maxX) / 2, z: (p.minZ + p.maxZ) / 2 };
      const { start } = besidePit(h, room);
      // The hero beside the pit, the grunt straight across it on the far side.
      const far = { x: c.x - (start.x - c.x), z: c.z - (start.z - c.z) };
      const hero = heroAt(s, world, start.x, start.z);
      const e = createEnemy(s, world, 'grunt', far.x, far.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const hp = hero.hp;
      for (let t = 0; t < 60 * 20 && hero.hp === hp; t++) {
        stepEnemies(s, DT, worldNow(world, s));
        expect(pitAt(h.pits, e.x, e.z)).toBeUndefined();
      }
      expect(hero.hp, `seed ${seed}: grunt at (${e.x.toFixed(1)}, ${e.z.toFixed(1)})`).toBeLessThan(hp);
    }
  });

  it('an enemy climbs the gallery\'s stair to reach a hero on it, and comes down it to one below', () => {
    tuning.debug.passiveEnemies = false;
    for (const seed of SEEDS) {
      const { level, world, h, room } = roomOf(seed);
      const l = h.ledges[0];
      const st = h.stairs[0];
      // Up: the hero at the gallery's far end from its stair, the grunt out on the floor.
      const s = createSimState(level, [], world);
      const ends = [
        { x: l.minX + 1.2, z: l.minZ + 1.2 },
        { x: l.maxX - 1.2, z: l.maxZ - 1.2 },
      ];
      const top = ends.reduce((a, b) => (Math.hypot(b.x - st.head.x, b.z - st.head.z) > Math.hypot(a.x - st.head.x, a.z - st.head.z) ? b : a));
      const hero = heroAt(s, world, top.x, top.z);
      expect(hero.y).toBeCloseTo(l.y);
      const below = room.spots.reduce((a, b) => (Math.hypot(b.x - top.x, b.z - top.z) < Math.hypot(a.x - top.x, a.z - top.z) ? b : a));
      const e = createEnemy(s, world, 'grunt', below.x, below.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const hp = hero.hp;
      for (let t = 0; t < 60 * 25 && hero.hp === hp; t++) stepEnemies(s, DT, worldNow(world, s));
      expect(hero.hp, `seed ${seed}: grunt at (${e.x.toFixed(1)}, ${e.y.toFixed(1)}, ${e.z.toFixed(1)})`).toBeLessThan(hp);
      expect(e.y).toBeCloseTo(l.y);

      // Down: the hero out on the floor, the grunt at the gallery's far end.
      const s2 = createSimState(level, [], world);
      const hero2 = heroAt(s2, world, below.x, below.z);
      const e2 = createEnemy(s2, world, 'grunt', top.x, top.z, 0);
      Object.assign(e2, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const hp2 = hero2.hp;
      for (let t = 0; t < 60 * 25 && hero2.hp === hp2; t++) stepEnemies(s2, DT, worldNow(world, s2));
      expect(hero2.hp, `seed ${seed}: grunt at (${e2.x.toFixed(1)}, ${e2.y.toFixed(1)}, ${e2.z.toFixed(1)})`).toBeLessThan(hp2);
    }
  });

  it('a henchman follows its hero up the stair onto the gallery', () => {
    const { world, h, room } = roomOf(1051);
    const host = new HostSession(world, () => {}, true, () => {});
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const me = host.sim.players[0];
    const hench = host.addHenchman(me, 'bow')!;
    const l = h.ledges[0];
    const top = { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 };
    const m = openMiddle(room);
    Object.assign(me, { x: top.x, z: top.z, y: l.y });
    Object.assign(hench, { x: m.x, z: m.z, y: room.y });
    for (let t = 0; t < 60 * 15; t++) host.tick();
    expect(hench.y).toBeCloseTo(l.y);
    expect(Math.hypot(hench.x - me.x, hench.z - me.z)).toBeLessThan(6);
  });

  it('routes by the stair and round the pit', () => {
    const { h } = roomOf(1051);
    const l = h.ledges[0];
    const st = h.stairs[0];
    const onLedge = { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 };
    const far = { x: st.foot.x + (st.foot.x - st.head.x) * 2, z: st.foot.z + (st.foot.z - st.head.z) * 2 };
    expect(heightWaypoint(h, far, onLedge)).toEqual(st.foot);
    expect(heightWaypoint(h, st.foot, onLedge)).toEqual(st.head);
    expect(heightWaypoint(h, onLedge, far)).toEqual(st.head);
    expect(heightWaypoint(h, far, st.foot)).toBeNull();
    const p = h.pits[0];
    const c = { x: (p.minX + p.maxX) / 2, z: (p.minZ + p.maxZ) / 2 };
    const a = { x: p.minX - 3, z: c.z };
    const b = { x: p.maxX + 3, z: c.z };
    const w = pitWaypoint(h.pits, a, b, 0.5)!;
    expect(w).not.toBeNull();
    expect(pitAt(h.pits, w.x, w.z)).toBeUndefined();
    expect(pitWaypoint(h.pits, a, { x: a.x, z: a.z + 1 }, 0.5)).toBeNull();
  });

  it('sends a body to a goal on the stair by the stair\'s own end on its level, never at the ramp\'s side', () => {
    const { h } = roomOf(1051);
    const l = h.ledges[0];
    const st = h.stairs[0];
    const mid = { x: (st.minX + st.maxX) / 2, z: (st.minZ + st.maxZ) / 2 };
    const far = { x: st.foot.x + (st.foot.x - st.head.x) * 2, z: st.foot.z + (st.foot.z - st.head.z) * 2 };
    const onLedge = { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 };
    expect(heightWaypoint(h, far, mid)).toEqual(st.foot);
    expect(heightWaypoint(h, onLedge, mid)).toEqual(st.head);
    expect(heightWaypoint(h, st.foot, mid)).toBeNull();
    expect(heightWaypoint(h, { x: mid.x + 0.3, z: mid.z + 0.3 }, mid)).toBeNull();
  });

  it('an enemy pressed slantwise to the stair\'s side slides along it to the foot and up, and keeps to the gallery while its hero is up there', () => {
    tuning.debug.passiveEnemies = false;
    for (const seed of SEEDS) {
      const { level, world, h } = roomOf(seed);
      const l = h.ledges[0];
      const st = h.stairs[0];
      const s = createSimState(level, [], world);
      // The hero at the gallery's far end from the stair.
      const ends = [
        { x: l.minX + 1.2, z: l.minZ + 1.2 },
        { x: l.maxX - 1.2, z: l.maxZ - 1.2 },
      ];
      const top = ends.reduce((a, b) => (Math.hypot(b.x - st.head.x, b.z - st.head.z) > Math.hypot(a.x - st.head.x, a.z - st.head.z) ? b : a));
      const hero = heroAt(s, world, top.x, top.z);
      // The grunt against the ramp's side, near its high end, on the floor; whichever side has floor.
      const alongX = st.up === 'n' || st.up === 's';
      const hiEnd = st.up === 'n' ? st.minZ + 1 : st.up === 's' ? st.maxZ - 1 : st.up === 'w' ? st.minX + 1 : st.maxX - 1;
      const besides = alongX ? [{ x: st.minX - 0.6, z: hiEnd }, { x: st.maxX + 0.6, z: hiEnd }] : [{ x: hiEnd, z: st.minZ - 0.6 }, { x: hiEnd, z: st.maxZ + 0.6 }];
      const at = besides.find((b) => Math.abs(groundHeight(world, b.x, b.z) - st.lowY) < 0.05 && !nearHeights(h, b.x, b.z, -0.3) && ledgeAt(h, b.x, b.z) < 0)!;
      if (!at) continue;
      const e = createEnemy(s, world, 'grunt', at.x, at.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0, x: at.x, z: at.z, y: st.lowY });
      const hp = hero.hp;
      let up = false;
      let leftAfterUp = false;
      for (let t = 0; t < 60 * 30 && hero.hp === hp; t++) {
        stepEnemies(s, DT, worldNow(world, s));
        if (e.y > l.y - 0.05) up = true;
        else if (up && e.y < l.y - 1) leftAfterUp = true;
      }
      expect(hero.hp, `seed ${seed}: grunt at (${e.x.toFixed(1)}, ${e.y.toFixed(1)}, ${e.z.toFixed(1)})`).toBeLessThan(hp);
      expect(leftAfterUp, `seed ${seed}: stepped off the gallery with its hero on it`).toBe(false);
    }
  });

  it('a ranged henchman on the gallery shoots an enemy on the floor below', () => {
    tuning.debug.passiveEnemies = true;
    const { world, h, room } = roomOf(1051);
    const host = new HostSession(world, () => {}, true, () => {});
    host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
    const me = host.sim.players[0];
    const hench = host.addHenchman(me, 'bow')!;
    const l = h.ledges[0];
    const top = { x: (l.minX + l.maxX) / 2, z: (l.minZ + l.maxZ) / 2 };
    Object.assign(me, { x: top.x, z: top.z, y: l.y });
    Object.assign(hench, { x: top.x + 0.8, z: top.z, y: l.y });
    host.sim.enemies.length = 0;
    const m = openMiddle(room);
    const e = createEnemy(host.sim, world, 'grunt', m.x, m.z, 0);
    host.sim.enemies.push(e);
    const hp = e.hp;
    for (let t = 0; t < 60 * 10 && e.hp === hp; t++) host.tick();
    expect(e.hp).toBeLessThan(hp);
  });

  it('is cleared by a bot party from either end of the room, the gallery\'s top or its floor: a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    let cleared = 0;
    for (const seed of SEEDS) {
      for (const end of [0, 1]) {
        const { world, room } = roomOf(seed);
        const host = new HostSession(world, () => {}, true, () => {});
        host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
        const me = host.sim.players[0];
        for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
        const at = end ? room.spots[room.spots.length - 1] : room.spots[0];
        for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: groundHeight(world, at.x, at.z) });
        for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
        expect(host.sim.floor!.cleared, `seed ${seed}, spot ${end ? 'last' : 'first'}: room ${room.id}`).toContain(room.id);
        cleared++;
      }
    }
    expect(cleared).toBe(SEEDS.length * 2);
  });

  it('plays the same from the same inputs, and from a JSON copy taken halfway, with a hero falling and a grunt on the stair', () => {
    tuning.debug.passiveEnemies = false;
    const { level, world, h, room } = roomOf(1051);
    const run = (resumeAt: number) => {
      let s = createSimState(level, [], world);
      const { start, centre } = besidePit(h, room);
      heroAt(s, world, start.x, start.z);
      const e = createEnemy(s, world, 'grunt', h.stairs[0].foot.x, h.stairs[0].foot.z, 0);
      Object.assign(e, { ai: 'chase', aiTime: 0, cooldown: 0 });
      const trace: string[] = [];
      for (let t = 0; t < 600; t++) {
        if (t === resumeAt) s = JSON.parse(JSON.stringify(s));
        const hero = s.players[0];
        const cmd = t < 200 ? toward(hero, centre) : toward(hero, h.stairs[0].head);
        stepSim(s, { p1: cmd }, DT, world);
        trace.push(JSON.stringify(s.players[0]) + JSON.stringify(s.enemies));
      }
      return trace;
    };
    const a = run(-1);
    expect(run(-1)).toEqual(a);
    expect(run(300)).toEqual(a);
  });
});

// Dungeon scale 6, rooms with height: the gallery hall on a typed floor's share of seeds.
describe('the gallery hall (dungeon scale 6)', () => {
  const typed = (seed: number): FloorSpec => ({ seed, pieces: 24, floor: 1, floors: 3, type: 'hauntedCrypt' });
  function halls(seeds: number) {
    const out: { seed: number; level: ReturnType<typeof floorLevel>; h: HeightRoom; room: PieceInfo }[] = [];
    for (let seed = 1; seed <= seeds; seed++) {
      const level = floorLevel(typed(seed));
      const h = level.dungeon!.heights;
      if (h) out.push({ seed, level, h, room: level.dungeon!.pieces[h.piece] });
    }
    return out;
  }

  it('stands in a bare fight room on a share of typed floors, never a typeless one or with the switch off', () => {
    const found = halls(60);
    // About half of Crypt floors have a room it fits, and half of those take it.
    expect(found.length).toBeGreaterThanOrEqual(6);
    expect(found.length).toBeLessThanOrEqual(30);
    for (const { room, h } of found) {
      expect(room.fight).toBe(true);
      expect(room.kind).not.toBe('boss');
      expect(room.blocks.length).toBe(0);
      // The gallery, or on its own share the split hall (`splitHall.test.ts`).
      expect([1, 3]).toContain(h.ledges.length);
      expect(h.stairs.length).toBe(1);
      expect(h.pits.length).toBeLessThanOrEqual(1);
    }
    for (let seed = 1; seed <= 60; seed++) expect(floorLevel({ seed, pieces: 24, floor: 1, floors: 3 }).dungeon!.heights).toBeNull();
    tuning.dungeon.galleryHall = false;
    for (const { seed } of found) expect(floorLevel(typed(seed)).dungeon!.heights).toBeNull();
    tuning.dungeon.galleryHall = true;
    tuning.dungeon.galleryShare = 0;
    for (const { seed } of found) expect(floorLevel(typed(seed)).dungeon!.heights).toBeNull();
  });

  it('keeps spots, props and every doorway\'s way to the middle off its stair and the gallery\'s side', () => {
    for (const { level, h, room } of halls(60)) {
      for (const sp of room.spots) expect(nearHeights(h, sp.x, sp.z, 0.9)).toBe(false);
      for (const p of level.dungeon!.props.filter((pp) => pp.piece === room.id)) {
        expect(pitAt(h.pits, p.x, p.z)).toBeUndefined();
        if (ledgeAt(h, p.x, p.z) >= 0) expect(p.y).toBe(h.ledges[0].y);
      }
      level.dungeon!.props.forEach((p, i) => expect(p.id).toBe(i));
      const m = openMiddle(room);
      expect(nearHeights(h, m.x, m.z, 2)).toBe(false);
    }
  });

  it('lets a hero walk from every doorway to every other on the base move alone, never falling, climbing or jumping', () => {
    // The build cut's gate for rooms with height: the way through never needs a jump. Height lives only in
    // the room with height, so walking each of its doorways to each other by its middle walks the floor's way.
    tuning.debug.godMode = true;
    tuning.debug.passiveEnemies = true;
    const inward = { n: { x: 0, z: 1 }, s: { x: 0, z: -1 }, e: { x: -1, z: 0 }, w: { x: 1, z: 0 } };
    const rooms = [...halls(200), ...SEEDS.map((seed) => ({ seed, ...roomOf(seed) }))];
    expect(rooms.length).toBeGreaterThanOrEqual(20);
    let walks = 0;
    for (const { seed, level, room, h } of rooms) {
      const doors = room.doors.filter((d) => d.open).map((d) => ({ x: d.x + inward[d.side].x * 1.5, z: d.z + inward[d.side].z * 1.5 }));
      expect(doors.length, `seed ${seed}`).toBeGreaterThanOrEqual(1);
      const m = openMiddle(room);
      for (const from of doors) {
        for (const to of doors.length > 1 ? doors.filter((d) => d !== from) : [from]) {
          const world = buildWorld(level);
          const s = createSimState(level, [], world);
          const hero = heroAt(s, world, from.x, from.z);
          const path = [m, to];
          for (let t = 0; t < 60 * 20 && path.length; t++) {
            if (Math.hypot(path[0].x - hero.x, path[0].z - hero.z) < 0.5) {
              path.shift();
              continue;
            }
            stepSim(s, { p1: toward(hero, path[0]) }, DT, world);
            const at = `seed ${seed}, room ${room.id}, (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`;
            expect(s.events.some((e) => e.kind === 'fell'), at).toBe(false);
            expect(hero.y, at).toBe(room.y);
            expect(ledgeAt(h, hero.x, hero.z), at).toBe(-1);
            expect(pitAt(h.pits, hero.x, hero.z), at).toBeUndefined();
          }
          expect(path.length, `seed ${seed}, room ${room.id}: stuck at (${hero.x.toFixed(1)}, ${hero.z.toFixed(1)})`).toBe(0);
          walks++;
        }
      }
    }
    expect(walks).toBeGreaterThanOrEqual(rooms.length);
  });

  it('is cleared by a bot party from either end of the room: a hero and three henchmen', () => {
    tuning.debug.godMode = true;
    const found = halls(60).slice(0, 4);
    expect(found.length).toBe(4);
    for (const { seed, level, room } of found) {
      for (const end of [0, 1]) {
        const world = buildWorld(level);
        const host = new HostSession(world, () => {}, true, () => {});
        host.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout });
        const me = host.sim.players[0];
        for (const kit of ['sword', 'bow', 'staff'] as const) host.addHenchman(me, kit);
        const at = end ? room.spots[room.spots.length - 1] : room.spots[0];
        for (const p of host.sim.players) Object.assign(p, { x: at.x + (p === me ? 0 : 0.8), z: at.z, y: groundHeight(world, at.x, at.z) });
        for (let i = 0; i < 60 * 240 && !host.sim.floor!.cleared.includes(room.id); i++) host.tick();
        expect(host.sim.floor!.cleared, `seed ${seed}, spot ${end ? 'last' : 'first'}: room ${room.id}`).toContain(room.id);
      }
    }
  });
});
