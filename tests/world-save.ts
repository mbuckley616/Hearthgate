// Towns 1, the world save (docs/towns.md, the build cut 1): a browser holding only the old village
// save (`hearthgate.village.v1`) opens it as Hearthwick with its tiers, purse, hires, henchmen's XP and
// gear and Marta's stash unchanged; the next save writes the world under its own key and leaves the old
// one as it was; a reload reads the world. Run by `npm run check`.
import assert from 'node:assert/strict';
import { Profile } from '../client/src/game/Profile';

// Profile reads the save only when made, so the stub is in place in time.
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const ok = (what: string) => console.log(`ok    ${what}`);

const item = (id: string, uid: string) => ({ uid, id, rarity: 'common' as const, perk: null, bonus: null });
const old = {
  id: 'oldvillage42',
  lumber: 210,
  stone: 75,
  tiers: { shrine: 3, store: 2, storehouse: 3, tavern: 4 },
  hench: { sword: 5100, staff: 800 },
  hired: ['sword', 'staff'],
  gear: { sword: { weapon: item('steel-sword', 'g1'), body: item('iron-platebody', 'g2') } },
  stash: [item('elm-shortbow', 's1'), null, null, item('steel-sword', 's2')],
};
const oldRaw = JSON.stringify(old);
store.set('hearthgate.village.v1', oldRaw);

const p = new Profile();
assert.equal(p.village.id, old.id);
assert.deepEqual(p.village.tiers, old.tiers);
assert.equal(p.village.lumber, old.lumber);
assert.equal(p.village.stone, old.stone);
assert.deepEqual(p.village.hench, old.hench);
assert.deepEqual(p.village.hired, old.hired);
assert.deepEqual(p.village.gear, old.gear);
assert.deepEqual(p.stash().slice(0, 4), old.stash);
ok('an old village save opens as Hearthwick: tiers, lumber and stone, hires, their XP and gear, the stash');

p.save();
const world = JSON.parse(store.get('hearthgate.world.v1')!);
assert.equal(world.version, 1);
assert.deepEqual(world.towns, { hearthwick: { tiers: old.tiers } });
assert.equal(world.purse.lumber, 210);
assert.equal(world.purse.graveSilver, 0);
assert.equal(store.get('hearthgate.village.v1'), oldRaw);
ok('saving writes the world under its own key and leaves the old save as it was');

p.village.lumber -= 10;
p.village.tiers.store = 3;
p.save();
store.set('hearthgate.village.v1', JSON.stringify({ ...old, lumber: 0 }));
const q = new Profile();
assert.equal(q.village.lumber, 200);
assert.equal(q.village.tiers.store, 3);
assert.deepEqual(q.village.gear, old.gear);
assert.deepEqual(q.stash().slice(0, 4), old.stash);
ok('a reload reads the world, never the old key again');

store.clear();
const n = new Profile();
assert.deepEqual(n.village.tiers, { shrine: 1, store: 0, storehouse: 0, tavern: 0 });
assert.equal(n.village.lumber, 0);
ok('a browser with no save starts a new world: Wren\'s portal and empty plots');
