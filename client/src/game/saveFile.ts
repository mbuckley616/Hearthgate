/**
 * The save as one file (Solo first 5): with the host in the browser, the browser's storage is the whole game,
 * so a player can take it out as a `.json` (a backup, or another machine) and put one back. The file holds
 * every key this browser keeps under `hearthgate.` (the hero, the champion points, the village and its stash,
 * and whatever later saves add, the world save among them) apart from a jump's throwaway keys, each as the
 * text it was stored as, so nothing here needs to know a save's shape: the Profile reads them back on the
 * next load and checks them as it checks any stored save.
 */

/** The part of `Storage` this needs, so a test can hand it a plain map. */
export interface KeyStore {
  readonly length: number;
  key(i: number): string | null;
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface SaveFile {
  game: 'hearthgate';
  version: 1;
  keys: Record<string, string>;
}

const PREFIX = 'hearthgate.';
/** The hero: a file without it is not a save. */
export const HERO_KEY = 'hearthgate.profile.v2';

/** A key that belongs in the file: the game's own, never a jump's throwaway hero or village. */
export function isSaveKey(k: string): boolean {
  return k.startsWith(PREFIX) && !k.startsWith(`${PREFIX}jump.`);
}

function saveKeys(store: KeyStore): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k !== null && isSaveKey(k)) keys.push(k);
  }
  return keys.sort();
}

/** This browser's save as the file's text. */
export function exportSave(store: KeyStore): string {
  const keys: Record<string, string> = {};
  for (const k of saveKeys(store)) {
    const v = store.getItem(k);
    if (v !== null) keys[k] = v;
  }
  const file: SaveFile = { game: 'hearthgate', version: 1, keys };
  return JSON.stringify(file, null, 1);
}

/** A file's text read back, or why it cannot be: a save must be Hearthgate's, carry a hero, and hold stored JSON. */
export function readSaveFile(text: string): SaveFile | string {
  let f: unknown;
  try {
    f = JSON.parse(text);
  } catch {
    return 'That file is not a Hearthgate save.';
  }
  const o = f as Partial<SaveFile> | null;
  if (!o || typeof o !== 'object' || o.game !== 'hearthgate' || o.version !== 1 || !o.keys || typeof o.keys !== 'object' || Array.isArray(o.keys)) {
    return 'That file is not a Hearthgate save.';
  }
  const keys: Record<string, string> = {};
  for (const [k, v] of Object.entries(o.keys)) {
    if (!isSaveKey(k) || typeof v !== 'string') return 'That save file is damaged.';
    try {
      JSON.parse(v);
    } catch {
      return 'That save file is damaged.';
    }
    keys[k] = v;
  }
  if (!(HERO_KEY in keys)) return 'That save file has no hero in it.';
  return { game: 'hearthgate', version: 1, keys };
}

/**
 * Put a file in place of this browser's save: every save key it does not hold goes (so an import is the
 * file's game, not a mix of two), a jump's keys and anything not Hearthgate's stay. The page reloads after.
 */
export function importSave(store: KeyStore, file: SaveFile): void {
  for (const k of saveKeys(store)) if (!(k in file.keys)) store.removeItem(k);
  for (const [k, v] of Object.entries(file.keys)) store.setItem(k, v);
}

/** A name for the file: the hero's and the day. */
export function saveFileName(heroName: string, day: Date): string {
  const name = heroName.replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'hero';
  return `hearthgate-${name}-${day.toISOString().slice(0, 10)}.json`;
}
