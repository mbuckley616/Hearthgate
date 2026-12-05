// Each telegraph colour its own edge (menus 8, the menus note's "Colour alone"): a strike solid, a heavy double,
// a projectile dashed, magic runed, so the four read apart without colour. Run by `npm run check`.
import assert from 'node:assert/strict';
import { edgePieces } from '../client/src/render/telegraphEdges';
import type { TelegraphColour } from '../shared/src/sim/roles';

const KINDS: TelegraphColour[] = ['strike', 'heavy', 'projectile', 'magic'];
const TURN = Math.PI * 2;
const covered = (ps: { length: number }[]) => ps.reduce((s, p) => s + p.length, 0);

for (const arc of [TURN, Math.PI / 2]) {
  const sig = new Set<string>();
  for (const k of KINDS) {
    const ps = edgePieces(k, arc);
    for (const p of ps) {
      assert.ok(p.inner < p.outer && p.outer <= 1 && p.inner > 0.8, `${k}: a band inside the outline`);
      assert.ok(p.start >= -arc / 2 - 1e-9 && p.start + p.length <= arc / 2 + 1e-9, `${k}: within the shape's arc`);
    }
    sig.add(JSON.stringify(ps.map((p) => [p.inner, p.outer, +(p.length / arc).toFixed(3)])));
  }
  assert.equal(sig.size, KINDS.length, 'each colour its own edge');
}

const strike = edgePieces('strike');
assert.equal(strike.length, 1, 'a strike: one solid ring');
assert.ok(Math.abs(strike[0].length - TURN) < 1e-9);
const heavy = edgePieces('heavy');
assert.equal(heavy.length, 2, 'a heavy: two rings');
assert.ok(heavy.every((p) => Math.abs(p.length - TURN) < 1e-9) && heavy[1].outer < heavy[0].inner, 'a heavy: two whole rings, one inside the other');
const dashed = edgePieces('projectile');
assert.ok(dashed.length >= 8, 'a projectile: dashes');
assert.ok(covered(dashed) < TURN * 0.6, 'a projectile: gaps between its dashes');
const runed = edgePieces('magic');
assert.ok(Math.abs(runed[0].length - TURN) < 1e-9 && runed[0].outer - runed[0].inner < 0.04, 'magic: a thin whole edge');
assert.ok(runed.slice(1).every((p) => p.outer < runed[0].inner), 'magic: its runes inside the edge');
assert.ok(runed.length > 8, 'magic: runes round the ring');
console.log('ok    telegraph edges: a strike solid, a heavy double, a projectile dashed, magic runed');
