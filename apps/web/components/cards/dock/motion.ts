import { springCurve, springRestsAt, springs, type SpringCurve } from "@/lib/motion";

/**
 * The money moment's motion: one number driving the transforms and opacity of one or more
 * elements, moved by the app's two springs (`settle`, `quick`), by a timed cubic-bezier (the
 * hold's fill), or along any path known ahead of time (the press and its detent as one move).
 * Every move is baked into Web Animations keyframes on transform and opacity, so the compositor
 * runs it, and can be caught mid-way: a new move starts from where the last one got to, and how
 * fast it was going. Ported from the prototype the owner approved (direction.md 2).
 */

/** A spring by its name in direction.md: `settle` for surfaces, `quick` for presses. */
export type SpringName = keyof typeof springs;

/** What one element wears for a value of the channel. */
export interface Target {
  readonly el: HTMLElement | SVGElement;
  readonly style: (value: number) => {
    readonly transform?: string;
    readonly opacity?: string;
  };
}

/** A cubic-bezier as a function of progress, with its inverse and its CSS form. */
export interface Bezier {
  (x: number): number;
  /** The progress at which the curve reaches `y`. */
  readonly inv: (y: number) => number;
  readonly css: string;
}

function bezier(x1: number, y1: number, x2: number, y2: number): Bezier {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const solve = (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (sx(mid) < x) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const f = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : sy(solve(x)));
  const inv = (y: number) => {
    if (y <= 0) return 0;
    if (y >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (f(mid) < y) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  return Object.assign(f, { inv, css: `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})` });
}

/**
 * The hold's fill: straight with time, so half the hold is half the pill, and it is still moving
 * as it fills (a tenth left at 450ms), so "full" can't be mistaken for "armed" early.
 */
export const FILL = bezier(0.25, 0.25, 0.75, 0.75);
/** The done mark: the spinner's arc runs on round at about its own speed until the ring closes. */
export const CLOSE = bezier(0.4, 0.1, 0.9, 0.85);
/** Then the tick: its short leg by 50ms, its long leg by 113ms, and a soft stop. */
export const TICK = bezier(0.4, 0.2, 0.35, 1);
/** A fade's curve. */
const FADE = bezier(0.23, 1, 0.32, 1);

const seconds = (name: SpringName) => springs[name].duration / 1000;

/** How long a spring from rest takes to cover `share` of its way, in ms (direction.md 2). */
export function timeTo(name: SpringName, share: number): number {
  const w = (2 * Math.PI) / seconds(name);
  let t = 0;
  while ((1 + w * t) * Math.exp(-w * t) > 1 - share) t += 1 / 1000;
  return t * 1000;
}

/** When each spring looks done (90% of the way): 310ms and 186ms. */
export const LOOKS_DONE = { settle: timeTo("settle", 0.9), quick: timeTo("quick", 0.9) } as const;

type Run =
  | {
      readonly kind: "spring";
      readonly to: number;
      readonly curve: SpringCurve;
      readonly length: number;
    }
  | {
      readonly kind: "path";
      readonly x: (t: number) => number;
      readonly v: (t: number) => number;
      readonly length: number;
      readonly to: number;
    };

/** Whether this element can run Web Animations (a test's DOM may not). */
const animates = (el: Element) => typeof (el as HTMLElement).animate === "function";

function paintOn(target: Target, value: number): void {
  const style = target.style(value);
  if (style.transform !== undefined) target.el.style.transform = style.transform;
  if (style.opacity !== undefined) target.el.style.opacity = style.opacity;
}

export class Channel {
  value: number;
  private anims: Animation[] = [];
  private run: Run | null = null;

  constructor(
    value: number,
    private readonly targets: readonly Target[],
  ) {
    this.value = value;
    this.paint(value);
  }

  private paint(value: number): void {
    for (const target of this.targets) paintOn(target, value);
  }

  /** Seconds into the move under way. */
  private elapsed(): number {
    const time = this.anims[0]?.currentTime;
    return typeof time === "number" ? time / 1000 : 0;
  }

  /** Where it is now, and how fast it's going (units a second). */
  state(): { readonly value: number; readonly velocity: number } {
    const run = this.run;
    if (!run) return { value: this.value, velocity: 0 };
    const t = this.elapsed();
    if (run.kind === "spring")
      return t >= run.length
        ? { value: run.to, velocity: 0 }
        : { value: run.to + run.curve.at(t), velocity: run.curve.speed(t) };
    return t >= run.length
      ? { value: run.to, velocity: 0 }
      : { value: run.x(t), velocity: run.v(t) };
  }

  /** Stops where it is, and says where that is. */
  halt(): { readonly value: number; readonly velocity: number } {
    const now = this.state();
    for (const anim of this.anims) anim.cancel();
    this.anims = [];
    this.run = null;
    this.value = now.value;
    this.paint(now.value);
    return now;
  }

  /** Straight there. */
  set(value: number): void {
    this.halt();
    this.value = value;
    this.paint(value);
  }

  /**
   * To `to` on a spring, from where it is and how fast it's going (or `velocity`). `startTime`
   * counts from an earlier moment on the document's timeline (an input event's), so the first
   * frame drawn is already that far along.
   */
  spring(
    to: number,
    name: SpringName = "settle",
    { velocity, startTime }: { readonly velocity?: number; readonly startTime?: number } = {},
  ): Promise<boolean> {
    const now = this.halt();
    const offset = now.value - to;
    const speed = velocity ?? now.velocity;
    const curve = springCurve(offset, speed, seconds(name), 0);
    const length = springRestsAt(curve, offset, speed, seconds(name));
    this.value = to;
    if (length === 0) {
      this.paint(to);
      return Promise.resolve(true);
    }
    this.run = { kind: "spring", to, curve, length };
    const steps = 48;
    const values = Array.from({ length: steps + 1 }, (_, i) =>
      i === steps ? to : to + curve.at((i / steps) * length),
    );
    return this.play(
      (target) => values.map((v) => target.style(v)),
      { duration: length * 1000 },
      to,
      startTime,
    );
  }

  /**
   * A timed run along `ease` from `from` to `to`, entered where the curve already equals the
   * value it is at (so a second press catches the fill where it is). `minLeftMs` stretches what
   * is left so it never ends sooner than that.
   */
  tween(
    from: number,
    to: number,
    ms: number,
    ease: Bezier,
    { startTime, minLeftMs = 0 }: { readonly startTime?: number; readonly minLeftMs?: number } = {},
  ): Promise<boolean> {
    const now = this.halt();
    const share = Math.max(0, Math.min(1, (now.value - from) / (to - from || 1)));
    const entered = ease.inv(share);
    const left = (1 - entered) * ms;
    const rate = minLeftMs && left < minLeftMs ? Math.max(left, 1e-3) / minLeftMs : 1;
    this.value = to;
    // What's left plays at its own pace, read along the curve from where it was entered, so the
    // run's state and its keyframes agree exactly.
    const progress = (t: number) => Math.min(1, entered + (t * 1000 * rate) / ms);
    const x = (t: number) => from + (to - from) * ease(progress(t));
    const v = (t: number) => {
      const u = progress(t);
      return u >= 1
        ? 0
        : ((to - from) * (ease(Math.min(1, u + 1e-3)) - ease(u)) * rate) / 1e-3 / (ms / 1000);
    };
    const length = Math.max(1e-3, left / rate / 1000);
    this.run = { kind: "path", x, v, length, to };
    const steps = 32;
    return this.play(
      (target) =>
        Array.from({ length: steps + 1 }, (_, i) => ({ ...target.style(x((i / steps) * length)) })),
      { duration: length * 1000 },
      to,
      startTime,
    );
  }

  /**
   * Any move known ahead as a function of time (`x`, its speed `v`), baked at 120 samples a
   * second with a keyframe exactly on each of `marks`, so a joint lands on its own frame.
   */
  path(
    x: (t: number) => number,
    v: (t: number) => number,
    length: number,
    to: number,
    {
      startTime,
      marks = [],
    }: { readonly startTime?: number; readonly marks?: readonly number[] } = {},
  ): Promise<boolean> {
    this.halt();
    this.value = to;
    if (length <= 0) {
      this.paint(to);
      return Promise.resolve(true);
    }
    const times = new Set([length]);
    for (let t = 0; t < length; t += 1 / 120) times.add(Number(t.toFixed(5)));
    for (const mark of marks) if (mark > 0 && mark < length) times.add(mark);
    const sorted = [...times]
      .filter((t) => t <= length && (t === length || length - t > 1e-4))
      .sort((a, b) => a - b);
    this.run = { kind: "path", x, v, length, to };
    return this.play(
      (target) =>
        sorted.map((t) => ({
          ...target.style(t >= length ? to : x(t)),
          offset: Math.min(1, t / length),
        })),
      { duration: length * 1000 },
      to,
      startTime,
    );
  }

  private play(
    frames: (target: Target) => Keyframe[],
    timing: { readonly duration: number },
    to: number,
    startTime: number | undefined,
  ): Promise<boolean> {
    this.paint(to);
    const runnable = this.targets.filter((target) => animates(target.el));
    if (runnable.length === 0) {
      this.run = null;
      return Promise.resolve(true);
    }
    const mine = runnable.map((target) =>
      animate(target.el, frames(target), { ...timing, fill: "backwards" }),
    );
    if (startTime !== undefined) for (const anim of mine) anim.startTime = startTime;
    this.anims = mine;
    return mine[0]!.finished.then(
      () => {
        if (this.anims === mine) {
          this.anims = [];
          this.run = null;
        }
        return true;
      },
      () => false,
    );
  }
}

/**
 * `el.animate`, whose `finished` is caught: a move caught mid-way is cancelled, which rejects it,
 * and that is the motion working, not an error.
 */
export function animate(
  el: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation {
  const animation = el.animate(frames, options);
  animation.finished.catch(() => undefined);
  return animation;
}

const FADES = new WeakMap<Element, Animation>();

/** Fades `el` to `to` from where it is, cancelling any fade under way; resolves true once there. */
export function fade(
  el: HTMLElement | SVGElement | null | undefined,
  to: number,
  ms = 150,
  delay = 0,
): Promise<boolean> {
  if (!el) return Promise.resolve(true);
  const from = Number.parseFloat(getComputedStyle(el).opacity || "1");
  FADES.get(el)?.cancel();
  el.style.opacity = String(to);
  if (Math.abs(from - to) < 0.01 || ms === 0 || !animates(el)) return Promise.resolve(true);
  const anim = animate(el, [{ opacity: from }, { opacity: to }], {
    duration: ms,
    delay,
    easing: FADE.css,
    fill: "backwards",
  });
  FADES.set(el, anim);
  return anim.finished.then(
    () => true,
    () => false,
  );
}

/** Puts `el` straight at `to`, stopping any fade under way. */
export function opaque(el: HTMLElement | SVGElement | null | undefined, to: number): void {
  if (!el) return;
  FADES.get(el)?.cancel();
  el.style.opacity = String(to);
}
