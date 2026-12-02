/**
 * The app's motion, as values the Web Animations API takes. The same curves, durations and blurs
 * are CSS variables in app/tokens.css; the two must match, and a test reads both to keep them so.
 * A move the owner can grab or interrupt rides a spring instead (`springs`, `springTo` below),
 * which has no CSS twin: it is baked into keyframes as it starts.
 */

/** How long things take, in ms, named by what they do. */
export const durations = {
  /** A glyph or colour flipping, too small to follow. */
  instant: 120,
  /** A hover, a tooltip, a small fade: T3's default. */
  quick: 150,
  /** Words leaving. */
  fast: 160,
  /** Something going away for good. */
  exit: 180,
  /** A dialog, a sheet or a popover arriving or leaving. */
  surface: 200,
  /** Words or a glyph arriving. */
  standard: 240,
  /** Something the eye should notice settle. */
  considered: 480,
  /** A box easing to its new size. */
  resize: 420,
} as const;

/** Curves, named by role. Each one is also `--motion-<name>` in CSS. None overshoots. */
export const easings = {
  /** A small change: a hover, a fade, a tooltip. T3's default. */
  standard: "cubic-bezier(0.4, 0, 0.2, 1)",
  /** Decelerates hard: a surface sliding or popping in. */
  drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
  /** The default for anything the eye tracks: arrives early, eases to rest. */
  settle: "cubic-bezier(0.22, 1, 0.36, 1)",
  /** Settle's longer, softer form, for whole surfaces and new words. */
  drift: "cubic-bezier(0.16, 1, 0.3, 1)",
  /** Speeds up as it goes: for things leaving. */
  exit: "cubic-bezier(0.7, 0, 0.84, 0)",
  /** Even in and out: for things moving from one place to another. */
  glide: "cubic-bezier(0.45, 0, 0.25, 1)",
} as const;

/** How soft things look while they move, in px. */
export const blurs = {
  subtle: 2,
  soft: 4,
} as const;

/** Whether the person asked for less motion. False on the server, where nothing moves. */
export function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Stops an animation where it has got to, so the next one on that element
 * starts from there rather than jumping back to its resting look.
 */
export function hold(animation: Animation | null): void {
  if (animation?.playState !== "running") return;
  try {
    animation.commitStyles();
  } catch {
    // An element that isn't drawn has nowhere to hold; it simply stops.
  }
  animation.cancel();
}

/**
 * The two springs every move the owner can grab rides, in Apple's terms: how long it takes, and
 * how much it bounces. Neither bounces, since nothing in Auni is thrown. `settle` is a surface
 * arriving, leaving, growing or folding: it looks done (90% of the way) in 310ms and is at rest in
 * 734ms (stiffness 157.9, damping 25.13, mass 1). `quick` is a press, a detent or a small move:
 * done to the eye in 186ms, at rest in 440ms (438.6, 41.89).
 */
export const springs = {
  settle: { duration: 500, bounce: 0 },
  quick: { duration: 300, bounce: 0 },
} as const;

/**
 * What a spring moves: only what the compositor draws, so Safari runs it at up to 120Hz with no
 * layout. `x` and `y` in px, `rotate` in degrees, the scales and opacity as factors.
 */
type SpringValues = {
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly rotate?: number;
  readonly opacity?: number;
};

type Channel = keyof SpringValues;

const AT_REST: Required<SpringValues> = {
  x: 0,
  y: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  opacity: 1,
};

/** Where a channel is, against its target, `t` seconds in: how far off, and how fast. */
type Curve = { readonly at: (t: number) => number; readonly speed: (t: number) => number };

/**
 * A damped spring from `offset` away from its target at `velocity` (units a second), as Apple
 * describes one by its duration (s) and bounce (0, none, to just under 1).
 */
function curve(offset: number, velocity: number, duration: number, bounce: number): Curve {
  const w = (2 * Math.PI) / duration;
  const zeta = 1 - Math.min(Math.max(bounce, 0), 0.99);
  if (zeta === 1) {
    // Critically damped: the fastest way to rest. It would still pass rest when it starts out
    // heading there faster than the spring itself goes (a sheet let go while moving home), so
    // that speed is cut to the most that lands without crossing: then it never passes it.
    const v = offset * (velocity + w * offset) < 0 ? -w * offset : velocity;
    const b = v + w * offset;
    return {
      at: (t) => (offset + b * t) * Math.exp(-w * t),
      speed: (t) => (v - w * b * t) * Math.exp(-w * t),
    };
  }
  const decay = zeta * w;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  const b = (velocity + decay * offset) / wd;
  return {
    at: (t) => Math.exp(-decay * t) * (offset * Math.cos(wd * t) + b * Math.sin(wd * t)),
    speed: (t) =>
      Math.exp(-decay * t) *
      (velocity * Math.cos(wd * t) - (decay * b + offset * wd) * Math.sin(wd * t)),
  };
}

/** How many keyframes a spring is baked into, whatever its length. */
const STEPS = 48;
/** A spring is at rest once it's this share of its start (in place, or in speed) from its target. */
const REST = 1e-3;

/** When a curve comes to rest, in seconds, found to the 240th of a second. */
function restsAt(c: Curve, offset: number, velocity: number, duration: number): number {
  const w = (2 * Math.PI) / duration;
  const scale = Math.max(Math.abs(offset), Math.abs(velocity) / w);
  if (scale < 1e-6) return 0;
  let last = 0;
  for (let t = 0; t < duration * 6; t += 1 / 240)
    if (Math.abs(c.at(t)) > scale * REST || Math.abs(c.speed(t)) / w > scale * REST) last = t;
  return last + 1 / 240;
}

/** What springTo knows of an element: where each channel rests, and the move under way. */
type Moving = {
  readonly rest: Partial<Record<Channel, number>>;
  run: {
    readonly animation: Animation;
    readonly curves: Partial<Record<Channel, Curve>>;
    readonly seconds: number;
  } | null;
};

const MOVING = new WeakMap<Element, Moving>();

// The money moment: its press, fill and fold ride these same springs on values springTo
// can't name (a fill's sweep, a sheet's rise), so it bakes its own keyframes from them.
export { curve as springCurve, restsAt as springRestsAt, type Curve as SpringCurve };

/** The transform for these values, every part written, so each keyframe lists the same parts. */
function transform(values: Partial<Record<Channel, number>>): string {
  const v = { ...AT_REST, ...values };
  return `translate(${v.x}px, ${v.y}px) rotate(${v.rotate}deg) scale(${v.scale * v.scaleX}, ${v.scale * v.scaleY})`;
}

/** The style for these values: a transform when a transform channel moves, and an opacity. */
function frame(values: Partial<Record<Channel, number>>, channels: readonly Channel[]): Keyframe {
  const style: Keyframe = {};
  if (channels.some((c) => c !== "opacity")) style.transform = transform(values);
  if (channels.includes("opacity")) style.opacity = values.opacity ?? 1;
  return style;
}

/**
 * Moves `el` to `to` on a spring (`springs.settle` unless told otherwise), baked into Web
 * Animations keyframes on transform and opacity, so the compositor runs it.
 *
 * Interrupt it at any point and it carries on: called while a spring is moving `el`, it starts
 * from where that one has got to and how fast it's going, and `from` is ignored (a channel the
 * new call leaves out carries on to where it was going). Otherwise it starts from `from`, or for a
 * channel `from` leaves out, where the last spring left it (at rest: no offset, scale 1, opacity
 * 1). `velocity` (units a second: a finger's px/s at release) replaces the speed it carries on
 * with. `startTime` counts from an earlier moment on the document's timeline (an input event's
 * `timeStamp`), so the first frame drawn is already that far along. A `duration` of 0 puts it
 * straight there, as a finger dragging it does, and a spring from there carries on smoothly.
 *
 * springTo owns `el`'s inline `transform` and `opacity`: it leaves them at `to` (and no transform
 * at all once that is at rest), so nothing jumps when a move ends. Resolves true once at rest,
 * false when interrupted. Reduced motion is the caller's to honour: move only opacity, or nothing.
 */
export function springTo(
  el: HTMLElement | SVGElement,
  from: SpringValues | null,
  to: SpringValues,
  {
    duration = springs.settle.duration,
    bounce = springs.settle.bounce,
    velocity = {},
    startTime,
  }: {
    readonly duration?: number;
    readonly bounce?: number;
    readonly velocity?: SpringValues;
    readonly startTime?: number;
  } = {},
): Promise<boolean> {
  const moving = MOVING.get(el) ?? { rest: {}, run: null };
  MOVING.set(el, moving);

  // Where each channel is now, and how fast it's going: mid-spring, where that spring has got to.
  const now: Partial<Record<Channel, { readonly at: number; readonly speed: number }>> = {};
  const run = moving.run;
  if (run) {
    const t = Math.max(0, (Number(run.animation.currentTime) || 0) / 1000);
    for (const [channel, c] of Object.entries(run.curves) as [Channel, Curve][])
      now[channel] =
        t >= run.seconds
          ? { at: moving.rest[channel]!, speed: 0 }
          : { at: moving.rest[channel]! + c.at(t), speed: c.speed(t) };
    moving.run = null;
    run.animation.cancel();
  }

  const targets: Partial<Record<Channel, number>> = {};
  for (const channel of Object.keys(now) as Channel[]) targets[channel] = moving.rest[channel];
  Object.assign(targets, to);
  const channels = Object.keys(targets) as Channel[];

  const seconds = duration / 1000;
  const curves: Partial<Record<Channel, Curve>> = {};
  let length = 0;
  for (const channel of channels) {
    const target = targets[channel]!;
    const start = now[channel]?.at ?? from?.[channel] ?? moving.rest[channel] ?? AT_REST[channel];
    const speed = velocity[channel] ?? now[channel]?.speed ?? 0;
    moving.rest[channel] = target;
    // No duration: straight there, as a finger dragging it puts it.
    if (seconds <= 0) continue;
    const c = curve(start - target, speed, seconds, bounce);
    curves[channel] = c;
    length = Math.max(length, restsAt(c, start - target, speed, seconds));
  }

  // The end, written to the element itself, so it holds there once the animation is gone.
  if (channels.some((c) => c !== "opacity")) {
    const end = transform(moving.rest);
    el.style.transform = end === transform(AT_REST) ? "" : end;
  }
  if (channels.includes("opacity")) el.style.opacity = String(moving.rest.opacity ?? 1);
  if (length === 0) return Promise.resolve(true);

  const keyframes = Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = (step / STEPS) * length;
    const values = { ...moving.rest };
    if (step < STEPS)
      for (const channel of channels) values[channel] = targets[channel]! + curves[channel]!.at(t);
    return frame(values, channels);
  });
  const animation = el.animate(keyframes, { duration: length * 1000 });
  if (startTime !== undefined) animation.startTime = startTime;
  const mine = { animation, curves, seconds: length };
  moving.run = mine;
  return animation.finished.then(
    () => {
      if (moving.run === mine) moving.run = null;
      return true;
    },
    () => false,
  );
}
