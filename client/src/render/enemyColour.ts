import * as THREE from 'three';
import { tuning } from '@hearthgate/shared/config/tuning';
import type { EnemyKind } from '@hearthgate/shared/config/tuning';

/**
 * The enemies that are not bones (Michael, 4 Dec: "we should make them slightly more colorful
 * (skeletons exempt) - they kinda just blend into the grey backgrounds of the dungeons"): the
 * Warrens' goblins, their pigs and ogre, the Crypt's hounds and wraiths.
 */
export const COLOURFUL: ReadonlySet<EnemyKind> = new Set<EnemyKind>([
  'cutter', 'slinger', 'nestSlinger', 'potlid', 'potlidCrew', 'shaman', 'packLeader', 'chieftain', 'grubnose',
  'warPig', 'ogre', 'hound', 'wraith', 'ghoul', 'cultist', 'rats', 'wolf', 'bandit', 'thornling', 'briarSpitter', 'barkshield', 'tuskedBoar', 'rootedCultist', 'mossbackTreant', 'thornWarden', 'groveSpeaker', 'stoneSinger', 'barkElder', 'knotling', 'banditArcher', 'banditGuard', 'banditCaptain', 'hedgeWitch', 'hornblower',
]);

const hsl = { h: 0, s: 0, l: 0 };

/** A colour more saturated by `look.enemySaturation` and lifted by `look.enemyLift`, its hue kept. */
export function livelier(c: THREE.Color): void {
  c.getHSL(hsl);
  const s = Math.min(1, hsl.s * tuning.look.enemySaturation);
  const l = Math.min(0.85, hsl.l + tuning.look.enemyLift * (1 - hsl.l));
  c.setHSL(hsl.h, s, l);
}

/** Every material of a non-skeleton kind made livelier, once, as its view is built. */
export function brighten(kind: EnemyKind, materials: readonly THREE.MeshStandardMaterial[]): void {
  if (!COLOURFUL.has(kind)) return;
  for (const m of materials) livelier(m.color);
}
