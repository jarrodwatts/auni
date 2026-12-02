import { clamp, lerp, mixVec, smoothstep, type Vec } from "./math.ts";
import { BROWS, browMoved, CURL_SHARE, type Brow, type MarkSet } from "./rig.ts";

/**
 * Auni's moods: each says what the agent is really doing. There is no mood for a gain or a
 * loss, and nothing reacts to one. The motion bible, section 3.
 */
export const MOODS = [
  "idle",
  "listening",
  "thinking",
  "working",
  "waiting",
  "glad",
  "sorry",
  "asleep",
  "content",
  "away",
] as const;

export type Mood = (typeof MOODS)[number];

/** Today's `<Auni state>` names, and the mood each now is. */
export const STATE_MOODS = {
  idle: "idle",
  thinking: "thinking",
  working: "working",
  "needs-you": "waiting",
  done: "glad",
  oops: "sorry",
  asleep: "asleep",
} as const satisfies Record<string, Mood>;

export type LegacyState = keyof typeof STATE_MOODS;

/** How a mood reads in words: "Auni is waiting on you". */
export const MOOD_WORDS: Record<Mood, string> = {
  idle: "here",
  listening: "listening",
  thinking: "thinking",
  working: "working",
  waiting: "waiting on you",
  glad: "glad",
  sorry: "sorry",
  asleep: "asleep",
  content: "all caught up",
  away: "looking away",
};

/** Every number of a mood's pose, as offsets from neutral (the art). */
export interface MoodPose {
  readonly squash: number;
  /** Degrees, plus `leanGaze` × the gaze's x. */
  readonly lean: number;
  readonly leanGaze: number;
  /** Degrees the top leans past the base: a shoulder turned with the face. */
  readonly twist: number;
  readonly bodyY: number;
  /** The face's slide on the head (x, y) and its roll (degrees). */
  readonly face: readonly [x: number, y: number, roll: number];
  readonly eyeL: Vec;
  readonly eyeR: Vec;
  readonly size: Vec;
  /** Each eye × its width only: foreshortened, as on a turned head. */
  readonly width: Vec;
  readonly open: number;
  readonly squint: number;
  readonly smile: number;
  readonly sag: number;
  /** Where the eyes rest when nothing else asks them to look. */
  readonly gaze: Vec;
  readonly browL: Brow;
  readonly browLDraw: number;
  readonly browRDraw: number;
  /**
   * The curl's three joints, root to tip, in degrees (+ droops). A lift is shared over the
   * chain (CURL_SHARE); a droop lives mostly in the tip, so the curl hooks and the overhang and
   * the notch under it stay, as the sad art's do.
   */
  readonly curl: Curl;
  readonly curlStiff: number;
  readonly blush: number;
  readonly glow: number;
  readonly marks: MarkSet | null;
  /** Its body rides the `heavy` spring (sorry, asleep). */
  readonly heavy: boolean;
}

/** The curl's joints, root to tip. */
type Curl = readonly [root: number, middle: number, tip: number];

/** A lift of the whole curl (− raises its tip), shared over the chain as a swing is. */
const lift = (degrees: number): Curl => [
  CURL_SHARE[0] * degrees,
  CURL_SHARE[1] * degrees,
  CURL_SHARE[2] * degrees,
];

const IDLE: MoodPose = {
  squash: 0,
  lean: 0,
  leanGaze: 0,
  twist: 0,
  bodyY: 0,
  face: [0, 0, 0],
  eyeL: [0, 0],
  eyeR: [0, 0],
  size: [1, 1],
  width: [1, 1],
  open: 1,
  squint: 0,
  smile: 0,
  sag: 4,
  gaze: [0, 0],
  browL: BROWS.idle,
  browLDraw: 1,
  browRDraw: 0,
  curl: [0, 0, 0],
  curlStiff: 1,
  blush: 1,
  glow: 0,
  marks: null,
  heavy: false,
};

/** The pose table, section 3.1. */
export const POSES: Record<Mood, MoodPose> = {
  idle: IDLE,
  listening: {
    ...IDLE,
    squash: -0.015,
    leanGaze: 2.5,
    bodyY: -3,
    size: [1.05, 1.05],
    // Without a caret to watch, it looks down at the box it sits over: far enough that its eyes
    // sit a pixel lower than idle's at 24 px.
    gaze: [-0.15, 0.8],
    browL: browMoved(BROWS.idle, 0, -5, -3),
    curl: lift(-3),
    curlStiff: 1.15,
    glow: 0.32,
  },
  thinking: {
    ...IDLE,
    squash: -0.008,
    // The art's tilt, a little less, so it doesn't carry the eyes back from where they look.
    lean: 2,
    bodyY: -3,
    // Drifted up in the face, under the knit brow: a held look up reads as mulling, while eyes
    // level under that brow read as a frown.
    eyeL: [3, -8],
    eyeR: [-2, -10],
    size: [1, 0.95],
    open: 0.94,
    gaze: [-0.5, -0.58],
    browL: BROWS.thinking,
    curl: [0, 0.5, 4],
    curlStiff: 0.9,
    blush: 0.85,
    glow: 0.12,
  },
  working: {
    ...IDLE,
    squash: -0.01,
    lean: 2,
    face: [6, 8, 0],
    eyeL: [-2, -1],
    eyeR: [2, 1],
    size: [1.05, 1.05],
    open: 0.94,
    squint: 0.2,
    // On the work, below and to the right (reading runs its own lines: behaviours.ts).
    gaze: [0.2, 0.3],
    browL: BROWS.working,
    curl: lift(-4),
    curlStiff: 1.2,
    blush: 0.8,
    glow: 0.2,
  },
  waiting: {
    ...IDLE,
    squash: -0.03,
    lean: -2,
    leanGaze: 3,
    bodyY: -6,
    eyeL: [5, 4],
    eyeR: [3, 1],
    size: [1.07, 1.07],
    gaze: [0, 0.25],
    browL: browMoved(BROWS.idle, 0, -2),
    curl: lift(-8),
    curlStiff: 1.25,
    blush: 1.05,
    glow: 0.55,
    marks: "attention",
  },
  glad: {
    ...IDLE,
    squash: 0.03,
    lean: -2,
    face: [-24, -6, 10],
    eyeL: [0, 1],
    eyeR: [5, 3],
    smile: 1,
    browLDraw: 0,
    curl: lift(-4),
    curlStiff: 1.1,
    blush: 1.35,
    glow: 0.5,
    marks: "joy",
  },
  sorry: {
    ...IDLE,
    // Sunk with the foot planted: all of it in the squash, the crown down 3% of the body.
    squash: 0.033,
    lean: 2.5,
    face: [-3, 5, 0],
    size: [0.97, 0.97],
    open: 0.88,
    gaze: [-0.25, 0.45],
    browL: BROWS.sorryL,
    browRDraw: 1,
    curl: [0, 1.5, 10],
    curlStiff: 0.7,
    // The sad art keeps idle's warm cheek: sorry is not cold.
    blush: 0.9,
    heavy: true,
  },
  asleep: {
    ...IDLE,
    // Melted, the foot planted: all of it in the squash, the crown 7% of the body lower.
    squash: 0.065,
    lean: 3,
    face: [2, 10, 2],
    open: 0,
    sag: 8,
    browL: BROWS.asleep,
    curl: [0.5, 1.5, 12],
    curlStiff: 0.55,
    blush: 0.7,
    heavy: true,
  },
  content: {
    ...IDLE,
    squash: 0.012,
    lean: -1,
    face: [0, 2, 0],
    // Pleased: the cheeks come up under open eyes (a flat-bottomed dome a quarter shorter than
    // idle's), never an upper lid coming down (that is unimpressed), under a relaxed brow.
    squint: 1,
    gaze: [0, 0.05],
    browL: browMoved(BROWS.idle, 0, 5, 14),
    curl: [0, 0.5, 4],
    curlStiff: 0.9,
    // Warm, as pleased is: the cheek glows (it carries "all caught up" at 24 px with the squint).
    blush: 1.35,
    glow: 0.1,
  },
  away: {
    ...IDLE,
    squash: -0.01,
    // A turned head: the face goes round toward the curl side, the two eyes closer together, the
    // far one a little narrower; the shoulder and the curl go with it. The lids are clean, slightly
    // upturned lines set high (asleep's sit low), both near full length: the slide, the twist and
    // the curl carry the turn, not a squiggle of a far eye.
    lean: 4,
    twist: 6,
    face: [54, -6, -4],
    eyeL: [9, -12],
    eyeR: [-11, -12],
    width: [0.9, 0.78],
    open: 0,
    sag: 2.5,
    browL: browMoved(BROWS.idle, 4, -6),
    curl: lift(-6),
    curlStiff: 1.1,
    blush: 1.25,
  },
};

const mixBrow = (from: Brow, to: Brow, t: number): Brow => ({
  p0: mixVec(from.p0, to.p0, t),
  c: mixVec(from.c, to.c, t),
  p2: mixVec(from.p2, to.p2, t),
  w: lerp(from.w, to.w, t),
  peak: lerp(from.peak, to.peak, t),
});

/**
 * A mood at `intensity` (0..1): every number `idle + i × (mood − idle)`. A smile is all or
 * nothing (it is routed through closed eyes): at half intensity and over it smiles, under it
 * only squints. Marks draw to `smoothstep(0.35, 0.8, i)`.
 */
export function moodPose(mood: Mood, intensity = 1): MoodPose {
  const pose = POSES[mood];
  const i = clamp(intensity);
  if (i === 1) return pose;
  const mix = (key: "squash" | "lean" | "leanGaze" | "twist" | "bodyY" | "open" | "sag") =>
    lerp(IDLE[key], pose[key], i);
  const smiles = pose.smile > 0 && i >= 0.5;
  return {
    ...pose,
    squash: mix("squash"),
    lean: mix("lean"),
    leanGaze: mix("leanGaze"),
    twist: mix("twist"),
    bodyY: mix("bodyY"),
    face: [pose.face[0] * i, pose.face[1] * i, pose.face[2] * i],
    eyeL: mixVec(IDLE.eyeL, pose.eyeL, i),
    eyeR: mixVec(IDLE.eyeR, pose.eyeR, i),
    size: mixVec(IDLE.size, pose.size, i),
    width: mixVec(IDLE.width, pose.width, i),
    open: mix("open"),
    squint: pose.smile > 0 && !smiles ? i : lerp(IDLE.squint, pose.squint, i),
    smile: smiles ? 1 : 0,
    sag: mix("sag"),
    gaze: mixVec(IDLE.gaze, pose.gaze, i),
    browL: mixBrow(IDLE.browL, pose.browL, i),
    // A brow is there or not: glad's leaves only while it smiles.
    browLDraw: pose.smile > 0 ? (smiles ? 0 : 1) : pose.browLDraw,
    curl: [pose.curl[0] * i, pose.curl[1] * i, pose.curl[2] * i],
    curlStiff: lerp(IDLE.curlStiff, pose.curlStiff, i),
    blush: lerp(IDLE.blush, pose.blush, i),
    glow: lerp(IDLE.glow, pose.glow, i),
  };
}

/** How strongly a mood's marks are drawn at `intensity`. */
export const marksAt = (intensity: number): number => smoothstep(0.35, 0.8, intensity);

/** A range in seconds, drawn as the bible's `min + (max − min)·u^1.5`. */
export type Range = readonly [min: number, max: number];

export interface BlinkHabit {
  /** Seconds between blinks. */
  readonly every: Range;
  /** The chance a blink comes twice (and three times). */
  readonly double: number;
  readonly triple?: number;
  /** A long blink's chance, and how long it stays shut and takes to open (ms). */
  readonly long?: { readonly chance: number; readonly closed: number; readonly open?: number };
  /** Every blink slow: close, closed and open (ms). */
  readonly slow?: { readonly close: number; readonly closed: number; readonly open: number };
}

interface BreathHabit {
  /** Seconds a breath takes, drawn evenly (not favouring the short end): no beat to count. */
  readonly length: Range;
  /** How far it squashes. */
  readonly depth: number;
  /**
   * Shares of a breath: in, out, and rest, each breath drawn a little either side (in ±0.04,
   * out ±0.03, the rest what is left). In is always slower than out.
   */
  readonly split: readonly [inhale: number, exhale: number, rest: number];
  /** Now and then a breath ends in stillness: its chance, and how long (seconds). */
  readonly still: { readonly chance: number; readonly length: Range };
  /** A deeper breath every so many: × depth, × length. */
  readonly deeper?: { readonly every: Range; readonly depth: number; readonly length: number };
}

/** What a mood does by itself, section 4. */
export interface Habits {
  readonly blink: BlinkHabit | null;
  readonly breath: BreathHabit;
  /** The curl's own sway: degrees, and seconds per knot of its noise. */
  readonly sway: { readonly degrees: number; readonly period: number } | null;
  /** Seconds between glances, in moods that glance. */
  readonly glances: Range | null;
  readonly fidgets: boolean;
  /** It may doze off after a while without the owner. */
  readonly dozes: boolean;
}

const DEEPER = { every: [5, 9], depth: 1.5, length: 1.25 } as const;
const STILL = { chance: 0.2, length: [0.6, 1.6] } as const;
const STILL_RARELY = { chance: 0.1, length: [0.4, 1] } as const;
const SWAY = { degrees: 0.8, period: 6.5 } as const;

export const HABITS: Record<Mood, Habits> = {
  idle: {
    blink: { every: [2.8, 6], double: 0.18, triple: 0.02 },
    breath: {
      length: [2.8, 5.6],
      depth: 0.012,
      split: [0.56, 0.36, 0.08],
      still: STILL,
      deeper: DEEPER,
    },
    sway: SWAY,
    glances: [3.5, 8],
    fidgets: true,
    dozes: true,
  },
  listening: {
    blink: { every: [3.5, 7], double: 0.12 },
    breath: { length: [2.8, 4.2], depth: 0.01, split: [0.55, 0.38, 0.07], still: STILL_RARELY },
    sway: SWAY,
    glances: null,
    fidgets: false,
    dozes: false,
  },
  thinking: {
    blink: { every: [3, 6], double: 0.1, long: { chance: 0.25, closed: 140 } },
    breath: { length: [3.6, 5.2], depth: 0.01, split: [0.6, 0.34, 0.06], still: STILL },
    sway: null,
    glances: null,
    fidgets: false,
    dozes: false,
  },
  working: {
    blink: { every: [2.5, 5], double: 0.15 },
    breath: { length: [2.8, 4.2], depth: 0.009, split: [0.55, 0.38, 0.07], still: STILL_RARELY },
    sway: { degrees: 0.6, period: 2.2 },
    glances: null,
    fidgets: false,
    dozes: false,
  },
  waiting: {
    blink: { every: [3, 6], double: 0.2 },
    breath: { length: [3, 4.6], depth: 0.011, split: [0.56, 0.36, 0.08], still: STILL_RARELY },
    sway: SWAY,
    glances: null,
    fidgets: false,
    dozes: false,
  },
  glad: {
    blink: null,
    breath: { length: [2.8, 4], depth: 0.014, split: [0.55, 0.38, 0.07], still: STILL_RARELY },
    sway: null,
    glances: null,
    fidgets: false,
    dozes: false,
  },
  sorry: {
    blink: { every: [4, 7], double: 0.08, long: { chance: 0.3, closed: 200, open: 180 } },
    breath: { length: [4, 5.6], depth: 0.012, split: [0.58, 0.34, 0.08], still: STILL },
    sway: null,
    glances: null,
    fidgets: false,
    dozes: false,
  },
  asleep: {
    blink: null,
    breath: { length: [4.6, 6.6], depth: 0.026, split: [0.5, 0.35, 0.15], still: STILL },
    sway: { degrees: 0.4, period: 9 },
    glances: null,
    fidgets: false,
    dozes: false,
  },
  content: {
    blink: { every: [4, 8], double: 0.25, slow: { close: 110, closed: 90, open: 220 } },
    breath: {
      length: [3.6, 5.4],
      depth: 0.013,
      split: [0.58, 0.36, 0.06],
      still: STILL,
      deeper: DEEPER,
    },
    sway: SWAY,
    glances: [6, 12],
    fidgets: true,
    dozes: true,
  },
  away: {
    blink: null,
    breath: { length: [3, 4.6], depth: 0.01, split: [0.56, 0.36, 0.08], still: STILL_RARELY },
    sway: SWAY,
    glances: null,
    fidgets: false,
    dozes: false,
  },
};
