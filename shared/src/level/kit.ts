/**
 * The dungeon kit (T4, decisions.md 27 Oct: "pre built components ... hallway, staircase, small
 * room, medium room"): every piece a generated floor is made of, authored in code. A piece covers
 * whole cells of a 6 m grid, so two pieces can never overlap, and its doorways (sockets) sit in the
 * middle of a cell edge, so any two facing sockets line up. A piece's own walls stand inside its
 * cells: neighbours' walls meet back to back and never cross.
 *
 * Plain data and math, like the arena: the generator, the sim (through floor.ts) and the renderer
 * read the same numbers.
 */

/** Grid cell size (m). The slice's arena is five cells across. */
export const CELL = 6;
/** Wall thickness inside a piece's edge (m); two neighbours make a 1 m wall. */
export const WALL_T = 0.5;
/**
 * Wall height above a piece's floor (m). Lower than the arena's 7: the generated halls are narrow
 * and the camera looks over them, the walls fading when they hide the hero.
 */
export const WALL_H = 4.5;
export const DOOR_W = 4;
export const DOOR_H = 3.2;
/** One staircase climbs or drops this much (m), a little more than the arena's ledge, so a change of height reads. */
export const STEP_H = 2.4;
/** Staircase landings at each end (m); the ramp runs between them. */
export const LANDING = 2;

/** n is -z (the slice's north wall), s is +z, e is +x, w is -x. */
export type Side = 'n' | 'e' | 's' | 'w';
export const SIDES: readonly Side[] = ['n', 'e', 's', 'w'];

export const SIDE_DIR: Record<Side, { x: number; z: number }> = {
  n: { x: 0, z: -1 },
  e: { x: 1, z: 0 },
  s: { x: 0, z: 1 },
  w: { x: -1, z: 0 },
};

export const OPPOSITE: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };

export type PieceKind =
  | 'entrance'
  | 'hall'
  | 'hallLong'
  | 'corner'
  | 'tee'
  | 'cross'
  | 'stair'
  | 'small'
  | 'medium'
  | 'large'
  | 'arena'
  | 'guard'
  | 'pillared'
  | 'greatHall'
  | 'cavern'
  | 'round'
  | 'ell'
  | 'crossHall'
  | 'octagon'
  | 'nave'
  | 'tHall'
  | 'cave'
  | 'caveLarge'
  | 'rest'
  | 'boss'
  | 'roadGate'
  | 'road'
  | 'roadBend'
  | 'clearing'
  | 'gatehouse';

/** A doorway on the unrotated piece: which side, which cell along it, and how far above the piece's floor (staircases). */
export interface SocketDef {
  side: Side;
  at: number;
  /** Staircase steps above the piece's base (0 for every flat piece). */
  rise: number;
}

/** Fittings in the unrotated piece's own metres, (0, 0) at its north-west corner. */
export interface PieceDef {
  kind: PieceKind;
  /** Cells along x and z, unrotated. */
  w: number;
  d: number;
  sockets: SocketDef[];
  /** Rooms are fought in; connectors (halls, corners, junctions, stairs) never are. */
  room: boolean;
  /** Name shown on the room's banner when its doors close. */
  title: string;
  pillars: { x: number; z: number; radius: number }[];
  braziers: { x: number; z: number }[];
  /** Solid masonry inside the walls (G5's B: the round chamber's corners), as rects in the piece's own metres. */
  blocks?: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  /**
   * A room bent round its masonry (G5's B: the L-room): the point out from the inside corner that sees
   * down both arms. The room's middle for a bot's route, and where an enemy heads when the corner stands
   * between it and its goal.
   */
  elbow?: { x: number; z: number };
}

const s = (side: Side, at: number, rise = 0): SocketDef => ({ side, at, rise });

const ROUND_SOCKETS = [s('n', 1), s('e', 2), s('s', 2), s('w', 1)];

/** Slices of the round chamber's corner masonry (m): the floor's edge steps out at most this far past the circle. */
const ROUND_STEP = 0.8;

/**
 * The masonry that makes a square piece round: in each corner, one block for the part wholly outside
 * the circle and thin slices following the curve between it and the wall's middle, cut along whichever
 * axis the curve is shallower to, so no step is deeper than ROUND_STEP. Slices in front of a doorway
 * are left out, so every doorway opens into the circle.
 */
function roundBlocks(size: number, sockets: SocketDef[]): NonNullable<PieceDef['blocks']> {
  const lo = WALL_T;
  const hi = size - WALL_T;
  const c = size / 2;
  const r = c - WALL_T;
  const k = r / Math.SQRT2;
  const out: NonNullable<PieceDef['blocks']> = [];
  // Doorway spans along each side, with a little room either side.
  const spans = (side: Side) => sockets.filter((sk) => sk.side === side).map((sk) => [sk.at * CELL + CELL / 2 - DOOR_W / 2 - 0.3, sk.at * CELL + CELL / 2 + DOOR_W / 2 + 0.3]);
  const clear = (side: Side, a: number, b: number) => !spans(side).some(([s0, s1]) => a < s1 && b > s0);
  /** How far in from the wall the circle is at `off` from the middle along the wall. */
  const depth = (off: number) => c - Math.sqrt(Math.max(0, r * r - off * off));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // The corner square outside the circle.
      const cx0 = sx < 0 ? lo : c + k;
      const cz0 = sz < 0 ? lo : c + k;
      out.push({ minX: cx0, maxX: sx < 0 ? c - k : hi, minZ: cz0, maxZ: sz < 0 ? c - k : hi });
      // Slices off the north or south wall, across x from the corner square toward the middle.
      for (let a = k; a > 1e-6; a -= ROUND_STEP) {
        const b = Math.max(0, a - ROUND_STEP);
        // The circle is nearest the wall at the slice's inner end, so the slice stops there and stays outside it.
        const d = depth(b) - WALL_T;
        if (d < 0.1) continue;
        const x0 = sx < 0 ? c - a : c + b;
        const x1 = sx < 0 ? c - b : c + a;
        if (!clear(sz < 0 ? 'n' : 's', x0, x1)) continue;
        out.push(sz < 0 ? { minX: x0, maxX: x1, minZ: lo, maxZ: lo + d } : { minX: x0, maxX: x1, minZ: hi - d, maxZ: hi });
      }
      // And off the west or east wall, across z.
      for (let a = k; a > 1e-6; a -= ROUND_STEP) {
        const b = Math.max(0, a - ROUND_STEP);
        const d = depth(b) - WALL_T;
        if (d < 0.1) continue;
        const z0 = sz < 0 ? c - a : c + b;
        const z1 = sz < 0 ? c - b : c + a;
        if (!clear(sx < 0 ? 'w' : 'e', z0, z1)) continue;
        out.push(sx < 0 ? { minX: lo, maxX: lo + d, minZ: z0, maxZ: z1 } : { minX: hi - d, maxX: hi, minZ: z0, maxZ: z1 });
      }
    }
  }
  return out;
}

/**
 * The masonry that cuts a square piece's corners on the diagonal (dungeon scale 3, the octagon): in
 * each corner, slices ROUND_STEP wide off the north or south wall, each as deep as the diagonal at its
 * end nearer the middle, so the masonry stays outside the octagon and no step is deeper than ROUND_STEP.
 * `cut` is the leg of the corner's triangle along each wall, inside the walls.
 */
function octagonBlocks(size: number, cut: number): NonNullable<PieceDef['blocks']> {
  const lo = WALL_T;
  const hi = size - WALL_T;
  const out: NonNullable<PieceDef['blocks']> = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let a = 0; a < cut - 1e-6; a += ROUND_STEP) {
        const b = Math.min(cut, a + ROUND_STEP);
        const d = cut - b;
        if (d < 0.1) continue;
        const x0 = sx < 0 ? lo + a : hi - b;
        const x1 = sx < 0 ? lo + b : hi - a;
        out.push(sz < 0 ? { minX: x0, maxX: x1, minZ: lo, maxZ: lo + d } : { minX: x0, maxX: x1, minZ: hi - d, maxZ: hi });
      }
    }
  }
  return out;
}

/** The octagon's corner leg: equal sides on a 5 x 5 piece's 29 m inside, (29 - 29 / (1 + sqrt 2)) / 2. */
export const OCTAGON_CUT = 8.5;
/** The T-hall's main hall, in cells from its north wall; its bay runs south from it through the middle two cells. */
export const T_HALL_MAIN = 3;
/** The cross hall's solid corners, square, from the wall (m): arms 12 m wide round 4 m doorways. */
export const CROSS_CORNER = 9;

/** The kit. Sizes in cells; pillars and braziers in metres from the piece's north-west corner. */
export const KIT: Record<PieceKind, PieceDef> = {
  entrance: { kind: 'entrance', w: 2, d: 2, sockets: [s('n', 0), s('e', 1), s('w', 1)], room: false, title: 'The way in', pillars: [], braziers: [] },
  hall: { kind: 'hall', w: 1, d: 1, sockets: [s('n', 0), s('s', 0)], room: false, title: 'Hallway', pillars: [], braziers: [] },
  hallLong: { kind: 'hallLong', w: 1, d: 2, sockets: [s('n', 0), s('s', 0)], room: false, title: 'Hallway', pillars: [], braziers: [] },
  corner: { kind: 'corner', w: 1, d: 1, sockets: [s('s', 0), s('e', 0)], room: false, title: 'Corner', pillars: [], braziers: [] },
  tee: { kind: 'tee', w: 1, d: 1, sockets: [s('s', 0), s('e', 0), s('w', 0)], room: false, title: 'Junction', pillars: [], braziers: [] },
  cross: { kind: 'cross', w: 1, d: 1, sockets: [s('n', 0), s('e', 0), s('s', 0), s('w', 0)], room: false, title: 'Crossing', pillars: [], braziers: [] },
  // Unrotated, the stair climbs northward: its south doorway is at its base, its north one a step up.
  stair: { kind: 'stair', w: 1, d: 2, sockets: [s('s', 0, 0), s('n', 0, 1)], room: false, title: 'Staircase', pillars: [], braziers: [] },
  small: { kind: 'small', w: 2, d: 2, sockets: [s('n', 0), s('e', 1), s('s', 1), s('w', 0)], room: true, title: 'A guard room', pillars: [], braziers: [] },
  medium: {
    kind: 'medium',
    w: 3,
    d: 3,
    sockets: [s('n', 1), s('e', 1), s('s', 1), s('w', 1)],
    room: true,
    title: 'The hall of pillars',
    pillars: [
      { x: 5, z: 5, radius: 0.6 },
      { x: 13, z: 5, radius: 0.6 },
      { x: 5, z: 13, radius: 0.6 },
      { x: 13, z: 13, radius: 0.6 },
    ],
    braziers: [],
  },
  large: {
    kind: 'large',
    w: 4,
    d: 4,
    sockets: [s('n', 1), s('n', 2), s('e', 1), s('s', 2), s('w', 2)],
    room: true,
    title: 'The great hall',
    pillars: [
      { x: 7, z: 7, radius: 0.7 },
      { x: 17, z: 7, radius: 0.7 },
      { x: 7, z: 17, radius: 0.7 },
      { x: 17, z: 17, radius: 0.7 },
    ],
    braziers: [
      { x: 12, z: 3.2 },
      { x: 12, z: 20.8 },
    ],
  },
  // The slice's arena (30 m, its pillars where its pillars stand), without the ledge.
  arena: {
    kind: 'arena',
    w: 5,
    d: 5,
    sockets: [s('n', 2), s('e', 2), s('s', 2), s('w', 2)],
    room: true,
    title: 'The pit',
    pillars: [
      { x: 9.5, z: 11, radius: 0.75 },
      { x: 20.5, z: 11, radius: 0.75 },
      { x: 8, z: 21, radius: 0.75 },
      { x: 22, z: 21, radius: 0.75 },
      { x: 15, z: 15.5, radius: 0.9 },
    ],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 27.4, z: 2.6 },
      { x: 2.6, z: 27.4 },
      { x: 27.4, z: 27.4 },
    ],
  },
  // D2 (Michael 28 Oct: "much wider / expansive spaces", room for four): the rooms a generated floor
  // is fought in now, each a size up from the four above, which stay for hand-built dungeons.
  guard: {
    kind: 'guard',
    w: 3,
    d: 3,
    sockets: [s('n', 1), s('e', 1), s('s', 1), s('w', 1)],
    room: true,
    title: 'A guard room',
    pillars: [],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 15.4, z: 15.4 },
    ],
  },
  pillared: {
    kind: 'pillared',
    w: 4,
    d: 4,
    sockets: [s('n', 1), s('e', 2), s('s', 2), s('w', 1)],
    room: true,
    title: 'The hall of pillars',
    pillars: [
      { x: 8, z: 8, radius: 0.7 },
      { x: 16, z: 8, radius: 0.7 },
      { x: 8, z: 16, radius: 0.7 },
      { x: 16, z: 16, radius: 0.7 },
    ],
    braziers: [
      { x: 12, z: 2.6 },
      { x: 12, z: 21.4 },
    ],
  },
  greatHall: {
    kind: 'greatHall',
    w: 6,
    d: 5,
    sockets: [s('n', 1), s('n', 4), s('e', 2), s('s', 1), s('s', 4), s('w', 2)],
    room: true,
    title: 'The great hall',
    pillars: [
      { x: 9, z: 10, radius: 0.8 },
      { x: 18, z: 10, radius: 0.8 },
      { x: 27, z: 10, radius: 0.8 },
      { x: 9, z: 20, radius: 0.8 },
      { x: 18, z: 20, radius: 0.8 },
      { x: 27, z: 20, radius: 0.8 },
    ],
    braziers: [
      { x: 2.6, z: 15 },
      { x: 33.4, z: 15 },
    ],
  },
  cavern: {
    kind: 'cavern',
    w: 7,
    d: 7,
    sockets: [s('n', 3), s('e', 3), s('s', 3), s('w', 3)],
    room: true,
    title: 'The pit',
    pillars: [
      { x: 11, z: 11, radius: 0.9 },
      { x: 31, z: 11, radius: 0.9 },
      { x: 11, z: 31, radius: 0.9 },
      { x: 31, z: 31, radius: 0.9 },
      { x: 21, z: 16, radius: 1.1 },
      { x: 15, z: 26, radius: 0.8 },
      { x: 28, z: 25, radius: 0.8 },
    ],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 39.4, z: 2.6 },
      { x: 2.6, z: 39.4 },
      { x: 39.4, z: 39.4 },
    ],
  },
  // G5's B (Michael's C, 4 Nov): a round chamber, its corners filled with stepped masonry, so a fight
  // in it circles and nobody can be pinned in a corner. Four fires round the middle light it.
  round: {
    kind: 'round',
    w: 4,
    d: 4,
    sockets: ROUND_SOCKETS,
    room: true,
    title: 'The round chamber',
    pillars: [],
    braziers: [
      { x: 6.7, z: 6.7 },
      { x: 17.3, z: 6.7 },
      { x: 6.7, z: 17.3 },
      { x: 17.3, z: 17.3 },
    ],
    blocks: roundBlocks(4 * CELL, ROUND_SOCKETS),
  },
  // G5's B (Michael's C, 4 Nov): the L-room, a 4 x 4 cell room with its north-east quarter solid, so a
  // fight in it has a corner to fall back round and enemies come at it from two arms. Each arm is two
  // cells wide, a room for four; a doorway at the end of each arm and one on each outer side.
  ell: {
    kind: 'ell',
    w: 4,
    d: 4,
    sockets: [s('n', 0), s('w', 1), s('s', 2), s('e', 3)],
    room: true,
    title: 'The crooked hall',
    pillars: [],
    braziers: [{ x: 2.6, z: 21.4 }],
    blocks: [{ minX: 2 * CELL, maxX: 4 * CELL - WALL_T, minZ: WALL_T, maxZ: 2 * CELL }],
    elbow: { x: 2 * CELL - 2.2, z: 2 * CELL + 2.2 },
  },
  // Dungeon scale 3 (Michael, 4 Dec, A): the cross hall, a 5 x 5 room with its four corners solid, so
  // four arms come in on a middle to hold. The middle is where an enemy heads when a corner is in its way.
  crossHall: {
    kind: 'crossHall',
    w: 5,
    d: 5,
    sockets: [s('n', 2), s('e', 2), s('s', 2), s('w', 2)],
    room: true,
    title: 'The cross hall',
    pillars: [],
    braziers: [
      { x: 10.6, z: 10.6 },
      { x: 19.4, z: 10.6 },
      { x: 10.6, z: 19.4 },
      { x: 19.4, z: 19.4 },
    ],
    blocks: [
      { minX: WALL_T, maxX: CROSS_CORNER, minZ: WALL_T, maxZ: CROSS_CORNER },
      { minX: 5 * CELL - CROSS_CORNER, maxX: 5 * CELL - WALL_T, minZ: WALL_T, maxZ: CROSS_CORNER },
      { minX: WALL_T, maxX: CROSS_CORNER, minZ: 5 * CELL - CROSS_CORNER, maxZ: 5 * CELL - WALL_T },
      { minX: 5 * CELL - CROSS_CORNER, maxX: 5 * CELL - WALL_T, minZ: 5 * CELL - CROSS_CORNER, maxZ: 5 * CELL - WALL_T },
    ],
    elbow: { x: 2.5 * CELL, z: 2.5 * CELL },
  },
  // And the octagon: the round chamber's circling fight, with straight walls to put a back to.
  octagon: {
    kind: 'octagon',
    w: 5,
    d: 5,
    sockets: [s('n', 2), s('e', 2), s('s', 2), s('w', 2)],
    room: true,
    title: 'The octagon',
    pillars: [],
    braziers: [
      { x: 8.5, z: 8.5 },
      { x: 21.5, z: 8.5 },
      { x: 8.5, z: 21.5 },
      { x: 21.5, z: 21.5 },
    ],
    blocks: octagonBlocks(5 * CELL, OCTAGON_CUT),
  },
  // The nave (dungeon scale 3, the Crypt's): a long hall, 3 x 7, between two rows of tall columns, so
  // the fight comes down it at you. Doorways at each end and one each side of its middle.
  nave: {
    kind: 'nave',
    w: 3,
    d: 7,
    sockets: [s('n', 1), s('s', 1), s('e', 3), s('w', 3)],
    room: true,
    title: 'The nave',
    pillars: [6, 12, 18, 24, 30, 36].flatMap((z) => [
      { x: 5, z, radius: 0.8 },
      { x: 13, z, radius: 0.8 },
    ]),
    braziers: [
      { x: 2.4, z: 9 },
      { x: 15.6, z: 9 },
      { x: 2.4, z: 33 },
      { x: 15.6, z: 33 },
    ],
  },
  // The T-hall: a main hall 6 x 3 and a 2 x 2 bay off its middle to fall back into, the rest of the
  // 6 x 5 square solid. The bay's mouth is where an enemy heads when the masonry stands in its way.
  tHall: {
    kind: 'tHall',
    w: 6,
    d: 5,
    sockets: [s('n', 1), s('n', 4), s('e', 1), s('w', 1), s('s', 2)],
    room: true,
    title: 'The T-hall',
    pillars: [],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 33.4, z: 2.6 },
      { x: 21.4, z: 27.4 },
    ],
    blocks: [
      { minX: WALL_T, maxX: 2 * CELL, minZ: T_HALL_MAIN * CELL, maxZ: 5 * CELL - WALL_T },
      { minX: 4 * CELL, maxX: 6 * CELL - WALL_T, minZ: T_HALL_MAIN * CELL, maxZ: 5 * CELL - WALL_T },
    ],
    elbow: { x: 3 * CELL, z: T_HALL_MAIN * CELL - 3 },
  },
  // The caves (dungeon scale 3, the Warrens'): open rock whose outcrops `floor.ts` places from the
  // floor's seed (`outcropsFor`), so no two are alike and an archer's line is broken somewhere. The
  // empty `blocks` says there is masonry to keep clear of, as the lava's choice of room reads it.
  cave: {
    kind: 'cave',
    w: 4,
    d: 4,
    sockets: [s('n', 1), s('e', 2), s('s', 2), s('w', 1)],
    room: true,
    title: 'The cave',
    pillars: [],
    braziers: [{ x: 2.6, z: 21.4 }],
    blocks: [],
  },
  caveLarge: {
    kind: 'caveLarge',
    w: 6,
    d: 6,
    sockets: [s('n', 2), s('e', 3), s('s', 3), s('w', 2)],
    room: true,
    title: 'The deep cave',
    pillars: [],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 33.4, z: 33.4 },
    ],
    blocks: [],
  },
  // A dead end the party reaches at the far side of a floor: the rings to go deeper or go home.
  rest: { kind: 'rest', w: 3, d: 3, sockets: [s('s', 1)], room: false, title: 'A place to rest', pillars: [], braziers: [{ x: 9, z: 9 }] },
  // The road kit (towns 3, `docs/towns.md` "The road"): a road's stretch is a chain of these on the same
  // 6 m grid, flat, walled by what will be drawn as cliffs and trees. The camp between stretches is the
  // rest room, so its rings and portal work as they do below ground.
  roadGate: { kind: 'roadGate', w: 2, d: 2, sockets: [s('n', 0)], room: false, title: 'The town gate', pillars: [], braziers: [] },
  road: { kind: 'road', w: 1, d: 2, sockets: [s('n', 0), s('s', 0)], room: false, title: 'The road', pillars: [], braziers: [] },
  // A wide bend, so a stretch winds without a dungeon's tight corners.
  roadBend: { kind: 'roadBend', w: 2, d: 2, sockets: [s('s', 0), s('e', 0)], room: false, title: 'The road bends', pillars: [], braziers: [] },
  // An ambush: a fight room whose shut doors are the fallen tree or the overturned cart across the road.
  // Its two ways are offset so the road crosses it on a slant; the trees stand clear of that line.
  clearing: {
    kind: 'clearing',
    w: 4,
    d: 4,
    sockets: [s('s', 1), s('n', 2)],
    room: true,
    title: 'An ambush',
    pillars: [
      { x: 4, z: 5, radius: 0.8 },
      { x: 20, z: 7, radius: 0.8 },
      { x: 5, z: 19, radius: 0.8 },
    ],
    braziers: [],
  },
  // The last stretch's end: the tougher band at the new town's gatehouse.
  gatehouse: { kind: 'gatehouse', w: 3, d: 3, sockets: [s('s', 1)], room: true, title: 'The gatehouse', pillars: [], braziers: [{ x: 9, z: 3 }] },
  // The last floor's end: the Warden's hall, as wide as the slice's arena.
  boss: {
    kind: 'boss',
    w: 5,
    d: 5,
    sockets: [s('s', 2)],
    room: true,
    title: 'The Warden',
    pillars: [
      { x: 8, z: 8, radius: 0.75 },
      { x: 22, z: 8, radius: 0.75 },
      { x: 8, z: 22, radius: 0.75 },
      { x: 22, z: 22, radius: 0.75 },
    ],
    braziers: [
      { x: 2.6, z: 2.6 },
      { x: 27.4, z: 2.6 },
      { x: 2.6, z: 27.4 },
      { x: 27.4, z: 27.4 },
    ],
  },
};

/** Rotate a side by r quarter turns clockwise seen from above (n -> e -> s -> w). */
export function rotSide(side: Side, r: number): Side {
  return SIDES[(SIDES.indexOf(side) + r) % 4];
}

/** A piece's size in cells after r quarter turns. */
export function rotSize(def: PieceDef, r: number): { w: number; d: number } {
  return r % 2 === 0 ? { w: def.w, d: def.d } : { w: def.d, d: def.w };
}

/** The cell (within the unrotated piece) a socket's doorway opens from. */
function socketCell(def: PieceDef, sk: SocketDef): { x: number; z: number } {
  switch (sk.side) {
    case 'n':
      return { x: sk.at, z: 0 };
    case 's':
      return { x: sk.at, z: def.d - 1 };
    case 'w':
      return { x: 0, z: sk.at };
    case 'e':
      return { x: def.w - 1, z: sk.at };
  }
}

/** A socket after rotating the piece: its cell within the rotated footprint and the side it faces. */
export function rotSocket(def: PieceDef, sk: SocketDef, r: number): { x: number; z: number; side: Side } {
  let c = socketCell(def, sk);
  let w = def.w;
  let d = def.d;
  for (let i = 0; i < r; i++) {
    // A quarter turn: (x, z) in a w x d footprint goes to (d - 1 - z, x) in a d x w one.
    c = { x: d - 1 - c.z, z: c.x };
    [w, d] = [d, w];
  }
  return { ...c, side: rotSide(sk.side, r) };
}

/** A point in the unrotated piece's metres, after r quarter turns (still relative to the footprint's corner). */
export function rotPoint(def: PieceDef, x: number, z: number, r: number): { x: number; z: number } {
  let W = def.w * CELL;
  let D = def.d * CELL;
  let p = { x, z };
  for (let i = 0; i < r; i++) {
    p = { x: D - p.z, z: p.x };
    [W, D] = [D, W];
  }
  return p;
}
