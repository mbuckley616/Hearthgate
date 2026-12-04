// Michael, 4 Dec: enemies "slightly more colorful (skeletons exempt)", so they stop blending into the
// grey stone. A goblin, a pig, a hound and a wraith are built livelier than their plain colours; a
// skeleton is built exactly as before. Run by `npm run check`.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { tuning, type EnemyKind } from '@hearthgate/shared/config/tuning';
import { EnemyView } from '../client/src/render/EnemyView';
import { Palette } from '../client/src/render/props';
import { COLOURFUL } from '../client/src/render/enemyColour';

const palette = new Palette(new THREE.Texture());

function colours(kind: EnemyKind): THREE.Color[] {
  const out: THREE.Color[] = [];
  const seen = new Set<THREE.Material>();
  new EnemyView(kind, palette).root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m instanceof THREE.MeshStandardMaterial) || seen.has(m)) continue;
      seen.add(m);
      out.push(m.color.clone());
    }
  });
  return out;
}

function plain(kind: EnemyKind): THREE.Color[] {
  const was = { s: tuning.look.enemySaturation, l: tuning.look.enemyLift };
  tuning.look.enemySaturation = 1;
  tuning.look.enemyLift = 0;
  try {
    return colours(kind);
  } finally {
    tuning.look.enemySaturation = was.s;
    tuning.look.enemyLift = was.l;
  }
}

const hsl = (c: THREE.Color) => c.getHSL({ h: 0, s: 0, l: 0 });

for (const kind of ['cutter', 'shaman', 'warPig', 'ogre', 'hound', 'wraith'] as EnemyKind[]) {
  const before = plain(kind);
  const after = colours(kind);
  assert.equal(after.length, before.length, kind);
  let livelier = 0;
  after.forEach((c, i) => {
    const a = hsl(c);
    const b = hsl(before[i]);
    assert.ok(a.s >= b.s - 1e-6 && a.l >= b.l - 1e-6, `${kind}: no colour duller or darker`);
    if (a.s > b.s + 0.02) livelier++;
  });
  assert.ok(livelier >= after.length / 2, `${kind}: most of its colours livelier (${livelier} of ${after.length})`);
  console.log(`ok    ${kind}: ${livelier} of ${after.length} colours livelier`);
}

for (const kind of ['grunt', 'archer', 'shieldbearer', 'knight', 'priest'] as EnemyKind[]) {
  assert.ok(!COLOURFUL.has(kind));
  assert.deepEqual(colours(kind).map((c) => c.getHex()), plain(kind).map((c) => c.getHex()), `${kind} is bone as it was`);
  console.log(`ok    ${kind}: a skeleton, unchanged`);
}
