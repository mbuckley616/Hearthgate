// The square's hanging signs (`docs/look.md` 4): an icon each building is known by, and its tier as gold studs,
// not a numeral. Run by `npm run check`.
import assert from 'node:assert/strict';
import { ICON_COLOUR, SIGN_EDGE, SIGN_SIZE, SIGN_STUD, STUD_ROW, signAt, signPixels, type SignIcon } from '../client/src/render/signs';

const ICONS: SignIcon[] = ['sack', 'mug', 'chest', 'ring'];
const count = (data: Uint8Array, colour: number, rows: [number, number] = [0, SIGN_SIZE - 1]) => {
  let n = 0;
  for (let r = rows[0]; r <= rows[1]; r++) for (let x = 0; x < SIGN_SIZE; x++) if (signAt(data, x, r) === colour) n++;
  return n;
};

// Each icon is drawn in its own colour, big enough to read across the square, inside a dark edge.
const shapes = new Set<string>();
for (const icon of ICONS) {
  const d = signPixels(icon, 1);
  assert.ok(count(d, ICON_COLOUR[icon]) >= 60, `${icon}: ${count(d, ICON_COLOUR[icon])} pixels of its colour`);
  assert.equal(signAt(d, 0, 0), SIGN_EDGE, `${icon}: the edge`);
  let mask = '';
  for (let r = 0; r < SIGN_SIZE; r++) for (let x = 0; x < SIGN_SIZE; x++) mask += signAt(d, x, r) === ICON_COLOUR[icon] ? '1' : '0';
  shapes.add(mask);
}
assert.equal(shapes.size, ICONS.length, 'four different shapes, not one in four colours');
console.log('ok    a sack, a mug, a chest and the ring, each its own shape');

// The tier as studs along the foot: one, two, three, four; none above the foot.
for (const icon of ICONS)
  for (let tier = 1; tier <= 4; tier++) {
    const d = signPixels(icon, tier);
    // Each stud is three pixels wide and two tall.
    assert.equal(count(d, SIGN_STUD, [STUD_ROW, STUD_ROW + 1]), tier * 6, `${icon} at tier ${tier}`);
    let runs = 0;
    for (let x = 0; x < SIGN_SIZE; x++) if (signAt(d, x, STUD_ROW) === SIGN_STUD && (x === 0 || signAt(d, x - 1, STUD_ROW) !== SIGN_STUD)) runs++;
    assert.equal(runs, tier, `${icon} at tier ${tier}: ${runs} studs apart`);
  }
console.log('ok    the tier is a gold stud a tier along the sign\'s foot');
