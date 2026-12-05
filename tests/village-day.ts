// The village's day turns (Michael, 4 Dec, B on "The village's time of day"; `docs/look.md` 1):
// afternoon, dusk in the boards' colours, night, and back, over real time, the same sky for every
// browser on the same clock; the panel can hold it. Run by `npm run check`.
import assert from 'node:assert/strict';
import { tuning } from '@hearthgate/shared/config/tuning';
import { activeLook, dayAt, setLookMood, villageDayTime, villageLight } from '../client/src/render/look';

const v = tuning.villageLook;
const close = (a: number, b: number, msg: string) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

// Through the cycle: afternoon, the turn, dusk, the dark coming on, night, dawn.
close(dayAt(0), 0, 'afternoon at the day\'s start');
close(dayAt(0.2), 0, 'afternoon holds');
close(dayAt(0.35), 0.25, 'half-way to dusk');
close(dayAt(0.5), 0.5, 'dusk holds');
close(dayAt(0.6), 0.75, 'half-way to night');
close(dayAt(0.8), 1, 'night holds');
close(dayAt(0.95), 0.5, 'dawn');
close(dayAt(1), 0, 'round to the afternoon');
console.log('ok    the day runs afternoon, dusk, night and back');

// The three keys: the afternoon is today's look, dusk is the boards', night is darker still.
const noon = villageLight(0);
const dusk = villageLight(0.5);
const night = villageLight(1);
assert.equal(noon.skyTopColor, v.skyTopColor);
assert.equal(noon.fogColor, v.fogColor);
assert.equal(noon.moonIntensity, v.moonIntensity);
assert.equal(dusk.skyTopColor, 0x1e1430);
assert.equal(dusk.skyHorizonColor, 0xe0582a);
assert.equal(dusk.moonColor, v.duskMoonColor);
assert.equal(night.skyTopColor, v.nightSkyTopColor);
assert.equal(night.fogColor, v.nightFogColor);
assert.ok(noon.windowGlow < dusk.windowGlow && dusk.windowGlow < night.windowGlow, 'windows light as it darkens');
assert.ok(night.exposure < noon.exposure && night.moonIntensity < noon.moonIntensity, 'night is darker');
assert.ok(dusk.sunHeightDeg < noon.sunHeightDeg, 'the dusk moon sits low');
// Between keys, colours blend channel by channel and stay colours.
const mid = villageLight(0.25);
for (const k of ['skyTopColor', 'fogColor', 'moonColor'] as const) {
  assert.ok(Number.isInteger(mid[k]) && mid[k] >= 0 && mid[k] <= 0xffffff, `${k} is a colour`);
  for (const s of [16, 8, 0]) {
    const [a, b, m] = [(noon[k] >> s) & 255, (dusk[k] >> s) & 255, (mid[k] >> s) & 255];
    assert.ok(m >= Math.min(a, b) && m <= Math.max(a, b), `${k} between its keys`);
  }
}
console.log('ok    afternoon is today\'s look, dusk the boards\' sky, night darker with the windows brightest');

// The clock: the same instant is the same time of day for everyone; the hold and the switch win.
const day = v.dayMinutes * 60000;
const t0 = 1_800_000_000_000 - (1_800_000_000_000 % day);
close(villageDayTime(t0), 0, 'a day starts in the afternoon');
close(villageDayTime(t0 + day * 0.5), 0.5, 'half a day in is dusk');
close(villageDayTime(t0 + day * 0.75), 1, 'three quarters in is night');
close(villageDayTime(t0 + day * 1.5), 0.5, 'the next day turns the same');
v.dayHold = 1;
close(villageDayTime(t0), 1, 'the panel holds night');
v.dayHold = -1;
v.dayCycle = false;
close(villageDayTime(t0 + day * 0.75), 0, 'switched off, always the afternoon');
v.dayCycle = true;
console.log('ok    the wall clock turns the day; the panel holds it; the switch keeps the afternoon');

// The scene reads it: the village's look at a held dusk is dusk's; the dungeon never is.
v.dayHold = 0.5;
setLookMood('village');
assert.equal(activeLook().fogColor, v.duskFogColor);
assert.equal(activeLook().skyTopColor, v.duskSkyTopColor);
close(activeLook().exposure, v.duskExposure, 'dusk exposure');
setLookMood('arena');
assert.equal(activeLook(), tuning.look);
v.dayHold = -1;
console.log('ok    the village is lit by the time of day, the arena as before');
