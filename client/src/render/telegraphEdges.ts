import type { TelegraphColour } from '@hearthgate/shared/sim/roles';

/**
 * A telegraph's edge by its kind (menus 8; the menus note's "Colour alone"): a strike's edge solid, a heavy's
 * double, a projectile's or charge's dashed, magic's runed (a thin ring with marks inside it), so the colours
 * read apart without colour. Pieces of ring on a unit radius: `inner` to `outer`, from `start` for `length`
 * (radians, within the shape's own arc). Plain numbers, so the check reads them without a renderer.
 */
export interface EdgePiece {
  inner: number;
  outer: number;
  start: number;
  length: number;
}

const DASHES_A_TURN = 20;
const RUNES_A_TURN = 10;

export function edgePieces(kind: TelegraphColour, arc = Math.PI * 2): EdgePiece[] {
  const from = -arc / 2;
  if (kind === 'strike') return [{ inner: 0.94, outer: 1, start: from, length: arc }];
  if (kind === 'heavy')
    return [
      { inner: 0.95, outer: 1, start: from, length: arc },
      { inner: 0.84, outer: 0.89, start: from, length: arc },
    ];
  if (kind === 'projectile') {
    // Dashes on the edge itself, as long as the gaps between them.
    const n = Math.max(3, Math.round((DASHES_A_TURN * arc) / (Math.PI * 2)));
    const step = arc / n;
    return Array.from({ length: n }, (_, i) => ({ inner: 0.93, outer: 1, start: from + i * step + step * 0.25, length: step * 0.5 }));
  }
  // Magic: a thin edge, and runes inside it, each a short mark and a dot.
  const n = Math.max(2, Math.round((RUNES_A_TURN * arc) / (Math.PI * 2)));
  const step = arc / n;
  const out: EdgePiece[] = [{ inner: 0.97, outer: 1, start: from, length: arc }];
  for (let i = 0; i < n; i++) {
    const at = from + (i + 0.5) * step;
    out.push({ inner: 0.83, outer: 0.93, start: at - 0.035, length: 0.07 });
    out.push({ inner: 0.86, outer: 0.9, start: at + step * 0.22, length: step * 0.18 });
  }
  return out;
}

/** How many jump icons ride a low circle's front: one on a cone, three round a circle. */
export const JUMP_ICONS_ON_CIRCLE = 3;

/**
 * Where the jump icons (menus 8: a low blow a jump clears) ride on a telegraph, in the marker's own frame
 * (a cone points along +X): on the growing fill's front edge, so the icon travels out with the wave. Never
 * nearer the middle than a third of the radius, so it does not sit on the enemy's feet at the wind-up's start.
 * Written into `out`, so the view's update allocates nothing.
 */
export function jumpIconAt(shape: 'circle' | 'cone', radius: number, progress: number, i: number, out: { x: number; z: number }): void {
  const d = radius * Math.min(1, Math.max(1 / 3, progress));
  const a = shape === 'cone' ? 0 : (i * Math.PI * 2) / JUMP_ICONS_ON_CIRCLE + Math.PI / 2;
  out.x = d * Math.cos(a);
  out.z = shape === 'cone' ? 0 : d * Math.sin(a);
}

export const jumpIconCount = (shape: 'circle' | 'cone'): number => (shape === 'cone' ? 1 : JUMP_ICONS_ON_CIRCLE);

/** Every icon's spot at once, for the check. */
export function jumpIconSpots(shape: 'circle' | 'cone', radius: number, progress: number): { x: number; z: number }[] {
  return Array.from({ length: jumpIconCount(shape) }, (_, i) => {
    const p = { x: 0, z: 0 };
    jumpIconAt(shape, radius, progress, i, p);
    return p;
  });
}
