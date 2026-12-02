/**
 * Springs, in the app's terms (apps/web/lib/motion.ts): how long one takes and how much it
 * bounces. `k = (2π / d)²`, `c = 4π (1 − bounce) / d`, mass 1, so the damping ratio is
 * 1 − bounce. The motion bible, section 2.
 */
export interface SpringSpec {
  /** ms */
  readonly duration: number;
  readonly bounce: number;
}

export const SPRINGS = {
  /** Lean and the body's offset. */
  body: { duration: 480, bounce: 0.3 },
  /** The top of the body lagging a lean. */
  bodyTop: { duration: 560, bounce: 0.4 },
  /** The body in sorry and asleep: slow, no bounce to speak of. */
  heavy: { duration: 560, bounce: 0.15 },
  /** Squash: the jelly wobble. */
  squash: { duration: 260, bounce: 0.5 },
  /** Squash in sorry and asleep: a body that gives way, with no jelly in it. */
  sink: { duration: 300, bounce: 0.05 },
  /** Eyes, the face's roll, squint. */
  face: { duration: 300, bounce: 0.15 },
  /** The face sliding on the head after the eyes. */
  gazeHead: { duration: 420, bounce: 0.2 },
  brow: { duration: 360, bounce: 0.25 },
  /** The curl's three segments, root to tip: each looser than the one before. */
  curl1: { duration: 620, bounce: 0.58 },
  curl2: { duration: 690, bounce: 0.64 },
  curl3: { duration: 770, bounce: 0.7 },
  /** Glow and blush. */
  light: { duration: 700, bounce: 0 },
  /** Eyes following a moving target. */
  pursuit: { duration: 300, bounce: 0 },
  /** The hold layer, about 60 ms behind the finger. */
  hold: { duration: 180, bounce: 0.1 },
} as const satisfies Record<string, SpringSpec>;

/** Physics runs at this fixed step (s), whatever the frame rate, so a recording repeats exactly. */
export const STEP = 1 / 240;

/** A value that moves toward its target as a damped spring of unit mass. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  #k = 0;
  #c = 0;

  constructor(value: number, spec: SpringSpec) {
    this.value = value;
    this.target = value;
    this.use(spec);
  }

  /** Rides `spec`, `stiffness` times as stiff (k × m, c × √m: the same damping ratio). */
  use(spec: SpringSpec, stiffness = 1): void {
    const seconds = spec.duration / 1000;
    this.#k = ((2 * Math.PI) / seconds) ** 2 * stiffness;
    this.#c = ((4 * Math.PI * (1 - spec.bounce)) / seconds) * Math.sqrt(stiffness);
  }

  /** The acceleration the spring itself gives now. */
  pull(): number {
    return -this.#k * (this.value - this.target) - this.#c * this.velocity;
  }

  /** One semi-implicit Euler step of `dt` seconds, with `extra` acceleration on top. */
  step(dt: number, extra = 0): void {
    this.velocity += (this.pull() + extra) * dt;
    this.value += this.velocity * dt;
  }

  /**
   * A kick that carries it about `amount` from where it is before the spring brings it back:
   * the speed whose free swing peaks there, for this spring's stiffness and damping.
   */
  kickBy(amount: number): void {
    const omega = Math.sqrt(this.#k);
    const zeta = this.#c / (2 * omega);
    const peak =
      zeta >= 1
        ? Math.exp(-1)
        : Math.exp(
            (-zeta / Math.sqrt(1 - zeta * zeta)) * Math.atan(Math.sqrt(1 - zeta * zeta) / zeta),
          );
    this.velocity += (amount * omega) / peak;
  }

  /** Where it is and how fast, set at once (a drive hands the spring back this way). */
  set(value: number, velocity = 0): void {
    this.value = value;
    this.velocity = velocity;
  }

  at(value: number): void {
    this.set(value);
    this.target = value;
  }
}
