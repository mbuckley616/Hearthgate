/**
 * One tab at a time (Solo first 5). With the host in the browser the save is the whole game, and two
 * tabs each writing their own copy of the hero would leave whichever saved last. The tab that holds
 * the Web Lock `hearthgate.save` is the one that saves; another tab opened beside it stops writing,
 * pauses, and offers Play here, which reloads and takes the lock with `steal` (so it reads the save
 * fresh), leaving the first tab stopped in turn.
 *
 * The game never waits on the lock: a lock's answer always comes on a later turn, and the game must
 * start at once (pages and the lag lab read `window.game` straight after loading). So the tab plays
 * from the first frame and only stops if the answer says another tab has it. A jump never asks: its
 * save is a throwaway (docs/jump-ins.md rule 2).
 */

/** The lock's name, shared by every tab of the game on one origin. */
export const SAVE_LOCK = 'hearthgate.save';
/** Set for one load by Play here, so the reloaded page takes the lock from the tab holding it. */
export const TAKE_OVER_KEY = 'hearthgate.takeOver';

/** The part of `navigator.locks` used here, so a test can stand in for it. */
export interface TabLocks {
  request(name: string, options: { ifAvailable?: boolean; steal?: boolean }, callback: (lock: unknown) => Promise<unknown>): Promise<unknown>;
}

/** The part of `sessionStorage` used here. */
export interface TakeOverFlag {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Ask for the save's lock and hold it for the life of the page. `elsewhere` is called once, when the
 * lock is held by another tab or later taken from this one. A browser with no Web Locks plays as
 * before, every tab saving.
 */
export function holdTheSave(elsewhere: () => void, locks: TabLocks | null = browserLocks(), flag: TakeOverFlag | undefined = safeSession()): void {
  if (!locks) return;
  let told = false;
  const tell = () => {
    if (told) return;
    told = true;
    elsewhere();
  };
  let steal = false;
  try {
    steal = flag?.getItem(TAKE_OVER_KEY) === '1';
    flag?.removeItem(TAKE_OVER_KEY);
  } catch {
    // No session storage: ask as a new tab.
  }
  const options = steal ? { steal: true } : { ifAvailable: true };
  // The callback's promise never settles, so the lock is held until the page goes. A steal from
  // another tab rejects the request's promise (AbortError): that is this tab losing the save.
  locks
    .request(SAVE_LOCK, options, (lock) => {
      if (!lock) {
        tell();
        return Promise.resolve();
      }
      return new Promise<never>(() => {});
    })
    .catch(tell);
}

/** Play here: mark this tab to steal the lock and load again, so the save is read fresh. */
export function takeOver(flag: TakeOverFlag | undefined = safeSession(), reload: () => void = () => location.reload()): void {
  try {
    flag?.setItem(TAKE_OVER_KEY, '1');
  } catch {
    // Without the flag the reload asks as a new tab and shows the card again; nothing is lost.
  }
  reload();
}

function browserLocks(): TabLocks | null {
  return typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks as TabLocks) : null;
}

function safeSession(): TakeOverFlag | undefined {
  try {
    return sessionStorage;
  } catch {
    return undefined;
  }
}
