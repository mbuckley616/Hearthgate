// Key enemies as portraits (menus 6): a 16x16 head a role, in the dungeon type's flesh. Run by `npm run check`.
import assert from 'node:assert/strict';
import { STORY } from '../shared/src/game/portalChoice';
import { enemyPortrait, PORTRAITS } from '../client/src/ui/enemyPortraits';

for (const [role, rows] of Object.entries(PORTRAITS)) {
  assert.equal(rows.length, 16, `${role}: 16 rows`);
  for (const [y, row] of rows.entries()) assert.equal(row.length, 16, `${role} row ${y}: 16 columns`);
  assert.ok(new Set(rows).size > 4, `${role}: a picture, not a block`);
}
assert.equal(new Set(Object.values(PORTRAITS).map((r) => r.join(''))).size, Object.keys(PORTRAITS).length, 'each role its own head');
for (const s of STORY) {
  for (const k of s.enemies) assert.match(enemyPortrait(k, s.type), /^<svg class="enemy-portrait"[^>]*>(<rect [^>]+\/>)+<\/svg>$/, `${s.name}: ${k} has a portrait`);
}
assert.notEqual(enemyPortrait('cutter', 'goblinWarrens'), enemyPortrait('grunt', 'hauntedCrypt'), 'a goblin is not bone');
assert.notEqual(enemyPortrait('ghoul', 'hauntedCrypt'), enemyPortrait('grunt', 'hauntedCrypt'), 'a ghoul is not bone');
assert.notEqual(enemyPortrait('cultist', 'hauntedCrypt'), enemyPortrait('archer', 'hauntedCrypt'), 'a cultist is not bone');
assert.notEqual(enemyPortrait('rats', 'hauntedCrypt'), enemyPortrait('hound', 'hauntedCrypt'), 'a rat is not bone');
assert.notEqual(enemyPortrait('wolf'), enemyPortrait('hound'), 'a wolf is not bone');
assert.notEqual(enemyPortrait('bandit'), enemyPortrait('grunt'), 'a bandit is not bone');
assert.notEqual(enemyPortrait('thornling', 'druidRuins'), enemyPortrait('grunt', 'hauntedCrypt'), 'a thornling is not bone');
assert.notEqual(enemyPortrait('briarSpitter', 'druidRuins'), enemyPortrait('archer', 'hauntedCrypt'), 'a briar spitter is not bone');
assert.notEqual(enemyPortrait('barkshield', 'druidRuins'), enemyPortrait('shieldbearer', 'hauntedCrypt'), 'a barkshield is not bone');
assert.notEqual(enemyPortrait('tuskedBoar', 'druidRuins'), enemyPortrait('hound', 'hauntedCrypt'), 'a tusked boar is not bone');
assert.notEqual(enemyPortrait('rootedCultist', 'druidRuins'), enemyPortrait('wraith', 'hauntedCrypt'), 'a rooted cultist is not bone');
assert.notEqual(enemyPortrait('mossbackTreant', 'druidRuins'), enemyPortrait('brute', 'hauntedCrypt'), 'a mossback treant is not bone');
assert.notEqual(enemyPortrait('thornWarden', 'druidRuins'), enemyPortrait('knight', 'hauntedCrypt'), 'a thorn warden is not bone');
assert.notEqual(enemyPortrait('groveSpeaker', 'druidRuins'), enemyPortrait('priest', 'hauntedCrypt'), 'a grove speaker is not bone');
assert.notEqual(enemyPortrait('banditArcher'), enemyPortrait('archer'), 'a bandit archer is not bone');
assert.notEqual(enemyPortrait('banditGuard'), enemyPortrait('shieldbearer'), 'a bandit shieldman is not bone');
assert.notEqual(enemyPortrait('banditCaptain'), enemyPortrait('knight'), 'a bandit captain is not bone');
assert.notEqual(enemyPortrait('hedgeWitch'), enemyPortrait('wraith'), 'a hedge witch is not a wraith');
assert.notEqual(enemyPortrait('hornblower'), enemyPortrait('priest'), 'a hornblower is not a priest');
assert.equal(enemyPortrait('grunt'), enemyPortrait('grunt', 'hauntedCrypt'), 'no type is the Crypt');
console.log('ok    key enemies as portraits: a head a role, in its dungeon type\'s flesh');
