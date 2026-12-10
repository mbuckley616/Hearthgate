import { describe, expect, it } from 'vitest';
import { addPlayer, type Loadout } from '../sim/coop';
import { emptyMods } from '../sim/gear';
import { stepDoors, stepPlayer } from '../sim/player';
import { idleCommand, type PlayerState } from '../sim/types';
import { createSimState } from '../sim/world';
import { buildWorld } from './arena';
import { mossford } from './mossford';
import { townLevel } from './townLevel';
import { plotSpot, STRONGBOX_HALF, strongboxInReach, TALK_RANGE, village } from './village';

const world = buildWorld(mossford);
const v = mossford.village!;
const loadout: Loadout = { name: 'p', xp: { sword: 0, bow: 0, staff: 0 }, mods: emptyMods(), maxHp: 100 };
const DT = 1 / 60;

function walkAt(p: PlayerState, s: ReturnType<typeof createSimState>, x: number, z: number, done: () => boolean, interact = true) {
  for (let i = 0; i < 600 && !done(); i++) {
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const cmd = { ...idleCommand(), moveX: dx / d, moveZ: dz / d, aimX: dx / d, aimZ: dz / d, interact };
    stepPlayer(p, cmd, DT, world, s);
    stepDoors(s, world, { [p.id]: cmd });
  }
}

/** Every solid thing on the square as a footprint (circles as their boxes), for the overlap checks. */
function footprints() {
  const out: { id: string; minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
  for (const b of v.buildings) out.push({ id: b.id, minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ });
  const circle = (id: string, x: number, z: number, r: number) => out.push({ id, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
  for (const t of v.trees) circle(`tree ${t.x},${t.z}`, t.x, t.z, t.radius);
  circle('well', v.well.x, v.well.z, v.well.radius);
  circle('portal', v.portal.x, v.portal.z, v.portal.radius);
  const s = v.strongbox!;
  out.push({ id: 'strongbox', minX: s.x - STRONGBOX_HALF.w, maxX: s.x + STRONGBOX_HALF.w, minZ: s.z - STRONGBOX_HALF.d, maxZ: s.z + STRONGBOX_HALF.d });
  for (const n of v.villagers) if (Math.abs(n.x) < 30 && Math.abs(n.z) < 30) circle(n.id, n.x, n.z, 0.45);
  return out;
}

describe('Mossford, town two’s square (towns 5)', () => {
  it('is the town’s own: Shrine, Store and Alchemist, a strongbox, no Tavern or Storehouse; Hearthwick keeps its square', () => {
    expect(v.buildings.map((b) => b.id).sort()).toEqual(['alchemist', 'shrine', 'store']);
    expect(v.strongbox).toBeDefined();
    expect(townLevel('mossford')).toBe(mossford);
    expect(townLevel('hearthwick')).toBe(village);
    expect(village.village!.strongbox).toBeUndefined();
    // The frame is Hearthwick's: the same palisade and spawn, so a road's arrival and a travel land alike.
    expect(mossford.floorSize).toBe(village.floorSize);
    expect(mossford.spawn).toEqual(village.spawn);
    expect(world.colliders.some((c) => c.id === 'strongbox')).toBe(true);
  });

  it('keeps everything inside the palisade and nothing on top of anything else, a step clear between', () => {
    const h = mossford.floorSize / 2 - 1;
    const all = footprints();
    for (const f of all) expect([f.id, f.minX >= -h && f.maxX <= h && f.minZ >= -h && f.maxZ <= h]).toEqual([f.id, true]);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i];
        const b = all[j];
        const apart = a.maxX + 0.8 <= b.minX || b.maxX + 0.8 <= a.minX || a.maxZ + 0.8 <= b.minZ || b.maxZ + 0.8 <= a.minZ;
        expect([a.id, b.id, apart]).toEqual([a.id, b.id, true]);
      }
  });

  it('lets a hero from the gate, past the well, walk straight to every door, the ring, the strongbox, the gate-warden and a ruin’s keeper outside it', () => {
    const s = createSimState(mossford, [], world);
    const targets: [string, number, number, number][] = [
      ...v.buildings.map((b): [string, number, number, number] => [b.id, b.door.x, b.door.z, 1.6]),
      ...v.buildings.map((b): [string, number, number, number] => [`${b.id} plot`, plotSpot(b).x, plotSpot(b).z, TALK_RANGE - 0.5]),
      ['portal', v.portal.x, v.portal.z, 0.5],
      ['strongbox', v.strongbox!.x, v.strongbox!.z, TALK_RANGE - 0.5],
      ...v.villagers.filter((n) => n.gate).map((n): [string, number, number, number] => [n.id, n.x, n.z, TALK_RANGE - 0.5]),
    ];
    for (const [id, x, z, near] of targets) {
      const p = addPlayer(s, world, `p-${id}`, loadout, false);
      p.x = mossford.spawn.x;
      p.z = mossford.spawn.z;
      // Round the well first, as anyone crossing the square does.
      walkAt(p, s, 3.5, 2, () => Math.hypot(p.x - 3.5, p.z - 2) < 0.3, false);
      walkAt(p, s, x, z, () => Math.hypot(p.x - x, p.z - z) < near, false);
      expect([id, Math.hypot(p.x - x, p.z - z) < near]).toEqual([id, true]);
      s.players.splice(s.players.indexOf(p), 1);
    }
  });

  it('puts the strongbox in reach of a hero pressed against any side of it, with no keeper nearer to take the F', () => {
    const b = v.strongbox!;
    expect(strongboxInReach(v, mossford.spawn.x, mossford.spawn.z)).toBe(false);
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const s = createSimState(mossford, [], world);
      const p = addPlayer(s, world, 'p1', loadout, false);
      p.x = b.x + dx * 2;
      p.z = b.z + dz * 2;
      // Walk into the chest until it stops the hero.
      walkAt(p, s, b.x, b.z, () => false);
      expect([dx, dz, strongboxInReach(v, p.x, p.z)]).toEqual([dx, dz, true]);
      for (const n of v.villagers) expect([n.id, Math.hypot(n.x - p.x, n.z - p.z) >= TALK_RANGE]).toEqual([n.id, true]);
    }
    // Hearthwick's square has none: Marta's storehouse keeps the stash there.
    expect(strongboxInReach(village.village!, 8, -16.5)).toBe(false);
  });

  // The doors come in pairs: a building's front door, then the way out of its inside.
  const pairs = v.interiors.map((r, i) => ({ r, into: v.doors[2 * i], out: v.doors[2 * i + 1] }));

  it.each(pairs.map((p) => [p.r.building, p]))('%s: in through its front door, its keeper in reach at the counter, and out again', (_name, { r, into, out }) => {
    const s = createSimState(mossford, [], world);
    const p = addPlayer(s, world, 'p1', loadout, false);
    const inside = () => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;
    p.x = out.toX;
    p.z = out.toZ;
    walkAt(p, s, into.x, into.z, inside);
    expect(inside()).toBe(true);
    const keeper = v.villagers.find((n) => n.building === r.building)!;
    expect(keeper.x >= r.minX && keeper.x <= r.maxX && keeper.z >= r.minZ && keeper.z <= r.maxZ).toBe(true);
    walkAt(p, s, keeper.x, keeper.z, () => false);
    expect(Math.hypot(p.x - keeper.x, p.z - keeper.z)).toBeLessThan(TALK_RANGE);
    walkAt(p, s, out.x, out.z, () => !inside());
    expect(Math.hypot(p.x - out.toX, p.z - out.toZ)).toBeLessThan(1.5);
  });

  it('shuts a plot’s door: the Alchemist still a ruin leads nowhere', () => {
    const s = createSimState(mossford, [], world);
    s.plots = ['alchemist'];
    const p = addPlayer(s, world, 'p1', loadout, false);
    const [, , , , into] = v.doors;
    p.x = into.x;
    p.z = into.z;
    stepDoors(s, world, { p1: { ...idleCommand(), interact: true } });
    expect(Math.hypot(p.x - into.x, p.z - into.z)).toBeLessThan(0.01);
  });
});
