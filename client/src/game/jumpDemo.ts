import type { DemoStep } from '@hearthgate/shared/game/jumps';
import { emptyFrame, type ActionFrame } from '../input/actions';

/**
 * A jump's demo (docs/jump-ins.md, the clip): its steps as the frames a player's keys would make,
 * from the first frame of play. Real input takes over the moment it ends, or the moment a key moves.
 */
export class JumpDemo {
  private t = 0;
  private step = -1;
  private done = false;

  constructor(private readonly steps: readonly DemoStep[]) {}

  get running(): boolean {
    return !this.done;
  }

  frame(dt: number, real: ActionFrame): ActionFrame {
    if (this.done) return real;
    // Any real input ends the demo: the person watching has taken over.
    if (real.pressed.size > 0 || real.move.x !== 0 || real.move.y !== 0) {
      this.done = true;
      return real;
    }
    let at = this.t;
    let i = 0;
    for (; i < this.steps.length && at >= this.steps[i].s; i++) at -= this.steps[i].s;
    this.t += dt;
    if (i >= this.steps.length) {
      this.done = true;
      return real;
    }
    const s = this.steps[i];
    const starting = i !== this.step;
    this.step = i;
    const f = emptyFrame();
    if (s.move) f.move = { x: s.move[0], y: s.move[1] };
    if (s.attack) {
      f.held.add('attack');
      // A fresh press each half second keeps a light string going rather than charging a heavy.
      if (starting || Math.floor((at + dt) / 0.5) !== Math.floor(at / 0.5)) f.pressed.add('attack');
    }
    if (s.block) f.held.add('block');
    if (s.dodge && starting) f.pressed.add('dodge');
    return { ...real, move: f.move, held: f.held, pressed: f.pressed };
  }
}
