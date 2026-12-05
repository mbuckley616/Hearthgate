import { tuning } from '../config/tuning';
import { dungeonTypeOf } from './dungeonTypes';
import type { FloorDef } from './generate';
import type { PieceInfo } from './floor';
import type { Side } from './kit';

/**
 * The nave as a set piece (dungeon scale 4, the Crypt's; `docs/dungeon-scale.md`, "Set-piece rooms"):
 * `03` in the game. At most one nave on a Crypt floor gets a portcullis glowing violet in its far end,
 * the end away from the doorway the party comes in by, and its fight issues from there, so it comes
 * down the hall at them. Level data from the seed, on its own hash stream: the generator, props and
 * the other set pieces are untouched, and the server and every browser agree.
 */
export interface Processional {
  /** The nave's piece id. */
  piece: number;
  /** The far end's doorway: where on the wall the portcullis stands, and which wall. */
  x: number;
  z: number;
  side: Side;
  y: number;
  /** The far doorway leads on (its portcullis is the room's gate, down while the fight is on), or is walled. */
  open: boolean;
}

/** A number in [0, 1) from the floor's seed: its own stream. */
function naveHash(seed: number, k: number): number {
  let h = (seed ^ 0x5bd1e995 ^ Math.imul(k + 1, 0x27d4eb2f)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Doorways from the entrance to each piece, through the joined sockets. */
function stepsFromEntrance(def: FloorDef): number[] {
  const dist = def.pieces.map(() => Infinity);
  dist[def.entrance] = 0;
  const queue = [def.entrance];
  while (queue.length) {
    const p = queue.shift()!;
    for (const sk of def.pieces[p].sockets) {
      if (sk.link >= 0 && dist[sk.link] === Infinity) {
        dist[sk.link] = dist[p] + 1;
        queue.push(sk.link);
      }
    }
  }
  return dist;
}

/** The floor's processional nave, or null: not a Crypt, the switch off, or no nave that fights. */
export function processionalFor(def: FloorDef, pieces: readonly PieceInfo[]): Processional | null {
  if (!tuning.dungeon.processional || dungeonTypeOf(def.spec) !== 'hauntedCrypt') return null;
  const naves = pieces.filter((p) => p.kind === 'nave' && p.fight && p.doors.length >= 2);
  if (!naves.length) return null;
  const nave = naves[Math.floor(naveHash(def.spec.seed, 0) * naves.length)];
  const sockets = def.pieces[nave.id].sockets;
  const dist = stepsFromEntrance(def);
  // The way in: the joined doorway whose neighbour is nearest the entrance.
  let inIdx = -1;
  sockets.forEach((sk, i) => {
    if (sk.link >= 0 && (inIdx < 0 || dist[sk.link] < dist[sockets[inIdx].link])) inIdx = i;
  });
  // The two ends are the doorways farthest apart, however the piece is turned.
  const doors = nave.doors;
  let a = 0;
  let b = 1;
  for (let i = 0; i < doors.length; i++) {
    for (let j = i + 1; j < doors.length; j++) {
      if (Math.hypot(doors[i].x - doors[j].x, doors[i].z - doors[j].z) > Math.hypot(doors[a].x - doors[b].x, doors[a].z - doors[b].z)) {
        a = i;
        b = j;
      }
    }
  }
  let far: number;
  if (inIdx < 0) far = naveHash(def.spec.seed, 1) < 0.5 ? a : b;
  else {
    const from = doors[inIdx];
    const da = Math.hypot(doors[a].x - from.x, doors[a].z - from.z);
    const db = Math.hypot(doors[b].x - from.x, doors[b].z - from.z);
    // Come in by a side door, both ends are as far: the seed picks.
    far = Math.abs(da - db) < 1 ? (naveHash(def.spec.seed, 1) < 0.5 ? a : b) : da > db ? a : b;
  }
  const d = doors[far];
  return { piece: nave.id, x: d.x, z: d.z, side: d.side, y: d.y, open: d.open };
}
