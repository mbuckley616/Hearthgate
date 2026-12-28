import { describe, expect, it } from 'vitest';
import type { World } from '../level/arena';
import { floorLevel, insidePiece } from '../level/floor';
import { SIDE_DIR } from '../level/kit';
import { PROTOCOL_VERSION, type ToPeer } from '../net/protocol';
import { readLoadout } from '../net/validate';
import { CATALOGUE } from '../sim/catalogue';
import { emptyMods, xpForLevel } from '../sim/gear';
import { bossOf, clearsLeft } from '../sim/floorRun';

const MOSSGATE_FLOOR2 = { seed: 5101, floors: 2, size: 'small', difficulty: 1, story: 'mossgate', type: 'hauntedCrypt', floor: 2 };
import { DEMO_WAIT_MAX_S, demoClock, demoStepAt, JUMPS, jumpById, jumpClass, jumpLoadout, jumpVillage, type DemoStep, type DemoWait } from './jumps';
import { canWear } from '../sim/classes';
import { VillageRules } from './room/VillageRules';
import { FloorRules } from './room/FloorRules';
import type { Lobby, RoomLink } from './room/RoomRules';

// Jump-ins (docs/jump-ins.md): a room built from a jump's id alone, the same every time, with the
// table's hero whatever the browser said.

/** The room's world (HostSession keeps it to itself). */
const worldOf = (r: FloorRules<string>) => (r.host as unknown as { world: World }).world;

function floorRoom(options: Record<string, unknown>) {
  const sent: { msg: ToPeer; peer?: string }[] = [];
  const peers: string[] = [];
  const lobby = { create: async () => 'X', find: () => undefined, reserve: async () => ({ seat: 's', peer: 'p' }), purses: new Map() } as Lobby<string>;
  const link: RoomLink<string> = {
    code: 'JUMP',
    lobby,
    cheats: false,
    send: (msg, peer) => void sent.push({ msg, peer }),
    peers: () => peers,
    log: () => {},
    error: () => {},
    now: () => 0,
    random: () => 0.5,
    after: () => {},
    keepOpen: () => {},
    close: () => {},
  };
  const rules = new FloorRules(link, options);
  rules.open(options);
  const join = (peer: string) => {
    peers.push(peer);
    const starter = { name: peer, xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
    rules.onMessage(peer, { k: 'hello', version: PROTOCOL_VERSION, loadout: starter });
  };
  return { rules, sent, join };
}

describe('jump points', () => {
  it('have unique ids and only gear the catalogue knows', () => {
    expect(new Set(JUMPS.map((j) => j.id)).size).toBe(JUMPS.length);
    for (const j of JUMPS) for (const id of Object.values(j.hero.worn)) expect(CATALOGUE.has(id), `${j.id}: ${id}`).toBe(true);
    // Each has a few seconds of demo for its clip, and nothing past what a player's keys could do.
    for (const j of JUMPS) {
      const secs = j.demo.reduce((a, d) => a + d.s, 0);
      expect(secs, j.id).toBeGreaterThanOrEqual(5);
      expect(secs, j.id).toBeLessThanOrEqual(15);
      for (const d of j.demo) if (d.move) expect(Math.hypot(d.move[0], d.move[1]), j.id).toBeLessThanOrEqual(1.1);
    }
    expect(jumpById('nope')).toBeUndefined();
    expect(jumpById(7)).toBeUndefined();
  });

  it('give each hero a class that may wear what it is dressed in, the party-four hero a Rogue', () => {
    for (const j of JUMPS) {
      const cls = jumpClass(j);
      expect(jumpLoadout(j, 'p').heroClass, j.id).toBe(cls);
      for (const id of Object.values(j.hero.worn)) expect(canWear(cls, id), `${j.id}: ${cls} in ${id}`).toBe(true);
    }
    expect(jumpClass(jumpById('party-four')!)).toBe('rogue');
  });

  it("give every hero a loadout the server takes, the knight-cards hero its cards on its slots", () => {
    for (const j of JUMPS) expect(readLoadout(JSON.parse(JSON.stringify(jumpLoadout(j, 'p')))), j.id).not.toBeNull();
    const l = readLoadout(JSON.parse(JSON.stringify(jumpLoadout(jumpById('knight-cards')!, 'p'))));
    expect(l?.slotted).toEqual(['knight.shield-rush', 'knight.consecrate']);
    expect(l?.cards).toContain('knight.wide-rush');
    for (const [id, cls, slotted] of [
      ['sorceress-cards', 'sorceress', ['sorceress.thorn-ring', 'sorceress.wild-growth']],
      ['ranger-cards', 'ranger', ['ranger.storm-volley', 'ranger.snare-trap']],
      ['rogue-cards', 'rogue', ['shadowstep', 'rogue.smoke-bomb']],
    ] as const) {
      const j = jumpById(id)!;
      expect(jumpClass(j), id).toBe(cls);
      expect(readLoadout(JSON.parse(JSON.stringify(jumpLoadout(j, 'p'))))?.slotted, id).toEqual(slotted);
    }
  });

  it('gravehand: Mossgate Barrow floor 2, the party just outside the boss hall, facing in', () => {
    const { rules } = floorRoom({ jump: 'gravehand', seed: 99, floor: 1 });
    const level = worldOf(rules).level;
    const layout = level.dungeon!;
    const spec = layout.def.spec;
    expect(spec).toMatchObject({ seed: expect.any(Number), floor: 2, floors: 2, story: 'mossgate', start: 'exit' });
    const hall = layout.pieces[layout.def.exit];
    expect(hall.kind).toBe('boss');
    expect(bossOf(spec.story, spec.type)).toBe('gravehand');
    const { x, z, yawDeg } = level.spawn;
    expect(insidePiece(hall, x, z)).toBe(false);
    const door = hall.doors.filter((d) => d.open).map((d) => Math.hypot(d.x - x, d.z - z));
    expect(Math.min(...door)).toBeCloseTo(3, 5);
    // Facing in: a step ahead is nearer the hall's middle.
    const mx = (hall.inner.minX + hall.inner.maxX) / 2;
    const mz = (hall.inner.minZ + hall.inner.maxZ) / 2;
    const ahead = { x: x + Math.sin((yawDeg * Math.PI) / 180), z: z + Math.cos((yawDeg * Math.PI) / 180) };
    expect(Math.hypot(ahead.x - mx, ahead.z - mz)).toBeLessThan(Math.hypot(x - mx, z - mz));
    // The way in is open: the clears before the hall are waived for a jump to it, and only for one.
    expect(clearsLeft(worldOf(rules), rules.host.sim)).toBe(0);
    expect(clearsLeft(worldOf(floorRoom({ ...MOSSGATE_FLOOR2 }).rules), rules.host.sim)).toBeGreaterThan(0);
    // The same every time: the seed the browser sent is ignored.
    expect(worldOf(floorRoom({ jump: 'gravehand', seed: 1 }).rules).level.spawn).toEqual(level.spawn);
  });

  it("gives the hero the table's loadout whatever the hello carried, and the company once", () => {
    const { rules, sent, join } = floorRoom({ jump: 'gravehand' });
    join('a');
    expect(sent.some((s) => s.peer === 'a' && s.msg.k === 'welcome')).toBe(true);
    const heroes = rules.host.sim.players.filter((p) => !p.henchman);
    expect(heroes).toHaveLength(1);
    expect(heroes[0].xp.sword).toBe(xpForLevel(5));
    expect(heroes[0].look).toEqual(jumpLoadout(jumpById('gravehand')!, 'a').look);
    expect(heroes[0].look).toContain('iron-sword');
    const hench = () => rules.host.sim.players.filter((p) => p.henchman && !p.summon);
    expect(hench().map((h) => h.style)).toEqual(['bow']);
    join('b');
    expect(hench()).toHaveLength(1);
  });

  it('a floor with no jump starts at the entrance, as before', () => {
    const plain = worldOf(floorRoom({ seed: 4242, floors: 3, size: 'small', difficulty: 1, type: 'hauntedCrypt', floor: 1 }).rules).level;
    const first = worldOf(floorRoom({ jump: 'crypt-first-room' }).rules).level;
    expect(first.spawn).toEqual(plain.spawn);
    const entrance = plain.dungeon!.pieces[plain.dungeon!.def.entrance];
    expect(insidePiece(entrance, plain.spawn.x, plain.spawn.z)).toBe(true);
  });

  it('every jump builds, and each start finds its room (not the entrance it falls back to)', () => {
    const bosses: Record<string, string> = { gravehand: 'gravehand', grubnose: 'grubnose', warden: 'warden', mason: 'mason', 'hollow-king': 'king', 'briar-heart': 'briarHeart', 'briar-stones': 'briarHeart', 'briar-uprooted': 'briarHeart' };
    for (const j of JUMPS.filter((jp) => !jp.village)) {
      const w = worldOf(floorRoom({ jump: j.id }).rules);
      const layout = w.level.dungeon!;
      const spec = layout.def.spec;
      expect(spec.floor, j.id).toBe(j.floor);
      if (j.run.type) expect(spec.type, j.id).toBe(j.run.type);
      if (!j.start) continue;
      const { start: _s, ...rest } = spec;
      const plain = floorLevel(rest).spawn;
      expect(w.level.spawn, `${j.id} starts at its ${j.start}`).not.toEqual(plain);
      const set = { nave: layout.processional?.piece, chasm: layout.chasm?.piece, lake: layout.emberLake?.piece };
      const target =
        j.start === 'exit' ? layout.def.exit : j.start === 'nave' || j.start === 'chasm' || j.start === 'lake' ? set[j.start] : undefined;
      if (target !== undefined) {
        const room = layout.pieces[target];
        const d = Math.min(...room.doors.filter((dr) => dr.open).map((dr) => Math.hypot(dr.x - w.level.spawn.x, dr.z - w.level.spawn.z)));
        // The lake's start stands back along its causeway's line, three metres out from the wall (startSpot).
        if (j.start === 'lake') expect(d, j.id).toBeGreaterThanOrEqual(3 - 1e-6), expect(d, j.id).toBeLessThanOrEqual(5 + 1e-6);
        else expect(d, j.id).toBeCloseTo(3, 5);
      }
      if (j.id in bosses) {
        expect(layout.pieces[layout.def.exit].kind, j.id).toBe('boss');
        expect(bossOf(spec.story, spec.type), j.id).toBe(bosses[j.id]);
      }
    }
  });

  it('chasm-hall: the party starts at a doorway looking across the drop, at its bridge (Michael, 7 Dec)', () => {
    const w = worldOf(floorRoom({ jump: 'chasm-hall' }).rules);
    const c = w.level.dungeon!.chasm!;
    const s = w.level.spawn;
    const yaw = (s.yawDeg * Math.PI) / 180;
    const facing = { x: Math.sin(yaw), z: Math.cos(yaw) };
    // Looking across the band, not along it.
    expect(Math.abs(c.alongX ? facing.z : facing.x)).toBeCloseTo(1, 5);
    // And level with a bridge: the bridge is straight ahead, within its own width and a little.
    const run = c.alongX ? s.x : s.z;
    expect(Math.min(...c.bridges.map((br) => Math.abs(run - (br.from + br.to) / 2)))).toBeLessThan(4);
  });

  it('gallery-hall: a Crypt floor that takes the gallery hall by its seed, no spec asking, the party outside its door', () => {
    const w = worldOf(floorRoom({ jump: 'gallery-hall' }).rules);
    const layout = w.level.dungeon!;
    expect(layout.def.spec.heights).toBeUndefined();
    const h = layout.heights!;
    expect(h.ledges.length).toBe(1);
    const room = layout.pieces[h.piece];
    const d = Math.min(...room.doors.filter((dr) => dr.open).map((dr) => Math.hypot(dr.x - w.level.spawn.x, dr.z - w.level.spawn.z)));
    expect(d).toBeLessThan(3.5);
  });

  it('road-stretch: the room builds the first stretch of road, the gate to the camp, the party at the gate', () => {
    const w = worldOf(floorRoom({ jump: 'road-stretch' }).rules);
    const layout = w.level.dungeon!;
    expect(layout.def.spec.road).toBe(true);
    expect(layout.pieces[layout.def.entrance].kind).toBe('roadGate');
    expect(layout.pieces[layout.def.exit].kind).toBe('rest');
    expect(layout.pieces.filter((p) => p.kind === 'clearing').length).toBeGreaterThanOrEqual(2);
    const gate = layout.pieces[layout.def.entrance].bounds;
    expect(w.level.spawn.x > gate.minX && w.level.spawn.x < gate.maxX && w.level.spawn.z > gate.minZ && w.level.spawn.z < gate.maxZ).toBe(true);
  });

  it('road-camp and road-gatehouse: the party starts by the first stretch\'s camp and the last stretch\'s gatehouse', () => {
    for (const [id, kind] of [['road-camp', 'rest'], ['road-gatehouse', 'gatehouse']] as const) {
      const w = worldOf(floorRoom({ jump: id }).rules);
      const layout = w.level.dungeon!;
      expect(layout.def.spec.road).toBe(true);
      const end = layout.pieces[layout.def.exit];
      expect(end.kind).toBe(kind);
      const b = end.bounds;
      const out = Math.max(b.minX - w.level.spawn.x, w.level.spawn.x - b.maxX, b.minZ - w.level.spawn.z, w.level.spawn.z - b.maxZ, 0);
      expect(out).toBeLessThan(3.5);
    }
  });

  it('a village jump: the table village, its hires back at their level, and a floor room ignores it', () => {
    const sent: ToPeer[] = [];
    const peers: string[] = [];
    const link = { code: 'V', lobby: {} as Lobby<string>, cheats: false, send: (m: ToPeer) => void sent.push(m), peers: () => peers, log: () => {}, error: () => {}, now: () => 0, random: () => 0.5, after: () => {}, keepOpen: () => {}, close: () => {} } as RoomLink<string>;
    const v = new VillageRules(link);
    v.open({ jump: 'village-built' });
    peers.push('a');
    const starter = { name: 'a', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
    v.onMessage('a', { k: 'hello', version: PROTOCOL_VERSION, loadout: starter, village: { id: 'mine', lumber: 1, stone: 1, tiers: { shrine: 1, store: 1, storehouse: 1, tavern: 1 } } });
    expect(v.village).toMatchObject({ id: 'jump-village-built', tiers: { shrine: 4, store: 4, storehouse: 4, tavern: 4 } });
    const hench = v.host.sim.players.filter((p) => p.henchman && !p.summon);
    expect(hench.map((h) => h.style).sort()).toEqual(['bow', 'staff', 'sword']);
    expect(hench.every((h) => h.xp[h.style] === xpForLevel(10))).toBe(true);
    expect(v.host.sim.players.find((p) => !p.henchman)!.xp.sword).toBe(xpForLevel(10));
    const own = sent.filter((m) => m.k === 'village').pop();
    expect(own?.k === 'village' && own.yours).toBe(true);
    expect(jumpVillage(jumpById('village-new')!)!.tiers.tavern).toBe(0);
    expect(jumpVillage(jumpById('gravehand')!)).toBeNull();
  });

  it('a village jump: a friend joining by code keeps their own hero and village, a visitor; another jump page plays the table', () => {
    const sent: { msg: ToPeer; peer?: string }[] = [];
    const peers: string[] = [];
    const link = { code: 'V', lobby: {} as Lobby<string>, cheats: false, send: (msg: ToPeer, peer?: string) => void sent.push({ msg, peer }), peers: () => peers, log: () => {}, error: () => {}, now: () => 0, random: () => 0.5, after: () => {}, keepOpen: () => {}, close: () => {} } as RoomLink<string>;
    const v = new VillageRules(link);
    const j = jumpById('village-built')!;
    v.open({ jump: j.id });
    const tiers = { shrine: 1, store: 1, storehouse: 1, tavern: 1 };
    peers.push('alpha');
    v.onMessage('alpha', { k: 'hello', version: PROTOCOL_VERSION, loadout: jumpLoadout(j, 'Alpha'), village: jumpVillage(j)! });
    // Bravo: a fresh hero of its own, its own village save, joined by code.
    peers.push('bravo');
    const fresh = { name: 'Bravo', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100, heroClass: 'knight' as const };
    v.onMessage('bravo', { k: 'hello', version: PROTOCOL_VERSION, loadout: fresh, village: { id: 'bravos', lumber: 1, stone: 1, tiers } });
    const hero = (name: string) => v.host.sim.players.find((p) => !p.henchman && p.name === name)!;
    expect(hero('Alpha').xp.sword).toBe(xpForLevel(10));
    expect(hero('Bravo').xp).toEqual({ sword: 0, bow: 0, staff: 0 });
    expect(v.village?.id).toBe('jump-village-built');
    const toBravo = sent.filter((s) => s.msg.k === 'village' && (s.peer === 'bravo' || s.peer === undefined)).pop();
    expect(toBravo?.msg.k === 'village' && toBravo.msg.yours).toBe(false);
    // A loadout from Bravo stays Bravo's; another jump page (the table's village in its hello) gets the table's hero.
    v.onMessage('bravo', { k: 'loadout', loadout: { ...fresh, xp: { sword: 50, bow: 0, staff: 0 } } });
    expect(hero('Bravo').xp.sword).toBe(50);
    peers.push('charlie');
    v.onMessage('charlie', { k: 'hello', version: PROTOCOL_VERSION, loadout: fresh, village: jumpVillage(j)! });
    expect(v.host.sim.players.filter((p) => !p.henchman && p.xp.sword === xpForLevel(10))).toHaveLength(2);
  });

  it("crypt-residents: its room's fight holds a ghoul, a cultist and a rat swarm", () => {
    const { rules, join } = floorRoom({ jump: 'crypt-residents' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    const area = (p: { inner: { minX: number; maxX: number; minZ: number; maxZ: number } }) => (p.inner.maxX - p.inner.minX) * (p.inner.maxZ - p.inner.minZ);
    const big = layout.pieces.filter((p) => p.fight && p.id !== layout.def.exit).sort((a, b) => area(b) - area(a) || a.id - b.id)[0];
    const door = big.doors.find((d) => d.open)!;
    const seen = new Set<string>();
    for (let t = 0; t < 900; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      // Walked in at once and kept standing, so the whole fight comes out.
      if (!insidePiece(big, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      me.hp = me.maxHp;
      rules.host.tick();
      for (const e of rules.host.sim.enemies) seen.add(e.kind);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['ghoul', 'cultist', 'rats']));
  });
  it('druid-root: its room fields a Rooted Cultist and a Thorn Warden, and the circle roots a hero', () => {
    const { rules, join } = floorRoom({ jump: 'druid-root' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    const area = (p: { inner: { minX: number; maxX: number; minZ: number; maxZ: number } }) => (p.inner.maxX - p.inner.minX) * (p.inner.maxZ - p.inner.minZ);
    const big = layout.pieces.filter((p) => p.fight && p.id !== layout.def.exit).sort((a, b) => area(b) - area(a) || a.id - b.id)[0];
    const door = big.doors.find((d) => d.open)!;
    const seen = new Set<string>();
    let rooted = 0;
    for (let t = 0; t < 900; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      if (!insidePiece(big, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      me.hp = me.maxHp;
      rules.host.tick();
      for (const e of rules.host.sim.enemies) seen.add(e.kind);
      if (rules.host.sim.players.some((p) => (p.rooted ?? 0) > 0)) rooted++;
    }
    expect([...seen]).toEqual(expect.arrayContaining(['rootedCultist', 'thornWarden']));
    expect(seen.has('priest')).toBe(false);
    expect(rooted).toBeGreaterThan(0);
  });

  it('briar-heart: the hall ends on the Briar Heart, which stays on its root and lashes, rings and lobs', () => {
    const { rules, join } = floorRoom({ jump: 'briar-heart' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    const hall = layout.pieces[layout.def.exit];
    const door = hall.doors.find((d) => d.open)!;
    const attacks = new Set<string>();
    let heart: { x: number; z: number } | undefined;
    let moved = 0;
    for (let t = 0; t < 60 * 30; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      if (heart) {
        // Once it stands, 6 m from it toward the door: inside its ring, past its lash.
        const d = Math.hypot(door.x - heart.x, door.z - heart.z);
        Object.assign(me, { x: heart.x + ((door.x - heart.x) / d) * 6, z: heart.z + ((door.z - heart.z) / d) * 6 });
      } else if (!insidePiece(hall, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      for (const p of rules.host.sim.players) p.hp = p.maxHp;
      rules.host.tick();
      const h = rules.host.sim.enemies.find((e) => e.kind === 'briarHeart' && e.ai !== 'dead');
      if (!h) continue;
      if (h.ai !== 'spawn') {
        heart ??= { x: h.x, z: h.z };
        moved = Math.max(moved, Math.hypot(h.x - heart.x, h.z - heart.z));
      }
      if (h.ai === 'windup' || h.ai === 'chant' || h.ai === 'aim') attacks.add(h.attack);
    }
    expect(heart).toBeDefined();
    expect(moved).toBeLessThan(1e-6);
    expect([...attacks]).toEqual(expect.arrayContaining(['roots']));
    expect(attacks.has('lash') || attacks.has('seeds')).toBe(true);
  });

  it('briar-stones: the Heart wakes at 61%, and the party’s first blows bring the roar and a Stone-singer', () => {
    const { rules, join } = floorRoom({ jump: 'briar-stones' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    expect(layout.def.spec.bossHp).toBe(0.61);
    const hall = layout.pieces[layout.def.exit];
    const door = hall.doors.find((d) => d.open)!;
    let woke: number | undefined;
    let roared = false;
    let singer = false;
    for (let t = 0; t < 60 * 40 && !singer; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      const at = rules.host.sim.enemies.find((e) => e.kind === 'briarHeart' && e.ai !== 'spawn');
      if (at) {
        // 6 m from it toward the door, as `briar-heart`'s fight stands: its henchmen's arrows and bolts do the rest.
        const d = Math.hypot(door.x - at.x, door.z - at.z);
        Object.assign(me, { x: at.x + ((door.x - at.x) / d) * 6, z: at.z + ((door.z - at.z) / d) * 6 });
      } else if (!insidePiece(hall, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      for (const p of rules.host.sim.players) p.hp = p.maxHp;
      rules.host.tick();
      const h = rules.host.sim.enemies.find((e) => e.kind === 'briarHeart');
      if (h && woke === undefined) woke = h.hp / h.maxHp;
      roared ||= h?.ai === 'roar';
      singer = rules.host.sim.enemies.some((e) => e.kind === 'stoneSinger');
    }
    expect(woke).toBeCloseTo(0.61, 5);
    expect(roared).toBe(true);
    expect(singer).toBe(true);
  });

  it('briar-uprooted: the Heart wakes at 29%, tears free without a blow, and walks', () => {
    const { rules, join } = floorRoom({ jump: 'briar-uprooted' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    expect(layout.def.spec.bossHp).toBe(0.29);
    const hall = layout.pieces[layout.def.exit];
    const door = hall.doors.find((d) => d.open)!;
    let root: { x: number; z: number } | undefined;
    let walked = 0;
    let phase = 0;
    for (let t = 0; t < 60 * 40 && walked < 1; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      const at = rules.host.sim.enemies.find((e) => e.kind === 'briarHeart' && e.ai !== 'spawn');
      // Held 8 m from where it grew, toward the door, so it has somewhere to walk.
      if (at && root) {
        const d = Math.hypot(door.x - root.x, door.z - root.z);
        Object.assign(me, { x: root.x + ((door.x - root.x) / d) * 8, z: root.z + ((door.z - root.z) / d) * 8 });
      } else if (!insidePiece(hall, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      for (const p of rules.host.sim.players) p.hp = p.maxHp;
      rules.host.tick();
      const h = rules.host.sim.enemies.find((e) => e.kind === 'briarHeart');
      if (h && h.ai !== 'spawn') {
        root ??= { x: h.x, z: h.z };
        phase = Math.max(phase, h.phase);
        walked = Math.hypot(h.x - root.x, h.z - root.z);
      }
    }
    expect(phase).toBe(3);
    expect(walked).toBeGreaterThanOrEqual(1);
  });

  it('grove-speaker: its room fields a Grove Speaker that mends a wounded ally', () => {
    const { rules, join } = floorRoom({ jump: 'grove-speaker' });
    join('a');
    const layout = worldOf(rules).level.dungeon!;
    const area = (p: { inner: { minX: number; maxX: number; minZ: number; maxZ: number } }) => (p.inner.maxX - p.inner.minX) * (p.inner.maxZ - p.inner.minZ);
    const big = layout.pieces.filter((p) => p.fight && p.id !== layout.def.exit).sort((a, b) => area(b) - area(a) || a.id - b.id)[0];
    const door = big.doors.find((d) => d.open)!;
    const seen = new Set<string>();
    let mends = 0;
    for (let t = 0; t < 600; t++) {
      const me = rules.host.sim.players.find((p) => !p.henchman)!;
      if (!insidePiece(big, me.x, me.z)) Object.assign(me, { x: door.x - SIDE_DIR[door.side].x * 2, z: door.z - SIDE_DIR[door.side].z * 2 });
      me.hp = me.maxHp;
      rules.host.tick();
      for (const e of rules.host.sim.enemies) seen.add(e.kind);
      mends += rules.host.sim.events.filter((e) => e.kind === 'mended').length;
    }
    expect([...seen]).toEqual(expect.arrayContaining(['groveSpeaker', 'mossbackTreant']));
    expect(seen.has('priest')).toBe(false);
    expect(mends).toBeGreaterThan(0);
  });
});

// The ember lake's 2 s walk ended 0.3 m short of the room in a real page, so its clip's fight was a
// coin on the first lunge (the critic, 21 Dec): an `untilFight` step lasts until the fight begins.
describe('demoClock', () => {
  const steps: DemoStep[] = [{ s: 1 }, { s: 3, move: [0, 1], untilFight: true }, { s: 2, home: true, loop: true }, { s: 1, attack: true }];
  const at = (t: number) => demoStepAt(steps, t)!.step;

  it('holds the walk past its length until the fight begins', () => {
    const wait: DemoWait = { held: 0 };
    for (let e = 1.01; e < 6.5; e += 1 / 60) expect(at(demoClock(steps, e, wait, false)).move).toEqual([0, 1]);
    const t = demoClock(steps, 6.5, wait, true);
    expect(at(t).home).toBe(true);
    expect(at(demoClock(steps, 7, wait, false)).home).toBe(true);
  });

  it('cuts the walk short the moment the fight begins', () => {
    const wait: DemoWait = { held: 0 };
    expect(at(demoClock(steps, 1.5, wait, false)).move).toEqual([0, 1]);
    expect(demoClock(steps, 1.6, wait, true)).toBeCloseTo(4);
    expect(at(demoClock(steps, 1.6, wait, true)).home).toBe(true);
    expect(demoClock(steps, 2.6, wait, false)).toBeCloseTo(5);
  });

  it('gives up waiting after DEMO_WAIT_MAX_S', () => {
    const wait: DemoWait = { held: 0 };
    let e = 0;
    for (; e < 4 + DEMO_WAIT_MAX_S + 0.5; e += 1 / 60) demoClock(steps, e, wait, false);
    expect(wait.done).toBe(true);
    expect(at(demoClock(steps, e, wait, false)).move).toBeUndefined();
  });

  it('leaves a demo without the step alone', () => {
    const wait: DemoWait = { held: 0 };
    expect(demoClock([{ s: 2, move: [0, 1] }], 1.25, wait, false)).toBe(1.25);
  });
});
