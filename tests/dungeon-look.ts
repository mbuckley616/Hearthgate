// Each dungeon its own stone, light and fog (Michael, 4 Dec, A on "Dungeons that look different"):
// every story dungeon and every open dungeon type has a look of its own, a random Crypt keeps the
// slice's, and the panel's switch puts every floor back in it. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import { STORY } from '@hearthgate/shared/game/portalChoice';
import { DUNGEON_TYPES, type DungeonType } from '@hearthgate/shared/level/dungeonTypes';
import { activeLook, dungeonLook, dungeonLookKey, dungeonValue, lavaColour, lavaPeakLuminance, outdoors, setLookMood, stoneBases, villageDayTime, villageLight } from '../client/src/render/look';

const keys = new Set<string>();
for (const s of STORY) {
  const key = dungeonLookKey({ story: s.id, type: s.type });
  assert.ok(key && key !== s.type, `${s.name} has a look of its own`);
  keys.add(key);
}
const open = (Object.keys(DUNGEON_TYPES) as DungeonType[]).filter((t) => DUNGEON_TYPES[t].open);
for (const t of open) {
  assert.equal(dungeonLookKey({ type: t }), t);
  keys.add(t);
}
assert.equal(keys.size, STORY.length + open.length);
console.log(`ok    ${STORY.length} story dungeons and ${open.length} open types each have a look`);

// Told apart at a glance: no two share their stone or their fog.
const looks = [...keys].map((k) => dungeonLook(k)!);
for (let i = 0; i < looks.length; i++)
  for (let j = i + 1; j < looks.length; j++) {
    assert.notEqual(looks[i].fogColor, looks[j].fogColor);
    assert.notEqual(looks[i].floorColor === looks[j].floorColor && looks[i].wallColor === looks[j].wallColor, true);
  }
console.log('ok    no two dungeons share their stone or their fog');

// A random Crypt, an unopened type and a floor with no type are the slice's violet dungeon.
const crypt = dungeonLook(dungeonLookKey({}))!;
assert.equal(crypt.fogColor, tuning.look.fogColor);
assert.equal(crypt.torchColor, tuning.look.torchColor);
assert.equal(crypt.floorColor, 0xffffff);
assert.equal(dungeonLookKey({ type: 'frozenBarrows' }), null);
console.log('ok    a random Crypt keeps the slice\'s look');

// The scene's light follows the floor's dungeon, and the arena and the switch keep the slice's.
setLookMood('floor', { seed: 1, floor: 1, floors: 2, pieces: 10, story: 'emberhall', type: 'hauntedCrypt' } as never);
assert.equal(activeLook().fogColor, tuning.dungeonLook.emberhallFogColor);
assert.equal(activeLook().torchColor, tuning.dungeonLook.emberhallTorchColor);
assert.equal(activeLook().exposure, tuning.look.exposure);
tuning.dungeonLook.enabled = false;
assert.equal(activeLook(), tuning.look);
tuning.dungeonLook.enabled = true;
setLookMood('arena');
assert.equal(activeLook(), tuning.look);
console.log('ok    a floor is lit in its dungeon\'s fog and torches; the arena and the switch keep the slice\'s');

// The look note's item 1: lava's brightest vein stays under the bloom's threshold, so it reads orange
// and never blooms white over a telegraph; the stone every dungeon tints is violet-grey.
{
  assert.ok(lavaPeakLuminance() < tuning.look.bloomThreshold, `lava peaks at ${lavaPeakLuminance().toFixed(3)}, under ${tuning.look.bloomThreshold}`);
  const [r, g, b] = lavaColour(0);
  assert.ok(r > g && g > b, 'lava stays orange');
  const keep = { glow: tuning.look.lavaGlow };
  tuning.look.lavaGlow = 1.35;
  assert.ok(lavaPeakLuminance() > tuning.look.bloomThreshold, 'the old glow bloomed');
  tuning.look.lavaGlow = keep.glow;
  for (const [r0, g0, b0] of [stoneBases().floor, stoneBases().wall, stoneBases().pillar]) assert.ok(b0 > r0 && r0 > g0, 'violet-grey: blue over red over green');
  tuning.look.violetStone = false;
  assert.deepEqual(stoneBases().floor, [92, 84, 78]);
  tuning.look.violetStone = true;
  console.log(`ok    lava peaks at luminance ${lavaPeakLuminance().toFixed(2)} under the bloom's ${tuning.look.bloomThreshold}; the stone is violet-grey`);
}

// The road (towns 3): outdoors under the village's sky and sun at the same time of day, on its own
// ground and rock, whatever dungeon type its run carries; a dungeon floor is never outdoors.
{
  const roadSpec = { seed: 1, floor: 1, floors: 2, pieces: 16, road: true, type: 'hauntedCrypt' } as const;
  assert.equal(dungeonLookKey(roadSpec), 'road');
  assert.equal(dungeonLook('road'), null, 'no fog or fill of its own: never a dungeon look');
  setLookMood('floor', roadSpec);
  assert.ok(outdoors());
  const light = villageLight(villageDayTime());
  assert.equal(activeLook().fogColor, light.fogColor);
  assert.equal(activeLook().skyTopColor, light.skyTopColor);
  assert.notEqual(activeLook().fogColor, tuning.dungeonLook.hauntedCryptFogColor);
  assert.equal(dungeonValue('road', 'floorColor', 0), tuning.dungeonLook.roadFloorColor);
  assert.equal(dungeonValue('road', 'leafColor', 0), tuning.dungeonLook.roadLeafColor);
  setLookMood('floor', { seed: 1, floor: 1, floors: 2, pieces: 16, type: 'hauntedCrypt' });
  assert.ok(!outdoors());
  setLookMood('village');
  assert.ok(!outdoors());
  setLookMood('arena');
  console.log("ok    a road is lit by the village's sky at its time of day, on its own ground; a dungeon floor is not outdoors");
}
