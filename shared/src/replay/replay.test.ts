import { describe, expect, it } from 'vitest';
import { SCENARIOS, playScenario } from './scenario';

// The fight is Hearthgate's own since the slice's parity hashes were retired (Michael, 3 Dec, A), so
// nothing here pins what a fight does: these pin that it does the same thing every time. The server
// and every browser step the same sim from the same inputs, and a browser takes the fight up from a
// snapshot (plain JSON) and replays from there, so a play must repeat to the bit and must not care
// whether its state went through JSON on the way. Anything that breaks one of these has given the
// sim hidden state (a module cache, a wall clock, Math.random) or state that does not survive JSON.
describe('the fight is deterministic', () => {
  for (const sc of SCENARIOS) {
    it(`${sc.name}: the same script twice gives the same states, tick by tick`, () => {
      const a = playScenario(sc);
      const b = playScenario(sc);
      const first = a.checkpoints.findIndex((h, i) => h !== b.checkpoints[i]);
      expect(first, `first different second: ${first}`).toBe(-1);
      expect(b.all).toBe(a.all);
      expect(a.summary).not.toBe('');
    }, 120_000);

    it(`${sc.name}: taken up from a JSON copy halfway, it ends the same`, () => {
      const whole = playScenario(sc);
      const half = Math.floor(sc.ticks / 2);
      const first = playScenario(sc, (t) => t < half - 1);
      const rest = playScenario(sc, undefined, first.resume);
      const tail = whole.checkpoints.slice(whole.checkpoints.length - rest.checkpoints.length);
      expect(rest.checkpoints).toEqual(tail);
    }, 120_000);
  }

  it('the scripts reach what they are there for', () => {
    const [party, warden, floor, last] = SCENARIOS.map((sc) => playScenario(sc).summary);
    expect(party).toMatch(/wave/);
    expect(warden).toMatch(/won|lost/);
    expect(floor).toMatch(/rooms cleared/);
    expect(last).toMatch(/rooms cleared/);
  }, 240_000);
});
