import { curve, lerp, linear, type Easing, type Key } from "./math.ts";
import type { Spring } from "./spring.ts";

interface Segment {
  readonly start: number;
  readonly target: number;
  readonly length: number;
  readonly easing: Easing;
  from?: number;
}

/**
 * A value that eases to a new value over a time, from wherever it is when that segment starts.
 * Segments are scheduled at absolute times; scheduling one drops any that would start after it.
 * For what must never overshoot or wobble (lids, a brow drawing on, marks), not springs.
 */
export class Tween {
  #value: number;
  #segments: Segment[] = [];

  constructor(value: number) {
    this.#value = value;
  }

  /** From `start` (ms), ease to `target` over `length` ms. */
  schedule(start: number, target: number, length: number, easing: Easing = linear): this {
    this.#segments = this.#segments.filter((segment) => segment.start < start);
    this.#segments.push({ start, target, length, easing });
    return this;
  }

  /** Where the last scheduled segment ends up. */
  get goal(): number {
    return this.#segments.at(-1)?.target ?? this.#value;
  }

  /** The value at `now`, which only moves forward. */
  at(now: number): number {
    while (this.#segments.length > 0) {
      const segment = this.#segments[0]!;
      if (now < segment.start) break;
      segment.from ??= this.#value;
      const t = segment.length > 0 ? (now - segment.start) / segment.length : 1;
      if (t >= 1) {
        this.#value = segment.target;
        this.#segments.shift();
        continue;
      }
      this.#value = lerp(segment.from, segment.target, segment.easing(t));
      break;
    }
    return this.#value;
  }

  get value(): number {
    return this.#value;
  }

  /** Set at once, dropping anything scheduled. */
  snap(value: number): void {
    this.#value = value;
    this.#segments = [];
  }
}

/**
 * A spring driven along a curve for a while (a lid lowering, a body sinking): its value and
 * speed follow the curve, and when the curve ends the spring carries on from there.
 */
export class Drive {
  readonly spring: Spring;
  readonly #keys: Key[];
  readonly #start: number;
  #fromCurrent: boolean;
  #last: number | null = null;

  /** `keys` are ms from `start`; a first key of NaN starts from wherever the spring is. */
  constructor(spring: Spring, start: number, keys: readonly Key[]) {
    this.spring = spring;
    this.#start = start;
    this.#keys = [...keys];
    this.#fromCurrent = Number.isNaN(keys[0]![1]);
  }

  get end(): number {
    return this.#start + this.#keys.at(-1)![0];
  }

  /** Moves the spring to the curve at `now`; false once the curve is done. */
  step(now: number, dt: number): boolean {
    if (now < this.#start) return true;
    if (this.#fromCurrent) {
      const first = this.#keys[0]!;
      this.#keys[0] = [first[0], this.spring.value, first[2]];
      this.#fromCurrent = false;
    }
    const value = curve(this.#keys, now - this.#start);
    const velocity = this.#last === null ? 0 : (value - this.#last) / dt;
    this.#last = value;
    this.spring.set(value, velocity);
    return now < this.end;
  }
}
