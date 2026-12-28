import type { EnemyKind } from '@hearthgate/shared/config/tuning';
import type { DungeonType } from '@hearthgate/shared/level/dungeonTypes';
import { roleOf, type EnemyRole } from '@hearthgate/shared/sim/roles';

/**
 * Key enemies as portraits (menus 6, Wren's menu to its concept art `01`): a 16x16 head a role, drawn in the
 * dungeon type's flesh, so a Crypt's Skeleton Warrior is a bone skull and a Warrens Cutter the same face in
 * goblin green. SVG, not a canvas, so the check can read it without a page. Letters: A the flesh, B its shade,
 * C the eyes' glow, D the gear's colour; the rest are fixed (k outline, s steel, d dark steel, g gold, r red,
 * n brown, p purple).
 */
const FIXED: Record<string, string> = {
  k: '#160c1c',
  s: '#b9c2cc',
  d: '#5e6670',
  g: '#e0b04a',
  r: '#c8372a',
  n: '#6a4026',
  p: '#8a5ad8',
};

interface Flesh {
  A: string;
  B: string;
  C: string;
  D: string;
}

const CRYPT: Flesh = { A: '#e6dcc0', B: '#9c907a', C: '#b58cff', D: '#4a3270' };
const GOBLIN: Flesh = { A: '#7cae4a', B: '#4a6e2a', C: '#ffd27a', D: '#7a4a26' };

/** Each type's flesh; a type with none of its own borrows the Crypt's, as rosters do. */
const FLESH: Partial<Record<DungeonType, Flesh>> = { hauntedCrypt: CRYPT, goblinWarrens: GOBLIN };

/** A resident that is not its type's flesh (the Crypt's ghoul, not bones) keeps its own, wherever it is. */
const KIND_FLESH: Partial<Record<EnemyKind, Flesh>> = {
  ghoul: { A: '#9aae78', B: '#5e6e44', C: '#ffd84a', D: '#3e2a26' },
  cultist: { A: '#d8b494', B: '#8a6a56', C: '#b070ff', D: '#8a1a1e' },
  rats: { A: '#7a665a', B: '#4a3a32', C: '#ff4a3a', D: '#b08a80' },
  wolf: { A: '#8a8478', B: '#4e4a44', C: '#ffd84a', D: '#c8c0b0' },
  bandit: { A: '#c9a07e', B: '#5a3e28', C: '#2a1a14', D: '#3e5a32' },
  thornling: { A: '#5e7a2e', B: '#4a3a22', C: '#e0a030', D: '#6e9a32' },
  knotling: { A: '#5e7a2e', B: '#4a3a22', C: '#e0a030', D: '#6e9a32' },
  briarSpitter: { A: '#5e7a2e', B: '#4a3a22', C: '#c8504a', D: '#7aa83a' },
  barkshield: { A: '#5e7a2e', B: '#5a4028', C: '#e0a030', D: '#3e2c1a' },
  barkElder: { A: '#6a7a5a', B: '#5a5448', C: '#e0a030', D: '#3a3630' },
  tuskedBoar: { A: '#3a2c22', B: '#2a1e16', C: '#ffb040', D: '#eee4cc' },
  rootedCultist: { A: '#b89a78', B: '#4a3a22', C: '#b070ff', D: '#6e9a32' },
  mossbackTreant: { A: '#5a4632', B: '#3e2e1e', C: '#ffb040', D: '#6e9a32' },
  thornWarden: { A: '#5e7a2e', B: '#3e2c1a', C: '#f4f0e0', D: '#2a1e12' },
  groveSpeaker: { A: '#c2a882', B: '#3e5a24', C: '#9cff6a', D: '#8a9a78' },
  stoneSinger: { A: '#c2a882', B: '#3e5a24', C: '#9cff6a', D: '#8a9a78' },
  banditArcher: { A: '#c9a07e', B: '#5a3e28', C: '#2a1a14', D: '#3e5a32' },
  banditGuard: { A: '#c9a07e', B: '#5a3e28', C: '#2a1a14', D: '#3e5a32' },
  banditCaptain: { A: '#c9a07e', B: '#1e1a18', C: '#2a1a14', D: '#9a2a22' },
  hornblower: { A: '#c9a07e', B: '#5a3e28', C: '#2a1a14', D: '#c89a3a' },
  hedgeWitch: { A: '#c9a07e', B: '#3e4a2a', C: '#2a1a14', D: '#2e2a22' },
};

/** One head a role (the role's brain is what the player learns to read; the dressing changes the flesh). */
export const PORTRAITS: Record<EnemyRole, readonly string[]> = {
  // A bare skull: the rank and file.
  fodder: [
    '................',
    '.....kkkkkk.....',
    '....kAAAAAAk....',
    '...kAAAAAAAAk...',
    '..kAAAAAAAAAAk..',
    '..kAAAAAAAAAAk..',
    '..kAkkkAAkkkAk..',
    '..kAkCkAAkCkAk..',
    '..kAkkkAAkkkAk..',
    '..kBAAAkkAAABk..',
    '...kBAAAAAABk...',
    '....kBkBkBkk....',
    '....kAkAkAk.....',
    '.....kkkkk......',
    '................',
    '................',
  ],
  // A hood over the face, the bow's string across it.
  archer: [
    '................',
    '.....kkkkkk.....',
    '....kDDDDDDk....',
    '...kDDDDDDDDk...',
    '..kDDkkkkkkDDk..',
    '..kDkAAAAAAkDkn.',
    '..kDkAkkAkkkDkn.',
    '..kDkACAACAkDkn.',
    '..kDkAAkkAAkDkn.',
    '..kDDkBBBBkDDkn.',
    '..kDDDkkkkDDDkn.',
    '.kDDDDDDDDDDDDkn',
    '.kDDDDDDDDDDDDk.',
    '.kkkkkkkkkkkkkk.',
    '................',
    '................',
  ],
  // A broad head and shoulders, a jaw that hangs low.
  heavy: [
    '................',
    '....kkkkkkkk....',
    '...kAAAAAAAAk...',
    '..kAAAAAAAAAAk..',
    '..kAkkkAAkkkAk..',
    '..kAkCkAAkCkAk..',
    '..kAAAAkkAAAAk..',
    '.kkBAAAAAAAABkk.',
    'kAAkBkBkBkBkBkAk',
    'kAAkAkAkAkAkAkAk',
    'kAAAkkkkkkkkkAAk',
    'kAAAAAAAAAAAAAAk',
    'kBAAAAAAAAAAAABk',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
  ],
  // A round shield before the chin, eyes over its rim.
  shield: [
    '................',
    '.....kkkkkk.....',
    '....kAAAAAAk....',
    '...kAAAAAAAAk...',
    '...kAkkAAkkAk...',
    '...kAkCAAkCAk...',
    '..kkkkkkkkkkkk..',
    '.kddsssssssssdk.',
    '.kdsssddddsssdk.',
    '.kdssdggggdssdk.',
    '.kdssdggggdssdk.',
    '.kdsssddddsssdk.',
    '.kddsssssssssdk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  // A hound's long muzzle, ears back.
  charger: [
    '................',
    '..kk.......kk...',
    '..kAk.....kAk...',
    '..kAAkkkkkAAk...',
    '..kAAAAAAAAAk...',
    '..kAkkAAAkkAk...',
    '..kAkCAAAkCAkk..',
    '..kAAAAAAAAAAAk.',
    '...kAAAAAAAAAAAk',
    '...kBAAAAAAkkkAk',
    '....kBkBkBkBkkk.',
    '.....kAkAkAkk...',
    '......kkkkkk....',
    '................',
    '................',
    '................',
  ],
  // A hood that holds only a glow: the casters and wraiths.
  caster: [
    '................',
    '......kkkk......',
    '.....kDDDDk.....',
    '....kDDDDDDk....',
    '...kDDkkkkDDk...',
    '...kDkkkkkkDk...',
    '..kDDkCkkCkDDk..',
    '..kDDkkkkkkDDk..',
    '..kDDkkCCkkDDk..',
    '..kDDDkkkkDDDk..',
    '.kDDDDDDDDDDDDk.',
    '.kDpDDDDDDDDpDk.',
    'kDDpDDDDDDDDpDDk',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
  ],
  // A tall mitre over the skull: the priests and pack leaders who raise and rally.
  leader: [
    '.......kk.......',
    '......kgDk......',
    '.....kDgDDk.....',
    '....kDDgDDDk....',
    '....kggggggk....',
    '....kAAAAAAk....',
    '...kAAAAAAAAk...',
    '...kAkkAAkkAk...',
    '...kAkCAAkCAk...',
    '...kAAAkkAAAk...',
    '...kBAAAAAABk...',
    '....kBkBkBkk....',
    '....kAkAkAk.....',
    '.....kkkkk......',
    '................',
    '................',
  ],
  // A great helm, the slit glowing.
  elite: [
    '.......rr.......',
    '......rrrr......',
    '.....kkrrkk.....',
    '....kssssssk....',
    '...kssssssssk...',
    '...kssssssssk...',
    '...kssssssssk...',
    '...kkkkkkkkkk...',
    '...kCCkkkkCCk...',
    '...kkkkkkkkkk...',
    '...ksdsdsdsdk...',
    '...ksssssssk....',
    '....ksssssk.....',
    '.....kdddk......',
    '......kkk.......',
    '................',
  ],
  // A crowned skull: every boss wears the crown in the list.
  boss: [
    '..k...k..k...k..',
    '..kgk.kgkk.kgk..',
    '..kgggkgggkggk..',
    '..kgrggggggrgk..',
    '..kkkkkkkkkkkk..',
    '..kAAAAAAAAAAk..',
    '..kAkkkAAkkkAk..',
    '..kAkCkAAkCkAk..',
    '..kAkkkAAkkkAk..',
    '..kBAAAkkAAABk..',
    '...kBAAAAAABk...',
    '....kBkBkBkk....',
    '....kAkAkAk.....',
    '.....kkkkk......',
    '................',
    '................',
  ],
};

/** A kind's portrait in a dungeon type's flesh, as an inline SVG drawn with hard edges. */
export function enemyPortrait(kind: EnemyKind, type?: DungeonType): string {
  const flesh = KIND_FLESH[kind] ?? ((type && FLESH[type]) || CRYPT);
  const rows = PORTRAITS[roleOf(kind)];
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const fill = (flesh as unknown as Record<string, string>)[ch] ?? FIXED[ch];
      if (fill) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`;
    }
  });
  return `<svg class="enemy-portrait" data-role="${roleOf(kind)}" viewBox="0 0 16 16" width="48" height="48" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}
