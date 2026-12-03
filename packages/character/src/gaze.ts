import { clamp, lerp, outQuart, inOutSine, type Easing, type Vec } from "./math.ts";
import { SPRINGS, Spring } from "./spring.ts";

/**
 * Which way Auni looks at a point `dx, dy` CSS px from its centre: a direction scaled by how far
 * off it is, full strength from 240 px out (apps/web/components/brand/gaze.ts), then the vertical
 * eased, as eyes look down less than across.
 */
export function gazeAt(dx: number, dy: number): Vec {
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return [0, 0];
  const strength = Math.min(distance / 240, 1) / distance;
  return [clamp(dx * strength, -1, 1), clamp(dy * strength * 0.8, -0.8, 0.9)];
}

/** How a gaze gets to its target. */
type GazeMove =
  /** A saccade when it's far (0.35 or more), else following. */
  | "auto"
  /** A saccade: quick, no overshoot. */
  | "jump"
  /** A slow, even drift. */
  | "drift"
  /** Following a moving target smoothly. */
  | "follow"
  /** Coming back to it after looking elsewhere: a saccade unless it is already there. */
  | "return";

export interface GazeWant {
  readonly to: Vec;
  readonly how: GazeMove;
  /** For a jump or a drift: how long it takes (ms). */
  readonly ms?: number;
}

/** A saccade's length for a jump of `distance`: the motion bible, section 5. */
const saccadeMs = (distance: number): number => clamp(50 + 60 * distance, 50, 140);

/**
 * The eyes: where they look, and how they get there. Saccades and drifts are curves (an eye never
 * overshoots); following rides the `pursuit` spring.
 */
export class GazeMotor {
  #from: Vec = [0, 0];
  #to: Vec = [0, 0];
  #start = 0;
  #length = 0;
  #easing: Easing = outQuart;
  #following = false;
  readonly #x = new Spring(0, SPRINGS.pursuit);
  readonly #y = new Spring(0, SPRINGS.pursuit);
  /** When the eyes last came to rest on something. */
  restingSince = 0;
  value: Vec = [0, 0];

  get target(): Vec {
    return this.#to;
  }

  /** Whether a saccade or a drift is under way. */
  moving(now: number): boolean {
    return !this.#following && now < this.#start + this.#length;
  }

  jump(now: number, to: Vec, ms?: number): void {
    const distance = Math.hypot(to[0] - this.value[0], to[1] - this.value[1]);
    this.#tween(now, to, ms ?? saccadeMs(distance), outQuart);
  }

  drift(now: number, to: Vec, ms: number): void {
    this.#tween(now, to, ms, inOutSine);
  }

  follow(to: Vec): void {
    if (!this.#following) {
      this.#x.set(this.value[0]);
      this.#y.set(this.value[1]);
      this.#following = true;
    }
    this.#to = to;
    this.#x.target = to[0];
    this.#y.target = to[1];
  }

  /** Snaps to `to` (a size change, or reduced motion). */
  place(to: Vec): void {
    this.#following = false;
    this.#from = to;
    this.#to = to;
    this.#length = 0;
    this.value = to;
  }

  #tween(now: number, to: Vec, ms: number, easing: Easing): void {
    this.#following = false;
    this.#from = this.value;
    this.#to = to;
    this.#start = now;
    this.#length = ms;
    this.#easing = easing;
  }

  step(now: number, dt: number): void {
    if (this.#following) {
      this.#x.step(dt);
      this.#y.step(dt);
      this.value = [this.#x.value, this.#y.value];
      if (Math.hypot(this.#x.velocity, this.#y.velocity) > 0.3) this.restingSince = now;
      return;
    }
    const t = this.#length > 0 ? clamp((now - this.#start) / this.#length) : 1;
    const e = this.#easing(t);
    this.value = [lerp(this.#from[0], this.#to[0], e), lerp(this.#from[1], this.#to[1], e)];
    if (t < 1) this.restingSince = now;
  }
}
