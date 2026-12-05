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
