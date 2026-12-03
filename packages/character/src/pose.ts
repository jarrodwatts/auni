import { detailFor } from "./lod.ts";
import type { Vec } from "./math.ts";
import { marksAt, moodPose, type Mood } from "./moods.ts";
import { BROWS, browMoved, GAZE, MARKS, type Brow, type MarkSet } from "./rig.ts";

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
  /** How far off the floor a reaction has lifted it (units): the floor shadow shrinks with it. */
  readonly air: number;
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
  /** The hold's light, 0..1: Auni brightens from within as the pill fills. */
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
 * A small letdown Auni keeps (a spent link): the end of a sigh's out-breath, a little of it held.
 * Its lids lower, the curl's tip settled, the body heavier; never sorry. Enough to read at 64 px
 * in a still beside a gate's idle (bible 22: at 0.16 of the lids it read as idle).
 */
export const LETDOWN = { close: 0.26, curl: [0, 1.5, 9], squash: 0.02 } as const;

/** How much further sorry's curl droops at joint `index` (root 0, tip 2) at `size` (lod.ts). */
export function sorryDroop(size: number, index: number): number {
  return index === 0 ? 0 : detailFor(size).sorryDroop[index - 1]!;
}

/**
 * The moods whose look at a thing they were asked to look at is held, the eyes carried further
 * in the face (GAZE.held): idle's at a gate's way on (bible 20), and waiting's at its card, so at
 * 20 px beside a chat's answer it reads as looking down at the card, not resting (bible 22).
 */
export function holdsLook(mood: Mood): boolean {
  return mood === "idle" || mood === "waiting";
}

/** What a still Auni holds besides its mood. */
export interface Held {
  /**
   * Where the eyes rest instead of the mood's own place: a thing it was asked to look at (idle's
   * gate, waiting's card), the face and brows following as they do live. Idle's and waiting's
   * looks are held, the eyes further in the face (GAZE.held, holdsLook); every other mood's is
   * as it is live (bible 20, 22).
   */
  readonly look?: Vec;
  /** How much of a letdown it keeps, 0..1 (LETDOWN). */
  readonly letdown?: number;
}

/**
 * A mood held still: its pose at `intensity`, eyes at rest (or settled on `look`, something it
 * was asked to look at), marks drawn. What the static renderer and reduced motion show, and what
 * a server renders before the page wakes; `held` is what it holds besides (a look, a letdown).
 */
export function settledPose(
  mood: Mood,
  intensity = 1,
  size = 96,
  { look, letdown = 0 }: Held = {},
): Pose {
  const pose = moodPose(mood, intensity);
  const marks = (set: MarkSet) =>
    pose.marks === set
      ? MARKS[set].lines.map(() => ({ from: 0, to: marksAt(intensity), drift: 0 }))
      : hiddenMarks(set);
  const held: Vec =
    look && holdsLook(mood) ? [GAZE.held[0] * look[0], GAZE.held[1] * look[1]] : [0, 0];
  const bend = (index: 0 | 1 | 2) =>
    pose.curl[index] +
    LETDOWN.curl[index] * letdown +
    (mood === "sorry" ? sorryDroop(size, index) : 0);
  const eye = (offset: Vec, size: number, width: number): EyePose => ({
    dx: offset[0] + held[0],
    dy: offset[1] + held[1],
    size,
    width,
    close: pose.smile > 0 ? 1 : 1 - pose.open * (1 - LETDOWN.close * letdown),
    smile: pose.smile,
    squint: pose.squint,
    sag: pose.sag,
  });
  // The face and the body follow the gaze as they do when it settles live (gaze, 5).
  const gaze = look ?? pose.gaze;
  const [gx, gy] = gaze;
  const lean = pose.lean + pose.leanGaze * gx;
  const lift = 2.5 * gy;
  const raised = (brow: Brow): Brow => browMoved(brow, 0, lift);
  return {
    squash: pose.squash + LETDOWN.squash * letdown,
    lean,
    leanTop: lean + pose.twist,
    bodyX: 0,
    bodyY: pose.bodyY,
    air: 0,
    faceX: pose.face[0] + GAZE.head[0] * gx,
    faceY: pose.face[1] + GAZE.head[1] * gy,
    roll: pose.face[2],
    gaze,
    eyes: [
      eye(pose.eyeL, pose.size[0], pose.width[0]),
      eye(pose.eyeR, pose.size[1], pose.width[1]),
    ],
    browL: { ...raised(pose.browL), draw: keepsBrow(mood, size) ? pose.browLDraw : 0, thick: 1 },
    browR: { ...raised(BROWS.sorryR), draw: pose.browRDraw, thick: 1 },
    curl: [bend(0), bend(1), bend(2)],
    blush: pose.blush,
    glow: pose.glow,
    light: 0,
    marks: { attention: marks("attention"), joy: marks("joy") },
    marksIn: 0,
    still: true,
  };
}
