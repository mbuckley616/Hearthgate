import { demoClock, demoHomeStick, demoStepAt, type DemoStep, type DemoWait } from '@hearthgate/shared/game/jumps';
import { emptyFrame, type ActionFrame } from '../input/actions';

const TICK = 1 / 60;

/** A camera's heading on the ground: forward and right, as `OrbitCamera.basis` gives them. */
export interface Basis {
  fx: number;
  fz: number;
  rx: number;
  rz: number;
}

/**
 * A jump's demo (docs/jump-ins.md, the clip): its steps as the frames a player's keys would make,
 * from the first frame of play, its looped steps again until the clip's end (`DEMO_SECONDS`). Real
 * input takes over the moment it ends, or the moment a key moves.
 *
 * The demo is clocked by the world's time (`now`, the snapshot's `time`), never the page's frames:
 * a page under 10 fps loses time to the frame clamp, and the host stands a late page's held stick in
 * for the ticks it has not sent, so a frame-clocked 2.5 s walk ran about 5 s on the server and took
 * the knight off the ember lake's causeway (the critic, 20 Dec).
 *
 * Its stick and aim keep the camera's heading at the demo's first frame (`basis`): the real camera
 * turns in a fight, and a stick turned with it walked the knight's strings round into the lava where
 * the headless test's fixed camera held it on the stone.
 */
export class JumpDemo {
  private start: number | null = null;
  private n = -1;
  private lastAt = 0;
  private done = false;
  private heading: Basis | null = null;
  /** Where the hero stood as the demo began: a `home` step walks back to it. */
  private home: { x: number; z: number } | null = null;
  /** What an `untilFight` step has cut or held of the demo's time (`demoClock`). */
  private readonly wait: DemoWait = { held: 0 };

  constructor(private readonly steps: readonly DemoStep[]) {}

  get running(): boolean {
    return !this.done;
  }

  /** The demo's forward on the ground while it runs, for the command's aim; null once real input has it. */
  get aim(): { x: number; z: number } | null {
    return this.done || !this.heading ? null : { x: this.heading.fx, z: this.heading.fz };
  }

  /**
   * `basis` is the camera's now; the stick comes back in it, pointing where the first frame's did.
   * `hero` is where the page draws its own hero (null before it has one); `fightOn`, whether the
   * floor's fight has begun (`demoFightOn` of the snapshot's floor).
   */
  frame(now: number, real: ActionFrame, basis: Basis, hero: { x: number; z: number } | null, fightOn = false): ActionFrame {
    if (this.done) return real;
    // Any real input ends the demo: the person watching has taken over.
    if (real.pressed.size > 0 || real.move.x !== 0 || real.move.y !== 0) {
      this.done = true;
      return real;
    }
    this.start ??= now;
    this.heading ??= { ...basis };
    const waiting = !this.wait.done;
    const step = demoStepAt(this.steps, Math.max(0, demoClock(this.steps, now - this.start, this.wait, fightOn)));
    // Home is where the hero stood as an `untilFight` step ended, inside the room.
    if (waiting && this.wait.done && hero && this.steps.some((d) => d.untilFight)) this.home = { x: hero.x, z: hero.z };
    if (!step) {
      this.done = true;
      return real;
    }
    const { step: s, at } = step;
    const starting = step.n !== this.n;
    const lastAt = starting ? -1 : this.lastAt;
    this.n = step.n;
    this.lastAt = at;
    const f = emptyFrame();
    if (hero) this.home ??= { x: hero.x, z: hero.z };
    if (s.home) {
      if (hero && this.home) {
        const [x, y] = demoHomeStick(hero, this.home, { x: basis.fx, z: basis.fz }, { x: basis.rx, z: basis.rz });
        f.move = { x, y };
      }
    } else if (s.move) {
      const h = this.heading;
      const wx = h.fx * s.move[1] + h.rx * s.move[0];
      const wz = h.fz * s.move[1] + h.rz * s.move[0];
      f.move = { x: wx * basis.rx + wz * basis.rz, y: wx * basis.fx + wz * basis.fz };
    }
    if (s.attack) {
      f.held.add('attack');
      // A fresh press each half second, a tick ahead as `jumpDemos.test.ts` presses it.
      if (starting || Math.floor((at + TICK) / 0.5) !== Math.floor((lastAt + TICK) / 0.5)) f.pressed.add('attack');
    }
    if (s.block) f.held.add('block');
    if (s.dodge && starting) f.pressed.add('dodge');
    return { ...real, move: f.move, held: f.held, pressed: f.pressed };
  }
}
