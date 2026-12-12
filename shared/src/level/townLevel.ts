import type { TownId } from '../game/towns';
import type { LevelDef } from './arena';
import { mossford } from './mossford';
import { village } from './village';

/**
 * The square a town's village room plays (towns 5): Hearthwick's `village`, Mossford's own half-ruined
 * one; a town not yet laid out plays Hearthwick's. The room and the page must build the same one, or
 * prediction walks into walls the host does not have.
 */
export function townLevel(town: TownId): LevelDef {
  return town === 'mossford' ? mossford : village;
}
