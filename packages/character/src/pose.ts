import { detailFor } from "./lod.ts";
import type { Vec } from "./math.ts";
import { marksAt, moodPose, type Mood } from "./moods.ts";
import { BROWS, MARKS, type Brow, type MarkSet } from "./rig.ts";

/**
 * One frame of Auni: every number a renderer needs, and nothing about how it is drawn. The
 * engine makes one each frame; `settledPose` makes a still one. A renderer (SVG today, a
 * terminal or a sticker later) turns it into a picture.
 */
export interface Pose {
  /** + squash, − stretch, about the foot. */
  readonly squash: number;
  /** Degrees about the foot; the top's own lean, which lags. */
  readonly lean: number;
  readonly leanTop: number;
  readonly bodyX: number;
  readonly bodyY: number;
  /** The face's slide on the head, and its roll (degrees). */
  readonly faceX: number;
  readonly faceY: number;
  readonly roll: number;
  /** Where the eyes look, −1..1 each way. */
  readonly gaze: Vec;
  readonly eyes: readonly [EyePose, EyePose];
  readonly browL: BrowPose;
  readonly browR: BrowPose;
  /** The curl's three bends, root to tip, in degrees (+ droops). */
  readonly curl: readonly [number, number, number];
  /** 1 is the art's blush. */
  readonly blush: number;
  /** Auni's one light, 0..1. */
  readonly glow: number;
  /** The hold's light, 0..1: the glow grows and the core brightens with it. */
  readonly light: number;
  readonly marks: Readonly<Record<MarkSet, readonly MarkPose[]>>;
  /** How far the marks lean in toward the head (the hold). */
  readonly marksIn: number;
  /** The face's springs are at rest, so a tiny Auni may snap its eyes to the pixel grid. */
  readonly still: boolean;
}

export interface EyePose {
  readonly dx: number;
  readonly dy: number;
  readonly size: number;
  /** × its width only: foreshortened, as on a turned head. */
  readonly width: number;
  /** 0 open to 1 shut. */
  readonly close: number;
  /** 0 to 1, the happy arc (a shut eye on the way). */
  readonly smile: number;
  readonly squint: number;
  /** How far a shut lid's line sags (∪); negative squeezes it (∩). */
  readonly sag: number;
}

export interface BrowPose extends Brow {
  /** How much of it is drawn, 0..1. */
  readonly draw: number;
  /** × its thickness. */
  readonly thick: number;
}

/** How much of a mark is drawn: its visible part runs `from`..`to` (inner 0 to outer 1). */
export interface MarkPose {
  readonly from: number;
  readonly to: number;
  /** Units it has drifted outward as it leaves. */
  readonly drift: number;
}

const HIDDEN_MARK: MarkPose = { from: 0, to: 0, drift: 0 };
const hiddenMarks = (set: MarkSet) => MARKS[set].lines.map(() => HIDDEN_MARK);

/** Whether a mood keeps its one brow at `size` (under 20 px only a few do). */
export function keepsBrow(mood: Mood, size: number): boolean {
  const moods = detailFor(size).browMoods;
  return moods === null || moods.includes(mood);
}

/**
 * A mood held still: its pose at `intensity`, eyes at rest, marks drawn. What the static renderer
 * and reduced motion show, and what a server renders before the page wakes.
 */
export function settledPose(mood: Mood, intensity = 1, size = 96): Pose {
  const pose = moodPose(mood, intensity);
  const marks = (set: MarkSet) =>
    pose.marks === set
      ? MARKS[set].lines.map(() => ({ from: 0, to: marksAt(intensity), drift: 0 }))
      : hiddenMarks(set);
  const eye = (offset: Vec, size: number): EyePose => ({
    dx: offset[0],
    dy: offset[1],
    size,
    width: pose.width,
    close: pose.smile > 0 ? 1 : 1 - pose.open,
    smile: pose.smile,
    squint: pose.squint,
    sag: pose.sag,
  });
  return {
    squash: pose.squash,
    lean: pose.lean,
    leanTop: pose.lean,
    bodyX: 0,
    bodyY: pose.bodyY,
    faceX: pose.face[0],
    faceY: pose.face[1],
    roll: pose.face[2],
    gaze: pose.gaze,
    eyes: [eye(pose.eyeL, pose.size[0]), eye(pose.eyeR, pose.size[1])],
    browL: { ...pose.browL, draw: keepsBrow(mood, size) ? pose.browLDraw : 0, thick: 1 },
    browR: { ...BROWS.sorryR, draw: pose.browRDraw, thick: 1 },
    curl: [pose.curl * 0.25, pose.curl * 0.35, pose.curl * 0.4],
    blush: pose.blush,
    glow: pose.glow,
    light: 0,
    marks: { attention: marks("attention"), joy: marks("joy") },
    marksIn: 0,
    still: true,
  };
}
