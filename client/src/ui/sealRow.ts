import { SEAL_COLOUR, SEAL_EMBER } from '@hearthgate/shared/game/seals';
import { TOWN_NAMES, TOWNS, type TownId } from '@hearthgate/shared/game/towns';
import type { SealLight } from '@hearthgate/shared/game/worldSave';

/**
 * The Hearthgate's four seals as a row of marks (towns 8: "the road map draws the gate with its seals; each
 * Keeper's portal menu's header shows the four seals"): one disc a town, dark, an ember or lit in the town's
 * colour as the skyline paints them, the town's name under each so nothing hangs on hover. Words only, no
 * buttons: it is read, never pressed.
 */
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const WORD: Record<'dark' | SealLight, string> = { dark: 'dark', ember: 'an ember', full: 'lit' };

export function sealRowHtml(lights: Partial<Record<TownId, SealLight | null>>): string {
  const marks = TOWNS.map((t) => {
    const light = lights[t] ?? null;
    const colour = light === 'full' ? SEAL_COLOUR[t] : light === 'ember' ? SEAL_EMBER : null;
    return `<span class="seal seal-${light ?? 'dark'}"${colour !== null ? ` style="--seal:${hex(colour)}"` : ''}><i></i><small>${TOWN_NAMES[t]}</small></span>`;
  }).join('');
  const said = TOWNS.map((t) => `${TOWN_NAMES[t]} ${WORD[lights[t] ?? 'dark']}`).join(', ');
  return `<div class="seal-row" role="img" aria-label="The Hearthgate's seals: ${said}"><b class="seal-title">The Hearthgate</b>${marks}</div>`;
}
