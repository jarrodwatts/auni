/**
 * Auni's own random source: seeded, so the same seed and the same events give the same
 * performance, frame for frame. Nothing in the engine reads Math.random.
 */
export class Random {
  #state: number;

  constructor(seed: number) {
    this.#state = seed >>> 0;
  }

  /** Uniform in [0, 1) (mulberry32). */
  next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;
    let t = this.#state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * A time or an amount in [min, max] that favours the short end, as real timing does: the
   * motion bible's `min + (max - min) * u^1.5`.
   */
  range(min: number, max: number): number {
    return min + (max - min) * this.next() ** 1.5;
  }

  /** Evenly in [min, max]. */
  uniform(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /** -1 or 1. */
  sign(): number {
    return this.next() < 0.5 ? -1 : 1;
  }

  /** One of `choices`, each as likely as its weight. */
  pick<T>(choices: readonly (readonly [T, number])[]): T {
    const total = choices.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = this.next() * total;
    for (const [choice, weight] of choices) {
      roll -= weight;
      if (roll < 0) return choice;
    }
    return choices[choices.length - 1]![0];
  }

  /** A seed for a source of its own, drawn from this one. */
  seed(): number {
    return Math.floor(this.next() * 4294967296);
  }
}

/** A knot's value for `seed` and `index`, in -1..1, the same however the knots are visited. */
function knot(seed: number, index: number): number {
  let h = Math.imul(seed ^ Math.imul(index, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

/**
 * Smooth 1-D value noise in -1..1: random knots one unit apart, joined by cubic (Catmull-Rom)
 * curves. Never a sine, so a sway never repeats.
 */
export class Noise {
  readonly #seed: number;

  constructor(seed: number) {
    this.#seed = seed >>> 0;
  }

  at(x: number): number {
    const i = Math.floor(x);
    const t = x - i;
    const p0 = knot(this.#seed, i - 1);
    const p1 = knot(this.#seed, i);
    const p2 = knot(this.#seed, i + 1);
    const p3 = knot(this.#seed, i + 2);
    const value =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    return Math.max(-1, Math.min(1, value));
  }
}
