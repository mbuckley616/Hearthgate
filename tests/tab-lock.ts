// Solo first 5: one tab at a time. A fake Web Locks manager with the two modes the game uses
// (`ifAvailable`, `steal`) stands in for the browser's: the first tab holds the save; a second is told
// at once and its Profile stops writing; Play here reloads with the flag, steals, and the first tab is
// told; a tab with no Web Locks plays as before. Run by `npm run check`; the browser's own locks are
// tests/tab-lock.e2e.ts.
import assert from 'node:assert/strict';
import { holdTheSave, takeOver, SAVE_LOCK, TAKE_OVER_KEY, type TabLocks, type TakeOverFlag } from '../client/src/game/tabLock';
import { Profile } from '../client/src/game/Profile';

const ok = (what: string) => console.log(`ok    ${what}`);
const tick = () => new Promise((r) => setTimeout(r, 0));

/** One origin's locks: a holder per name, whose request rejects when its lock is stolen. */
function fakeLocks(): TabLocks {
  const held = new Map<string, { abort: (e: Error) => void }>();
  return {
    request(name, options, callback) {
      return new Promise((resolve, reject) => {
        queueMicrotask(() => {
          const holder = held.get(name);
          if (holder && options.ifAvailable) {
            callback(null).then(resolve, reject);
            return;
          }
          if (holder && options.steal) holder.abort(Object.assign(new Error('stolen'), { name: 'AbortError' }));
          else if (holder) throw new Error('the game never queues for the lock');
          held.set(name, { abort: reject });
          callback({ name }).then(resolve, reject);
        });
      });
    },
  };
}

function flagStore(): TakeOverFlag & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

async function main(): Promise<void> {
const locks = fakeLocks();
let firstTold = 0;
let secondTold = 0;
holdTheSave(() => firstTold++, locks, flagStore());
await tick();
assert.equal(firstTold, 0, 'the first tab holds the save');
ok('the first tab takes the save and is not told anything');

const secondFlag = flagStore();
const second = new Profile();
holdTheSave(() => {
  secondTold++;
  second.readOnly = true;
}, locks, secondFlag);
await tick();
assert.equal(secondTold, 1, 'a second tab is told another holds it');
second.data.coin = 999;
second.save();
assert.equal(store.size, 0, 'and its profile writes nothing');
ok('a second tab is told at once and its Profile stops saving');

let reloaded = 0;
takeOver(secondFlag, () => reloaded++);
assert.equal(secondFlag.map.get(TAKE_OVER_KEY), '1');
assert.equal(reloaded, 1);
// The reloaded page asks again with the flag set: it steals, and the flag is spent.
let reloadedTold = 0;
holdTheSave(() => reloadedTold++, locks, secondFlag);
await tick();
await tick();
assert.equal(reloadedTold, 0, 'the reloaded tab holds the save');
assert.equal(firstTold, 1, 'the first tab is told it lost it');
assert.equal(secondFlag.map.has(TAKE_OVER_KEY), false, 'the flag is for one load');
ok(`Play here steals ${SAVE_LOCK}; the first tab is told once and the flag is spent`);

const fresh = new Profile();
fresh.data.coin = 5;
fresh.save();
assert.ok(store.size > 0, 'a tab that holds the save writes it');
let noLocksTold = 0;
holdTheSave(() => noLocksTold++, null, flagStore());
await tick();
assert.equal(noLocksTold, 0);
ok('a browser without Web Locks plays and saves as before');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
