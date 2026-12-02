import { Behaviours, READ_FROM } from "./behaviours.ts";
import { choreograph } from "./choreography.ts";
import { gazeAt, GazeMotor, type GazeWant } from "./gaze.ts";
import { detailFor, type Detail } from "./lod.ts";
import {
  clamp,
  distance,
  inOutSine,
  inQuad,
  outBack,
  outCubic,
  outQuad,
  outQuart,
  type Key,
  type Vec,
} from "./math.ts";
import { marksAt, moodPose, POSES, type Mood, type MoodPose } from "./moods.ts";
import {
  holdsLook,
  keepsBrow,
  LETDOWN,
  settledPose,
  sorryDroop,
  type BrowPose,
  type Pose,
} from "./pose.ts";
import { Noise, Random } from "./random.ts";
import { commit, glowPulse, reaction, relief, type Reaction } from "./reactions.ts";
import {
  BROWS,
  CURL_JOINTS,
  CURL_SHARE,
  FOOT,
  GAZE,
  MARKS,
  type Brow,
  type MarkSet,
} from "./rig.ts";
import { SPRINGS, STEP, Spring, type SpringSpec } from "./spring.ts";
import { Drive, Tween } from "./timeline.ts";

/**
 * What reactions and transitions add over the springs, each step: every one of these is an
 * offset on a channel, and most fold back into that channel's spring when let go, so nothing
 * ever snaps back.
 */
export interface Offsets {
  squash: number;
  /** Degrees, the whole body (base and top alike). */
  lean: number;
  bodyX: number;
  bodyY: number;
  faceX: number;
  faceY: number;
  roll: number;
  /** Both eyes' size. */
  size: number;
  /** Both eyes closing (negative: wider). */
  close: number;
  /** One eye, for a wink. */
  closeR: number;
  smileL: number;
  smileR: number;
  /** Both cheeks up (a pleased squeeze, never an upper lid coming down). */
  squint: number;
  /** Added to a shut lid's sag: negative squeezes it into a ∩ (a wince). */
  sag: number;
  squintL: number;
  /** Every brow point's y (negative is up). */
  browY: number;
  /** The brows' inner ends (L's p2, R's p0). */
  browInner: number;
  /** Brow L's inner end alone. */
  browP2: number;
  /** The brows' middles. */
  browCy: number;
  /** × (1 + this) thick. */
  browThick: number;
  /** Degrees added to the curl's rest angle (its tip droops for +). */
  curl: number;
  glow: number;
  blush: number;
  /**
   * Not a channel: the gravity (units/s²) the body is falling under, mid-hop. The curl's inertia
   * leaves it out, so the curl answers the takeoff and the landing and not the fall between: a
   * curl that floated up in free fall lay flat on the head like a beret as Auni landed.
   */
  fall: number;
}

export type OffsetKey = keyof Offsets;

const OFFSET_KEYS: readonly OffsetKey[] = [
  "squash",
  "lean",
  "bodyX",
  "bodyY",
  "faceX",
  "faceY",
  "roll",
  "size",
  "close",
  "closeR",
  "smileL",
  "smileR",
  "squint",
  "squintL",
  "sag",
  "browY",
  "browInner",
  "browP2",
  "browCy",
  "browThick",
  "curl",
  "glow",
  "blush",
  "fall",
];

const zero = (into?: Offsets): Offsets => {
  const offsets = into ?? ({} as Offsets);
  for (const key of OFFSET_KEYS) offsets[key] = 0;
  return offsets;
};

/** A one-off performance over the mood: a reaction, or a transition's beat. */
export interface Act {
  readonly kind: string;
  /** ms until it is done. */
  readonly length: number;
  /** One of the body reactions, of which one plays at a time. */
  readonly body: boolean;
  /** It changes the eyes: no scheduled blink within 250 ms of it. */
  readonly eyes?: boolean;
  /** Its offsets at `t` ms in. */
  readonly pose?: (t: number, into: Offsets) => void;
  /** One-off beats, in time order: at `t` ms in, this happens. */
  readonly beats?: readonly (readonly [number, (auni: Character, self: Playing) => void])[];
  /** Where it has the eyes look at `t` ms in (it outranks everything else). */
  readonly gaze?: (t: number) => GazeWant | null;
}

/** An act under way. */
export interface Playing {
  readonly act: Act;
  readonly start: number;
  beat: number;
  readonly last: Offsets;
  readonly released: Set<OffsetKey>;
  fadeFrom: number | null;
  weight: number;
}

/** Who wants the eyes, most important first. */
const SOURCES = ["reaction", "notice", "script", "lookAt", "pointer", "glance", "rest"] as const;
export type GazeSource = (typeof SOURCES)[number];

/** What a working step is doing: reading a page or a filing, or anything else. */
export type Task = "read" | "do";

/** A rectangle in CSS px, relative to Auni's centre. */
export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface CharacterOptions {
  /** Same seed, same events: the same performance, frame for frame. */
  readonly seed?: number;
  readonly mood?: Mood;
  readonly intensity?: number;
  /** CSS px of its box: picks the level of detail. */
  readonly size?: number;
  /** Hold the poses still and crossfade between them. */
  readonly reducedMotion?: boolean;
  readonly task?: Task;
}

type Group = "body" | "curl" | "eyes" | "brow" | "light";

const STEP_MS = STEP * 1000;
/** How far each of the curl's joints may bend (degrees, either way), and all three together. */
const CURL_LIMITS = [12, 14, 22] as const;
const CURL_TOTAL = [-18, 30] as const;
/** Soft limits on the curl: each bend, and all three together. */
const soft = (value: number, low: number, high: number) => {
  const knee = 0.7;
  if (value > high * knee)
    return high * knee + high * (1 - knee) * Math.tanh((value - high * knee) / (high * (1 - knee)));
  if (value < low * knee)
    return low * knee + low * (1 - knee) * Math.tanh((value - low * knee) / (low * (1 - knee)));
  return value;
};

/** Eight springs for a brow's shape: p0, c, p2 (x and y each), its width and its peak. */
const browSprings = (brow: Brow): Spring[] =>
  [brow.p0[0], brow.p0[1], brow.c[0], brow.c[1], brow.p2[0], brow.p2[1], brow.w, brow.peak].map(
    (value) => new Spring(value, SPRINGS.brow),
  );

const aimBrow = (springs: Spring[], brow: Brow, lift: number) => {
  const values = [
    brow.p0[0],
    brow.p0[1] + lift,
    brow.c[0],
    brow.c[1] + lift,
    brow.p2[0],
    brow.p2[1] + lift,
    brow.w,
    brow.peak,
  ];
  springs.forEach((spring, index) => (spring.target = values[index]!));
};

interface MarkTweens {
  readonly from: Tween;
  readonly to: Tween;
  readonly drift: Tween;
}

/**
 * One Auni, alive: a rig of springs and curves, moods that blend, a curl with its own physics,
 * habits that keep it breathing and blinking, reactions, gaze and the hold. It knows nothing of
 * the DOM: something calls `advance` with the time that passed, and draws `pose()`.
 */
export class Character {
  readonly rng: Random;
  readonly noise: Noise;
  readonly habits: Behaviours;
  readonly motor = new GazeMotor();

  #steps = 0;
  #carry = 0;
  /** ms since this Auni began. */
  now = 0;
  size: number;
  detail: Detail;
  reduced: boolean;

  mood: Mood;
  intensity: number;
  task: Task;
  /** When the current mood began. */
  since = 0;
  /** Which mood each part is heading for: a transition moves them one at a time. */
  readonly groups: Record<Group, Mood>;
  /** Glad's glow, once it has faded down. */
  glowCap: number | null = null;
  /** Waiting grows patient: its intensity eases from 1 to 0.75. */
  patience = 1;

  readonly s = {
    squash: new Spring(0, SPRINGS.squash),
    lean: new Spring(0, SPRINGS.body),
    leanTop: new Spring(0, SPRINGS.bodyTop),
    bodyX: new Spring(0, SPRINGS.body),
    bodyY: new Spring(0, SPRINGS.body),
    faceX: new Spring(0, SPRINGS.gazeHead),
    faceY: new Spring(0, SPRINGS.gazeHead),
    roll: new Spring(0, SPRINGS.face),
    eyeLx: new Spring(0, SPRINGS.face),
    eyeLy: new Spring(0, SPRINGS.face),
    eyeRx: new Spring(0, SPRINGS.face),
    eyeRy: new Spring(0, SPRINGS.face),
    sizeL: new Spring(1, SPRINGS.face),
    sizeR: new Spring(1, SPRINGS.face),
    widthL: new Spring(1, SPRINGS.face),
    widthR: new Spring(1, SPRINGS.face),
    open: new Spring(1, SPRINGS.face),
    squint: new Spring(0, SPRINGS.face),
    sag: new Spring(4, SPRINGS.face),
    blush: new Spring(1, SPRINGS.light),
    glow: new Spring(0, SPRINGS.light),
    /** How much of a letdown it keeps (pose.ts, LETDOWN): a sigh's end, held. */
    letdown: new Spring(0, SPRINGS.light),
  };
  readonly browL = browSprings(BROWS.idle);
  readonly browR = browSprings(BROWS.sorryR);
  readonly curl = [
    new Spring(0, SPRINGS.curl1),
    new Spring(0, SPRINGS.curl2),
    new Spring(0, SPRINGS.curl3),
  ] as const;
  #curlStiff = 1;
  /**
   * × the curl's stiffness for a while: a curl let go (sorry's) falls quickly before it hangs
   * soft, as a limp thing does under its own weight.
   */
  readonly curlFall = new Tween(1);
  readonly browLDraw = new Tween(1);
  readonly browRDraw = new Tween(0);
  /** The route to and from the happy arc: through shut eyes, never straight (bible 1.4). */
  readonly routeClose = new Tween(0);
  readonly smile = new Tween(0);
  readonly marks: Record<MarkSet, readonly MarkTweens[]> = {
    attention: MARKS.attention.lines.map(() => ({
      from: new Tween(0),
      to: new Tween(0),
      drift: new Tween(0),
    })),
    joy: MARKS.joy.lines.map(() => ({ from: new Tween(0), to: new Tween(0), drift: new Tween(0) })),
  };

  #drives: Drive[] = [];
  #acts: Playing[] = [];
  #cues: { at: number; run: () => void; mood: boolean }[] = [];
  /** This step's offsets, summed over every act. */
  readonly o: Offsets = zero();
  #lastStart = new Map<string, number>();

  #wants = new Map<GazeSource, { want: GazeWant; seq: number }>();
  #seq = 0;
  #applied: { source: GazeSource | null; seq: number } = { source: null, seq: -1 };
  /** The head follows the eyes 40 ms behind, the body 80. */
  headGaze: Vec = [0, 0];
  bodyGaze: Vec = [0, 0];
  #lag: { at: number; head: boolean; to: Vec }[] = [];
  #following = false;
  readonly #micro = [new Tween(0), new Tween(0)] as const;
  #nextMicro = 0;

  /** The body's motion last step, for the curl's inertia. */
  #prev = { x: 0, y: 0, vx: 0, vy: 0, lean: 0, vlean: 0 };
  #curlVelocity = [0, 0, 0];
  /** The squash as the curl's root feels it (slow motion only). */
  #squashFelt = 0;

  /** Where the owner's caret, or whatever it was asked to look at, is. */
  lookTarget: Vec | null = null;
  /** The look a still Auni settled on (#stillLook). */
  #looked: Vec | null = null;
  /** The pointer, when Auni follows it: its gaze and when it last moved. */
  pointerAt: { gaze: Vec; px: Vec; moved: number } | null = null;
  follows = false;
  lastInput = 0;
  #answerNods = { count: 0, last: -Infinity };

  readonly #hold = {
    p: 0,
    smooth: new Spring(0, SPRINGS.hold),
    ready: new Spring(0, SPRINGS.hold),
    light: new Spring(0, SPRINGS.light),
    pill: null as Rect | null,
    armed: true,
    holding: false,
    fullAt: null as number | null,
    happened: false,
  };

  /** Reduced motion's crossfade. */
  #fade: { from: Pose; start: number } | null = null;
  #memo = new Map<string, MoodPose>();

  constructor({
    seed = 7,
    mood = "idle",
    intensity = 1,
    size = 96,
    reducedMotion = false,
    task = "read",
  }: CharacterOptions = {}) {
    this.rng = new Random(seed);
    this.noise = new Noise(this.rng.seed());
    this.size = size;
    this.detail = detailFor(size);
    this.reduced = reducedMotion;
    this.mood = mood;
    this.intensity = clamp(intensity);
    this.task = task;
    this.groups = { body: mood, curl: mood, eyes: mood, brow: mood, light: mood };
    this.habits = new Behaviours(this);
    this.settle();
    this.habits.start(mood, 0);
  }

  // ----------------------------------------------------------------------------------- the director

  /** Changes mood: each part moves to the new pose at its own time (choreography.ts). */
  setMood(next: Mood, { intensity, task }: { intensity?: number; task?: Task } = {}): void {
    if (intensity !== undefined) this.setIntensity(intensity);
    const previous = this.mood;
    if (next === previous) {
      // The same mood again: a new step while working, a second card while waiting.
      if (task) this.task = task;
      if (!this.reduced) choreograph(this, previous, next, true);
      return;
    }
    if (next !== "working") this.task = "read";
    if (task) this.task = task;
    this.mood = next;
    this.since = this.now;
    this.#cues = this.#cues.filter((cue) => !cue.mood);
    this.habits.moodChanged(this.now);
    this.glowCap = null;
    this.patience = 1;
    this.s.letdown.target = 0;
    // An answer's nods count from its work until it's done.
    if (next !== "idle" && next !== "working") this.#answerNods = { count: 0, last: -Infinity };
    if (this.reduced) {
      this.#fade = { from: this.pose(), start: this.now };
      for (const group of Object.keys(this.groups) as Group[]) this.groups[group] = next;
      this.habits.start(next, this.now);
      if (next === "glad") this.cue(2600, () => this.setMood("idle"));
      return;
    }
    // The old mood's script lets go of the eyes where they are; the new mood takes them in turn.
    this.want("rest", { to: this.motor.target, how: "follow" });
    this.want("script", null);
    this.want("glance", null);
    this.habits.stop();
    choreograph(this, previous, next, false);
  }

  setIntensity(intensity: number): void {
    const next = clamp(intensity);
    if (next === this.intensity) return;
    const before = moodPose(this.mood, this.intensity);
    this.intensity = next;
    if (this.reduced) return;
    const after = moodPose(this.mood, next);
    if (after.smile !== before.smile) this.routeTo(after.smile, this.now);
    if (after.browLDraw !== before.browLDraw)
      this.browLDraw.schedule(this.now, after.browLDraw, 220, outQuart);
    if (after.marks) this.marksOn(after.marks, this.now);
  }

  /** A box of a new size: the level of detail changes at once. */
  setSize(size: number): void {
    this.size = size;
    const detail = detailFor(size);
    if (detail.level === this.detail.level) return;
    this.detail = detail;
    this.browLDraw.snap(this.browDrawFor(this.groups.brow));
  }

  setReducedMotion(reduced: boolean): void {
    if (reduced === this.reduced) return;
    this.reduced = reduced;
    this.#fade = null;
    if (!reduced) {
      for (const group of Object.keys(this.groups) as Group[]) this.groups[group] = this.mood;
      this.settle();
    }
    this.habits.start(this.mood, this.now);
  }

  /**
   * A small letdown, kept (a spent link): a sigh at `power`, and as its out-breath lets go, a
   * little of it held (lids a touch lower, the curl's tip settled, the body a touch heavier),
   * never sorry. Held still, the kept end crossfades in. A new mood lets it go.
   */
  letdown(power = 0.8): void {
    if (this.reduced) {
      const drawn = this.#stillPose();
      this.s.letdown.target = 1;
      this.s.letdown.at(1);
      this.#fade ??= { from: drawn, start: this.now };
      return;
    }
    this.react("sigh", power);
    // From the bottom of the out-breath, as the sigh's own lids and curl come back.
    this.cue(1500, () => {
      this.s.letdown.target = 1;
    });
  }

  /** A one-off reaction at `power` (0..1). Calm caps and cooldowns may decline it. */
  react(kind: Reaction, power = 1): void {
    if (this.reduced) return;
    if (kind === "wink" && this.mood === "sorry") return;
    const act = reaction(kind, clamp(power), this);
    if (act) this.play(act);
  }

  /**
   * Look at a point (CSS px from Auni's centre): the caret as the owner types, the dock, a
   * command to copy. Null lets go.
   */
  lookAt(point: { readonly x: number; readonly y: number } | null): void {
    const previous = this.lookTarget;
    const drawn = this.reduced ? this.#stillPose() : null;
    this.lookTarget = point ? gazeAt(point.x, point.y) : null;
    if (this.lookTarget && previous && this.mood === "listening")
      this.habits.caretMoved(previous, this.lookTarget);
    // Held still, a look somewhere new crossfades in, as a mood does; a scroll's nudge just moves.
    if (drawn && !this.#fade && distance(drawn.gaze, this.#stillPose().gaze) >= 0.25)
      this.#fade = { from: drawn, start: this.now };
  }

  /** The pointer moved (CSS px from Auni's centre), or left (null). */
  pointer(point: { readonly x: number; readonly y: number } | null): void {
    if (!point) {
      this.pointerAt = null;
      return;
    }
    this.pointerAt = { gaze: gazeAt(point.x, point.y), px: [point.x, point.y], moved: this.now };
  }

  /** The owner did something (moved, typed, pressed, came back): Auni stays awake, or wakes. */
  input(): void {
    this.lastInput = this.now;
    this.habits.noticed();
  }

  /** The tab was hidden for `ms` and is back. */
  returned(ms: number): void {
    this.skip(ms);
    if (ms > 300_000 && HABIT_DOZES(this.mood)) {
      this.snapTo("asleep");
      this.habits.dozed = true;
      this.cue(250, () => this.wake(), false);
    }
    // The owner is back, but a doze it slept through while hidden ends on its own cue.
    this.lastInput = this.now;
  }

  /** Wakes from sleep (T17), to idle. */
  wake(): void {
    this.habits.dozed = false;
    if (this.mood === "asleep") this.setMood("idle");
  }

  /**
   * A block of the answer landed while it streams (working on it, or done): a small nod, at most
   * one in 1200 ms and three an answer, a pixel's nod at 20 px.
   */
  streamed(): void {
    const nods = this.#answerNods;
    if (this.mood !== "idle" && this.mood !== "working") return;
    if (nods.count >= 3 || this.now - nods.last < 1200) return;
    nods.count += 1;
    nods.last = this.now;
    this.react("nod", this.detail.answerNod);
  }

  /**
   * The owner's hold on Allow: how full the pill is (0..1, following the finger), and where the
   * pill is (CSS px from Auni's centre). Auni leans in, its eyes on the fill's leading edge.
   */
  hold(progress: number, pill?: Rect): void {
    const hold = this.#hold;
    const p = clamp(progress);
    if (!hold.armed) {
      if (p === 0) hold.armed = true;
      return;
    }
    if (pill) hold.pill = pill;
    if (p > 0 && !hold.holding) {
      hold.holding = true;
      hold.happened = true;
    }
    if (!hold.holding) return;
    if (p >= 1 && hold.p < 1 && hold.fullAt === null) this.#full();
    if (p < 1) hold.fullAt = null;
    hold.p = p;
  }

  /** The finger let go: at full the move is in (commit); before full, a relieved settle. */
  release(): "commit" | "relief" | null {
    const hold = this.#hold;
    if (!hold.holding) return null;
    const full = hold.p >= 1;
    if (!this.reduced) {
      const layer = this.#holdLayer();
      this.s.bodyY.value += layer.bodyY;
      this.s.squash.value += layer.squash;
      this.s.lean.value += layer.lean;
      this.s.leanTop.value += layer.leanTop;
      this.s.faceX.value += layer.faceX;
      this.s.faceY.value += layer.faceY;
      this.s.sizeL.value += layer.size;
      this.s.sizeR.value += layer.size;
      for (const brow of [this.browL, this.browR]) {
        brow[1]!.value += layer.browY;
        brow[3]!.value += layer.browY + layer.browCy;
        brow[5]!.value += layer.browY;
      }
      this.s.glow.value = Math.max(this.s.glow.value, layer.glow);
      // The marks the fill took back stay back: the yes is in, or they come back after the relief.
      for (const mark of this.marks.attention)
        mark.to.snap(mark.to.at(this.now) * (1 - layer.retract));
      if (!full && this.mood === "waiting") this.marksOn("attention", this.now + 420);
    }
    hold.light.target = 0;
    hold.smooth.at(0);
    hold.ready.at(0);
    hold.holding = false;
    hold.armed = false;
    hold.fullAt = null;
    hold.p = 0;
    this.want("reaction", null);
    if (!this.reduced) this.play(full ? commit() : relief());
    return full ? "commit" : "relief";
  }

  // --------------------------------------------------------------------------------- time

  /** Lets `ms` pass. Physics runs in fixed steps, so any frame rate gives the same motion. */
  advance(ms: number): void {
    this.#carry += Math.max(0, ms) / STEP_MS;
    let steps = Math.floor(this.#carry + 1e-9);
    this.#carry -= steps;
    // After a long stall (a hidden tab), skip ahead rather than replaying minutes of physics.
    if (steps > 240) {
      this.#steps += steps - 240;
      steps = 240;
    }
    while (steps-- > 0) {
      this.#steps += 1;
      this.now = this.#steps * STEP_MS;
      this.#tick();
    }
  }

  /**
   * `ms` passed while nobody could see Auni (offscreen, or a hidden tab). Its moods move on as
   * they would have (each cue due runs at its own time: glad goes back to idle, a doze wakes),
   * and it is shown settled in the mood it is in now, the reactions that played meanwhile gone.
   * Nothing it shows is stale: an Auni scrolled back to never shows "waiting" for a card that has
   * gone, nor hops late.
   */
  skip(ms: number): void {
    const end = this.#steps + Math.round(Math.max(0, ms) / STEP_MS);
    if (end === this.#steps) return;
    while (this.#cues.length > 0 && this.#cues[0]!.at <= end * STEP_MS) {
      const cue = this.#cues.shift()!;
      this.#steps = Math.max(this.#steps, Math.round(cue.at / STEP_MS));
      this.now = this.#steps * STEP_MS;
      cue.run();
    }
    this.#steps = end;
    this.now = end * STEP_MS;
    this.#rest(true);
  }

  /** Runs `run` `ms` from now. Mood cues are dropped when the mood changes again. */
  cue(ms: number, run: () => void, mood = true): void {
    this.#cues.push({ at: this.now + ms, run, mood });
    this.#cues.sort((a, b) => a.at - b.at);
  }

  #tick(): void {
    const now = this.now;
    while (this.#cues.length > 0 && this.#cues[0]!.at <= now) this.#cues.shift()!.run();
    if (this.reduced) {
      this.habits.tickReduced(now);
      return;
    }
    this.#runActs(now);
    this.habits.tick(now);
    this.#gaze(now);
    this.#aim();
    this.#holdTick();
    const driven = new Set<Spring>();
    this.#drives = this.#drives.filter((drive) => {
      driven.add(drive.spring);
      return drive.step(now, STEP);
    });
    for (const spring of Object.values(this.s)) if (!driven.has(spring)) spring.step(STEP);
    for (const spring of [...this.browL, ...this.browR]) spring.step(STEP);
    this.#curlTick();
  }

  // ------------------------------------------------------------------------------- the parts

  /** A mood's pose at the intensity it's shown at now. */
  poseOf(mood: Mood): MoodPose {
    const intensity = this.intensity * (mood === "waiting" ? this.patience : 1);
    const key = `${mood}:${intensity}`;
    let pose = this.#memo.get(key);
    if (!pose) {
      if (this.#memo.size > 64) this.#memo.clear();
      pose = moodPose(mood, intensity);
      this.#memo.set(key, pose);
    }
    return pose;
  }

  /** How much of brow L a mood draws at this size. */
  browDrawFor(mood: Mood): number {
    return keepsBrow(mood, this.size) ? this.poseOf(mood).browLDraw : 0;
  }

  #aim(): void {
    const { s } = this;
    const body = this.poseOf(this.groups.body);
    const slump = this.habits.slump.value;
    const lean = body.lean + body.leanGaze * this.bodyGaze[0] + 0.6 * slump;
    const letdown = s.letdown.value;
    s.squash.target = body.squash + 0.008 * slump + LETDOWN.squash * letdown;
    s.lean.target = lean;
    s.leanTop.target = lean + body.twist;
    s.bodyY.target = body.bodyY;
    s.bodyX.target = 0;
    const eyes = this.poseOf(this.groups.eyes);
    s.faceX.target = eyes.face[0] + GAZE.head[0] * this.headGaze[0];
    s.faceY.target = eyes.face[1] + GAZE.head[1] * this.headGaze[1];
    s.roll.target = eyes.face[2];
    // A look held on a thing (idle's or waiting's lookAt) carries the eyes further in the face
    // (rig.ts, GAZE).
    const held = this.#holdingLook() ? this.headGaze : ([0, 0] as Vec);
    s.eyeLx.target = eyes.eyeL[0] + GAZE.held[0] * held[0];
    s.eyeLy.target = eyes.eyeL[1] + GAZE.held[1] * held[1];
    s.eyeRx.target = eyes.eyeR[0] + GAZE.held[0] * held[0];
    s.eyeRy.target = eyes.eyeR[1] + GAZE.held[1] * held[1];
    s.sizeL.target = eyes.size[0];
    s.sizeR.target = eyes.size[1];
    s.widthL.target = eyes.width[0];
    s.widthR.target = eyes.width[1];
    s.open.target = eyes.open * (this.habits.drowsy ? 0.8 : 1) * (1 - LETDOWN.close * letdown);
    s.squint.target = eyes.squint;
    s.sag.target = eyes.sag;
    const brow = this.poseOf(this.groups.brow);
    const lift = 2.5 * this.headGaze[1];
    aimBrow(this.browL, brow.browL, lift);
    aimBrow(this.browR, BROWS.sorryR, lift);
    const light = this.poseOf(this.groups.light);
    s.blush.target = light.blush;
    s.glow.target = this.glowCap ?? light.glow;
  }

  /** Moves a part's group to `mood`, with what that switch means for its springs. */
  toBody(mood: Mood): void {
    this.groups.body = mood;
    const heavy = POSES[mood].heavy;
    const spec: SpringSpec = heavy ? SPRINGS.heavy : SPRINGS.body;
    for (const spring of [this.s.lean, this.s.bodyX, this.s.bodyY]) spring.use(spec);
    this.s.squash.use(heavy ? SPRINGS.sink : SPRINGS.squash);
  }

  toCurl(mood: Mood): void {
    this.groups.curl = mood;
  }

  toEyes(mood: Mood): void {
    this.groups.eyes = mood;
    const smile = this.poseOf(mood).smile;
    if (smile !== this.smile.goal) this.routeTo(smile, this.now);
  }

  toBrow(mood: Mood, ms = 220): void {
    this.groups.brow = mood;
    const draw = this.browDrawFor(mood);
    if (draw !== this.browLDraw.goal) this.browLDraw.schedule(this.now, draw, ms, outQuart);
  }

  toLight(mood: Mood): void {
    this.groups.light = mood;
  }

  /** The eyes' rest moves to the mood's: a saccade if it's far, else a smooth follow. */
  toGaze(mood: Mood, how?: GazeWant["how"], ms?: number): void {
    const to = this.restGaze(mood);
    const far = Math.hypot(to[0] - this.motor.value[0], to[1] - this.motor.value[1]) >= 0.25;
    this.want("rest", { to, how: how ?? (far ? "jump" : "follow"), ms });
  }

  /**
   * Where the eyes go for something to look at, below Auni, so the look is seen and not only its
   * side to side: near Auni, a look's strength alone (gazeAt) moves the eyes under a pixel at
   * 64 px. Listening's caret is read with the eyes well down (at least 0.6), and waiting's card
   * (at least 0.8): the card docks under the answer the chat's mark stands by, and a look across
   * at it read as idle at 20 px. A thing idle was asked to look at (a gate's Copy) is looked at
   * squarely: its way at full strength, at least as far down as listening looks at the box it
   * sits over, and held (GAZE.held).
   */
  reading(target: Vec): Vec {
    if (target[1] <= 0) return target;
    if (this.mood === "idle") {
      const reach = Math.hypot(target[0], target[1]);
      return [
        clamp(target[0] / reach, -1, 1),
        clamp(target[1] / reach, POSES.listening.gaze[1], 0.9),
      ];
    }
    const least = READ_DOWN[this.mood];
    return least !== undefined ? [target[0], Math.max(target[1], least)] : target;
  }

  /**
   * Eyes held on a thing it was asked to look at (idle's gate, waiting's card: holdsLook), and
   * nothing else has them.
   */
  #holdingLook(): boolean {
    return (
      holdsLook(this.mood) &&
      this.groups.eyes === this.mood &&
      this.lookTarget !== null &&
      this.#applied.source === "lookAt"
    );
  }

  /** Where a mood's eyes rest: the thing it was asked to look at, or its own place. */
  restGaze(mood: Mood): Vec {
    if (mood === "listening" && this.lookTarget) return this.reading(this.lookTarget);
    if (mood === "idle" && this.lookTarget) return this.reading(this.lookTarget);
    if (mood === "working") return this.task === "do" ? POSES.working.gaze : READ_FROM;
    return this.poseOf(mood).gaze;
  }

  /**
   * The eyes toward the happy arc (1) or open (0), always through shut. A blink under way as the
   * route to happy starts is folded into it: the lids go on to shut from where the blink has them,
   * never open again first (shut, half, open, half, shut, arc read as a flutter).
   */
  routeTo(smile: number, at: number): void {
    if (smile >= 1) {
      const shut = at <= this.now ? 1 - this.habits.blinkOpen(at) : 0;
      if (shut > 0) {
        this.habits.cancelBlink();
        this.routeClose.snap(Math.max(this.routeClose.at(at), shut));
      }
      this.routeClose.schedule(at, 1, 70 * (1 - shut), inQuad);
      this.smile.schedule(at + 70, 1, 180, outBack(1.3));
    } else {
      this.smile.schedule(at, 0, 140, inOutSine);
      this.routeClose.schedule(at + 180, 0, 180, outCubic);
    }
  }

  /** A set of marks draws on from its inner ends, one after another. */
  marksOn(set: MarkSet, at: number, each = 150, stagger = 45): void {
    const level = marksAt(this.intensity * (set === "attention" ? this.patience : 1));
    MARKS[set].order.forEach((index, n) => {
      const mark = this.marks[set][index]!;
      const start = at + n * stagger;
      if (mark.to.goal > 0 && mark.from.goal === 0) {
        mark.to.schedule(start, level, each, outCubic);
        return;
      }
      mark.from.schedule(start, 0, 0);
      mark.drift.schedule(start, 0, 0);
      mark.to.schedule(start, 0, 0).schedule(start, level, each, outCubic);
    });
  }

  /** A set of marks leaves outward, drifting out as it goes. */
  marksOff(set: MarkSet, at: number, each = 110, stagger = 35): void {
    MARKS[set].order.forEach((index, n) => {
      const mark = this.marks[set][index]!;
      if (mark.to.goal === 0 && mark.to.value === 0) return;
      const start = at + n * stagger;
      mark.from.schedule(start, 1, each, inQuad);
      mark.drift.schedule(start, 6, each, inQuad);
      mark.from.schedule(start + each, 0, 0);
      mark.to.schedule(start + each, 0, 0);
      mark.drift.schedule(start + each, 0, 0);
    });
  }

  /** The marks leave and come back: "still waiting on you". */
  reping(set: MarkSet, at: number): void {
    this.marksOff(set, at, 100, 40);
    this.marksOn(set, at + 100 + 80, 150, 40);
  }

  /** Drives a spring along `keys` (ms from now; a first value of NaN starts where it is). */
  drive(spring: Spring, keys: readonly Key[], delay = 0): void {
    this.#drives = this.#drives.filter((drive) => drive.spring !== spring);
    this.#drives.push(new Drive(spring, this.now + delay, keys));
  }

  /** Kicks the curl so its tip swings about `degrees` (+ droops), spread over the chain. */
  kickCurl(degrees: number): void {
    this.curl.forEach((spring, index) => spring.kickBy(degrees * CURL_SHARE[index]!));
  }

  // ------------------------------------------------------------------------------------ acts

  /** Starts an act. Body reactions take turns: a new one waits if the current one is nearly done, else the current one fades out over 80 ms. */
  play(act: Act): void {
    const cooldown = COOLDOWNS[act.kind];
    const last = this.#lastStart.get(act.kind);
    if (cooldown !== undefined && last !== undefined && this.now - last < cooldown) return;
    let start = this.now;
    if (act.body) {
      const current = this.#acts.find(
        (run) => run.act.body && run.fadeFrom === null && run.start + run.act.length > this.now,
      );
      if (current) {
        const left = current.start + current.act.length - this.now;
        if (left < 150) start = this.now + left;
        else current.fadeFrom = this.now;
      }
    }
    this.#lastStart.set(act.kind, start);
    // No blink of its habit's during a body reaction (it is the performance), nor within 250 ms
    // of one that changes the eyes.
    const busy = start + Math.max(act.eyes ? 250 : 0, act.body ? act.length : 0);
    this.habits.eyesBusyUntil = Math.max(this.habits.eyesBusyUntil, busy);
    this.#acts.push({
      act,
      start,
      beat: 0,
      last: zero(),
      released: new Set(),
      fadeFrom: null,
      weight: 1,
    });
  }

  /** Whether an act of `kind` is under way. */
  playing(kind: string): boolean {
    return this.#acts.some(
      (run) =>
        run.act.kind === kind && run.start <= this.now && run.start + run.act.length > this.now,
    );
  }

  /** Folds an act's current offsets into the springs they ride, and lets them go. */
  letGo(self: Playing, keys: readonly OffsetKey[]): void {
    for (const key of keys) {
      if (self.released.has(key)) continue;
      this.#fold(key, self.last[key] * self.weight);
      self.released.add(key);
    }
  }

  #fold(key: OffsetKey, value: number): void {
    if (value === 0) return;
    const { s } = this;
    switch (key) {
      case "squash":
        s.squash.value += value;
        break;
      case "lean":
        s.lean.value += value;
        s.leanTop.value += value;
        break;
      case "bodyX":
      case "bodyY":
      case "faceX":
      case "faceY":
      case "roll":
      case "glow":
      case "blush":
        s[key].value += value;
        break;
      case "size":
        s.sizeL.value += value;
        s.sizeR.value += value;
        break;
      case "browY":
        for (const brow of [this.browL, this.browR])
          for (const index of [1, 3, 5]) brow[index]!.value += value;
        break;
      case "browCy":
        this.browL[3]!.value += value;
        this.browR[3]!.value += value;
        break;
      case "browInner":
        this.browL[5]!.value += value;
        this.browR[1]!.value += value;
        break;
      case "browP2":
        this.browL[5]!.value += value;
        break;
      default:
        // The rest are curves that end where they began.
        break;
    }
  }

  #runActs(now: number): void {
    zero(this.o);
    this.#acts = this.#acts.filter((run) => {
      const t = now - run.start;
      if (t < 0) return true;
      const beats = run.act.beats ?? [];
      while (run.beat < beats.length && beats[run.beat]![0] <= t) beats[run.beat++]![1](this, run);
      run.weight = run.fadeFrom === null ? 1 : clamp(1 - (now - run.fadeFrom) / 80);
      if (t >= run.act.length || run.weight <= 0) {
        // Whatever it still holds goes to the springs, so its end is never a jump.
        this.letGo(run, OFFSET_KEYS);
        return false;
      }
      zero(run.last);
      run.act.pose?.(t, run.last);
      for (const key of OFFSET_KEYS)
        if (!run.released.has(key)) this.o[key] += run.last[key] * run.weight;
      return true;
    });
    const gazing = this.#acts.find((run) => run.act.gaze && now >= run.start);
    if (gazing) this.want("reaction", gazing.act.gaze!(now - gazing.start));
    else if (!this.#hold.holding) this.want("reaction", null);
  }

  // ------------------------------------------------------------------------------------ gaze

  /** Asks for the eyes on behalf of `source`; null gives them up. */
  want(source: GazeSource, want: GazeWant | null): void {
    if (!want) {
      this.#wants.delete(source);
      return;
    }
    const previous = this.#wants.get(source);
    if (
      previous &&
      previous.want.how === want.how &&
      previous.want.ms === want.ms &&
      Math.abs(previous.want.to[0] - want.to[0]) < 0.004 &&
      Math.abs(previous.want.to[1] - want.to[1]) < 0.004
    )
      return;
    this.#wants.set(source, { want, seq: ++this.#seq });
  }

  wants(source: GazeSource): boolean {
    return this.#wants.has(source);
  }

  #gaze(now: number): void {
    const source = SOURCES.find((name) => this.#wants.has(name)) ?? null;
    const entry = source ? this.#wants.get(source)! : null;
    if (entry && (source !== this.#applied.source || entry.seq !== this.#applied.seq)) {
      // Eyes that come back to something (a glance over, the caret gone) jump back to it: a
      // still target is fixed with a saccade, and following is only for one that moves.
      const back = source !== this.#applied.source && entry.want.how === "follow";
      this.#applied = { source, seq: entry.seq };
      this.#look(now, back ? { ...entry.want, how: "return" } : entry.want);
    }
    this.motor.step(now, STEP);
    // The head and body follow: smoothly behind a pursuit, or on a saccade's lag.
    if (this.#following) {
      this.headGaze = this.motor.value;
      this.bodyGaze = this.motor.value;
    }
    while (this.#lag.length > 0 && this.#lag[0]!.at <= now) {
      const lag = this.#lag.shift()!;
      if (lag.head) this.headGaze = lag.to;
      else this.bodyGaze = lag.to;
    }
    // Micro-saccades while fixating: tiny jumps that keep a still eye alive.
    const awake = this.mood !== "asleep" && this.mood !== "away";
    if (
      this.detail.microSaccades &&
      awake &&
      now - this.motor.restingSince > 400 &&
      now >= this.#nextMicro
    ) {
      const angle = this.rng.next() * Math.PI * 2;
      const reach = this.rng.uniform(0.03, 0.07);
      this.#micro[0].schedule(now, Math.cos(angle) * reach, 40, outQuart);
      this.#micro[1].schedule(now, Math.sin(angle) * reach, 40, outQuart);
      this.#nextMicro = now + this.rng.range(500, 1400);
    }
  }

  #look(now: number, want: GazeWant): void {
    const from = this.motor.value;
    const distance = Math.hypot(want.to[0] - from[0], want.to[1] - from[1]);
    const how =
      want.how === "auto"
        ? distance >= 0.35
          ? "jump"
          : "follow"
        : want.how === "return"
          ? distance >= 0.05
            ? "jump"
            : "follow"
          : want.how;
    if (how === "follow") {
      this.motor.follow(want.to);
      this.#following = true;
      this.#lag = [];
      return;
    }
    this.#following = false;
    if (how === "jump") this.motor.jump(now, want.to, want.ms);
    else this.motor.drift(now, want.to, want.ms ?? 420);
    // A real move: the micro-saccade lets go, the head follows 40 ms on, the body 80.
    this.#micro[0].schedule(now, 0, 40, outQuart);
    this.#micro[1].schedule(now, 0, 40, outQuart);
    this.#nextMicro = now + 600;
    this.#lag = [
      { at: now + 40, head: true, to: want.to },
      { at: now + 80, head: false, to: want.to },
    ];
    if (how === "jump" && distance > 0.6 && this.rng.chance(0.4)) this.habits.blinkSoon();
  }

  // ------------------------------------------------------------------------------------ hold

  #full(): void {
    const hold = this.#hold;
    hold.fullAt = this.now;
    if (this.reduced) return;
    this.s.sizeL.velocity += 2.4;
    this.s.sizeR.velocity += 2.4;
    hold.ready.target = -3;
    this.habits.eyesBusyUntil = this.now + 250;
    this.play(glowPulse());
  }

  #holdTick(): void {
    const hold = this.#hold;
    hold.smooth.target = hold.holding ? hold.p : 0;
    hold.smooth.step(STEP);
    hold.ready.step(STEP);
    if (hold.holding) hold.light.set(hold.p);
    else hold.light.step(STEP);
    if (hold.holding && hold.pill) {
      const { left, top, width, height } = hold.pill;
      this.want("reaction", { to: gazeAt(left + hold.p * width, top + height / 2), how: "auto" });
    }
  }

  /**
   * The hold, as offsets over the mood (bible 8.1). Its posture comes in early, as the owner
   * commits (`outQuad` of the fill): by half it is leaning in, its face turned to the pill,
   * wide-eyed, brows up. Its light rises inside it with the fill itself, and a small Auni's glow
   * gathers late (the fill squared), so half and full are two pictures. Its foot stays where it
   * stands. `settled` is the pose a fill held still draws (reduced motion): the fill as it is,
   * with no spring behind it and no "ready" at full.
   */
  #holdLayer(settled = false): HoldLayer {
    const hold = this.#hold;
    const ps = Math.min(1, Math.max(0, settled ? hold.p : hold.smooth.value));
    const lean = outQuad(ps);
    const pill = hold.pill ?? { left: -60, top: this.size * 0.9, width: 120, height: 40 };
    const cx = pill.left + pill.width / 2;
    const cy = pill.top + pill.height / 2;
    const below = Math.abs(cx) < 0.2 * this.size;
    const side = below ? 0 : Math.sign(cx);
    const length = Math.hypot(cx, cy) || 1;
    // Its edge's glow is waiting's; a small Auni's rises past it as the fill nears full (lod.ts).
    const glow = hold.holding ? 0.55 : 0;
    const big = this.detail.hold;
    return {
      bodyY: (below ? 7 : 5) * lean + (settled ? 0 : hold.ready.value),
      squash: 0.02 * lean,
      // It leans toward the pill, the base planted and the crown leading.
      lean: big.tilt * HOLD_BASE_LEAN * lean * side,
      leanTop: big.tilt * lean * side,
      // The face turns on the head toward the pill, and down to it.
      faceX: big.face * lean * (cx / length),
      faceY: big.face * lean,
      size: big.eyes * lean,
      browY: -6 * lean,
      browCy: -3 * lean,
      curl: -8 * lean,
      stiff: 1 + 0.6 * lean,
      glow: glow + (hold.holding ? big.glow * ps * ps : 0),
      // The waiting marks draw back as the fill rises: by full, nothing is asked any more.
      retract: ps,
      breath: hold.holding
        ? hold.fullAt !== null && this.now - hold.fullAt > 1500
          ? 0.5
          : 1 - ps
        : 1,
      marksIn: 6 * lean,
    };
  }

  /** The hold is under way, or Allow is past 5% (no blinks then). */
  get holding(): number {
    return this.#hold.holding ? this.#hold.p : 0;
  }

  get holdHappened(): boolean {
    return this.#hold.happened;
  }

  // ------------------------------------------------------------------------------------ curl

  /** The body as drawn now: where it is and how it leans. */
  #bodyNow() {
    const layer = this.#holdLayer();
    const breath = this.habits.breath;
    return {
      x: this.s.bodyX.value + this.o.bodyX,
      y: this.s.bodyY.value + this.o.bodyY - breath.y * layer.breath + layer.bodyY,
      squash: this.s.squash.value + this.o.squash - breath.squash * layer.breath + layer.squash,
      lean: this.s.lean.value + this.o.lean + layer.lean,
      layer,
    };
  }

  #curlTick(): void {
    const body = this.#bodyNow();
    const prev = this.#prev;
    // The curl feels its root move: the body's offset, and the crown rising and falling with the
    // squash, through a soft root that takes up what is quicker than about 100 ms. So a deep
    // breath's tip trails the crown, while the jelly of an impact (a landing) stays in the body.
    this.#squashFelt += (body.squash - this.#squashFelt) * (STEP / 0.1);
    const rootY = body.y - CURL_ROOT_HEIGHT * this.#squashFelt;
    const vx = (body.x - prev.x) / STEP;
    const vy = (rootY - prev.y) / STEP;
    const vlean = (body.lean - prev.lean) / STEP;
    const dvx = vx - prev.vx;
    const dvy = vy - prev.vy - this.o.fall * STEP;
    const leanAccel = (vlean - prev.vlean) / STEP;
    this.#prev = { x: body.x, y: rootY, vx, vy, lean: body.lean, vlean };

    const pose = this.poseOf(this.groups.curl);
    const stiff = pose.curlStiff * body.layer.stiff * this.curlFall.at(this.now);
    if (stiff !== this.#curlStiff) {
      this.#curlStiff = stiff;
      this.curl.forEach((spring, index) =>
        spring.use([SPRINGS.curl1, SPRINGS.curl2, SPRINGS.curl3][index]!, stiff),
      );
    }
    // The curl rides the breath: it lifts a little as Auni breathes in (its springs make it trail).
    const breathing = -CURL_BREATH * this.habits.breath.squash * body.layer.breath;
    const swing = this.o.curl + this.habits.sway + body.layer.curl + breathing;
    // Inertia from the body's change in speed, and each segment lagging its parent's swing.
    const inertia = -0.06 * dvy - 0.05 * dvx;
    let parentAccel = leanAccel;
    const sorry = this.groups.curl === "sorry";
    const letdown = this.s.letdown.value;
    this.curl.forEach((spring, index) => {
      spring.target =
        pose.curl[index]! +
        swing * CURL_SHARE[index]! +
        (sorry ? sorryDroop(this.size, index) : 0) +
        LETDOWN.curl[index]! * letdown;
      spring.velocity += inertia;
      const before = spring.velocity;
      spring.step(STEP, clamp(-0.6 * parentAccel, -20000, 20000));
      parentAccel = (spring.velocity - before) / STEP;
      this.#curlVelocity[index] = spring.velocity;
    });
  }

  // ------------------------------------------------------------------------------------ the pose

  /**
   * Every spring at its target: the mood, settled. Its curves (the eyes' route, the brows' and
   * the marks' drawing) go to the mood's own values, or with `onward`, to wherever they were
   * already headed: a skip ahead keeps what the choreography has under way (glad's marks drawing
   * off at +1400 stay off).
   */
  settle(onward = false): void {
    this.#aim();
    for (const spring of Object.values(this.s)) spring.at(spring.target);
    for (const spring of [...this.browL, ...this.browR]) spring.at(spring.target);
    const pose = this.poseOf(this.mood);
    const sorry = this.mood === "sorry";
    const letdown = this.s.letdown.value;
    this.curl.forEach((spring, index) =>
      spring.at(
        pose.curl[index]! +
          (sorry ? sorryDroop(this.size, index) : 0) +
          LETDOWN.curl[index]! * letdown,
      ),
    );
    const curves: [Tween, number][] = [
      [this.smile, pose.smile],
      [this.routeClose, pose.smile],
      [this.browLDraw, this.browDrawFor(this.mood)],
      [this.browRDraw, pose.browRDraw],
      ...(["attention", "joy"] as const).flatMap((set) =>
        this.marks[set].flatMap((mark): [Tween, number][] => [
          [mark.from, 0],
          [mark.drift, 0],
          [mark.to, pose.marks === set ? marksAt(this.intensity) : 0],
        ]),
      ),
    ];
    for (const [curve, value] of curves) curve.snap(onward ? curve.goal : value);
    this.#micro[0].snap(0);
    this.#micro[1].snap(0);
    const rest = this.restGaze(this.mood);
    this.motor.place(rest);
    this.headGaze = rest;
    this.bodyGaze = rest;
    this.want("rest", { to: rest, how: "follow" });
    this.#squashFelt = this.s.squash.value;
    this.#prev = {
      x: 0,
      y: this.s.bodyY.value - CURL_ROOT_HEIGHT * this.#squashFelt,
      vx: 0,
      vy: 0,
      lean: this.s.lean.value,
      vlean: 0,
    };
  }

  /** Straight into `mood`, unseen (a tab hidden a long while). */
  snapTo(mood: Mood): void {
    this.mood = mood;
    this.since = this.now;
    this.#cues = this.#cues.filter((cue) => !cue.mood);
    this.#rest();
  }

  /** Settled in the mood it is in, every part there, no act playing, its habits begun afresh. */
  #rest(onward = false): void {
    const mood = this.mood;
    this.#acts = [];
    this.#drives = [];
    this.#lag = [];
    for (const group of Object.keys(this.groups) as Group[]) this.groups[group] = mood;
    this.toBody(mood);
    this.want("script", null);
    this.want("glance", null);
    this.want("reaction", null);
    this.settle(onward);
    this.habits.start(mood, this.now);
  }

  /** This frame of Auni. */
  pose(): Pose {
    if (this.reduced) return this.#stillPose();
    const { s, o, now } = this;
    const body = this.#bodyNow();
    const layer = body.layer;
    const breath = this.habits.breath;
    const squash = body.squash;
    const blink = this.habits.blinkOpen(now);
    const routeClose = this.routeClose.at(now);
    const smile = this.smile.at(now);
    const open = clamp(s.open.value) * blink * (1 - routeClose);
    const eye = (index: 0 | 1) => ({
      dx: index === 0 ? s.eyeLx.value : s.eyeRx.value,
      dy: index === 0 ? s.eyeLy.value : s.eyeRy.value,
      size: (index === 0 ? s.sizeL.value : s.sizeR.value) + o.size + layer.size,
      width: index === 0 ? s.widthL.value : s.widthR.value,
      close: 1 - clamp(open * (1 - o.close) * (index === 1 ? 1 - o.closeR : 1)),
      smile: Math.max(0, smile + (index === 0 ? o.smileL : o.smileR)),
      squint: clamp(s.squint.value + o.squint + (index === 0 ? o.squintL : 0)),
      sag: s.sag.value + o.sag,
    });
    const brow = (springs: Spring[], draw: number, left: boolean): BrowPose => {
      const v = springs.map((spring) => spring.value);
      const y = o.browY + layer.browY;
      return {
        p0: [v[0]!, v[1]! + y + (left ? 0 : o.browInner)],
        c: [v[2]!, v[3]! + y + o.browCy + layer.browCy],
        p2: [v[4]!, v[5]! + y + (left ? o.browInner + o.browP2 : 0)],
        w: v[6]!,
        peak: v[7]!,
        draw,
        thick: 1 + o.browThick,
      };
    };
    const chain = this.curl.map((spring, index) =>
      soft(spring.value, -CURL_LIMITS[index]!, CURL_LIMITS[index]!),
    );
    const total = chain[0]! + chain[1]! + chain[2]!;
    const fit = total === 0 ? 1 : soft(total, CURL_TOTAL[0], CURL_TOTAL[1]) / total;
    const kept = 1 - layer.retract;
    const marks = (set: MarkSet) =>
      this.marks[set].map((mark) => ({
        from: mark.from.at(now),
        to: mark.to.at(now) * (set === "attention" ? kept : 1),
        drift: mark.drift.at(now),
      }));
    const micro = [this.#micro[0].at(now), this.#micro[1].at(now)];
    const faceSpeed = Math.abs(s.faceX.velocity) + Math.abs(s.faceY.velocity);
    return {
      squash,
      lean: body.lean,
      leanTop: s.leanTop.value + o.lean + layer.leanTop,
      bodyX: body.x,
      bodyY: body.y,
      air: Math.max(0, -o.bodyY),
      faceX: s.faceX.value + o.faceX + layer.faceX,
      faceY: s.faceY.value + o.faceY + layer.faceY,
      roll: s.roll.value + o.roll,
      gaze: [this.motor.value[0] + micro[0]!, this.motor.value[1] + micro[1]!],
      eyes: [eye(0), eye(1)],
      browL: brow(this.browL, this.browLDraw.at(now), true),
      browR: brow(this.browR, this.browRDraw.at(now), false),
      curl: [chain[0]! * fit, chain[1]! * fit, chain[2]! * fit],
      blush: s.blush.value + o.blush,
      glow: Math.max(0, Math.max(s.glow.value + o.glow + breath.glow, layer.glow)),
      light: clamp(this.#hold.light.value),
      marks: { attention: marks("attention"), joy: marks("joy") },
      marksIn: layer.marksIn,
      still: faceSpeed < 0.5 && !this.motor.moving(now),
    };
  }

  /**
   * Where a still Auni looks (reduced motion, bible 11): idle at a thing it was asked to look at
   * (a gate's way on), held, as part of its pose; waiting at the card it was asked to look at
   * (its rest gaze, bible 3.1), settled, and aimed again only when that moves a saccade's worth
   * (0.25), so it never follows a scroll. The caret, which moves with every key, is never
   * followed; any other mood rests where its own pose looks.
   */
  #stillLook(): Vec | undefined {
    if (this.mood === "idle") {
      this.#looked = null;
      return this.lookTarget ? this.restGaze("idle") : undefined;
    }
    const target =
      this.mood === "waiting" && this.lookTarget ? this.reading(this.lookTarget) : null;
    const was = this.#looked;
    if (!target) this.#looked = null;
    else if (!was || Math.hypot(target[0] - was[0], target[1] - was[1]) >= 0.25)
      this.#looked = target;
    return this.#looked ?? undefined;
  }

  /**
   * The settled pose (reduced motion, bible 11): the mood, a letdown it keeps, and while the
   * owner holds, the hold's pose at the fill as it is, so a still Auni leans in as far as the
   * finger has filled the pill.
   */
  #stillPose(): Pose {
    const pose = settledPose(this.mood, this.intensity, this.size, {
      look: this.#stillLook(),
      letdown: this.s.letdown.target,
    });
    const hold = this.#hold;
    return hold.holding ? held(pose, this.#holdLayer(true), hold.p) : pose;
  }

  /**
   * What to draw, back to front: one pose, or under reduced motion, while a mood changes, the old
   * pose fading out under the new one fading in (200 ms).
   */
  layers(): readonly { readonly pose: Pose; readonly opacity: number }[] {
    const pose = this.pose();
    if (!this.reduced || !this.#fade) return [{ pose, opacity: 1 }];
    const t = clamp((this.now - this.#fade.start) / 200);
    if (t >= 1) {
      this.#fade = null;
      return [{ pose, opacity: 1 }];
    }
    return [
      { pose: this.#fade.from, opacity: 1 - t * t },
      { pose, opacity: t },
    ];
  }
}

const HABIT_DOZES = (mood: Mood) => mood === "idle" || mood === "content";

/** Degrees the curl lifts per unit of a breath's stretch: about a degree on an idle breath. */
const CURL_BREATH = 90;

/** How far down the eyes go, at least, for something below Auni it looks at (`reading`). */
const READ_DOWN: Partial<Record<Mood, number>> = { listening: 0.6, waiting: 0.8 };

/** How far the base leans toward the pill, × the crown's: it stays planted while the crown leads. */
const HOLD_BASE_LEAN = 1.5 / 3.5;

/** The hold's offsets over the mood (bible 8.1), each a channel's units. */
interface HoldLayer {
  readonly bodyY: number;
  readonly squash: number;
  readonly lean: number;
  readonly leanTop: number;
  readonly faceX: number;
  readonly faceY: number;
  /** Added to each eye's size. */
  readonly size: number;
  readonly browY: number;
  readonly browCy: number;
  /** Degrees, shared over the curl's joints (CURL_SHARE). */
  readonly curl: number;
  /** × the curl's stiffness. */
  readonly stiff: number;
  readonly glow: number;
  /** How much of the waiting marks the fill has taken back, 0..1. */
  readonly retract: number;
  /** × the breath. */
  readonly breath: number;
  readonly marksIn: number;
}

/** A settled pose wearing the hold's layer: leaned in as far as the fill, its light at the fill. */
function held(pose: Pose, layer: HoldLayer, light: number): Pose {
  const raised = (brow: BrowPose): BrowPose => ({
    ...brow,
    p0: [brow.p0[0], brow.p0[1] + layer.browY],
    c: [brow.c[0], brow.c[1] + layer.browY + layer.browCy],
    p2: [brow.p2[0], brow.p2[1] + layer.browY],
  });
  const [left, right] = pose.eyes;
  return {
    ...pose,
    squash: pose.squash + layer.squash,
    lean: pose.lean + layer.lean,
    leanTop: pose.leanTop + layer.leanTop,
    bodyY: pose.bodyY + layer.bodyY,
    faceX: pose.faceX + layer.faceX,
    faceY: pose.faceY + layer.faceY,
    eyes: [
      { ...left, size: left.size + layer.size },
      { ...right, size: right.size + layer.size },
    ],
    browL: raised(pose.browL),
    browR: raised(pose.browR),
    curl: [
      pose.curl[0] + layer.curl * CURL_SHARE[0],
      pose.curl[1] + layer.curl * CURL_SHARE[1],
      pose.curl[2] + layer.curl * CURL_SHARE[2],
    ],
    glow: Math.max(pose.glow, layer.glow),
    light,
    marks: {
      ...pose.marks,
      attention: pose.marks.attention.map((mark) => ({
        ...mark,
        to: mark.to * (1 - layer.retract),
      })),
    },
    marksIn: layer.marksIn,
  };
}

/** How far the curl's root sits above the foot, the squash's pivot (units). */
const CURL_ROOT_HEIGHT = FOOT[1] - CURL_JOINTS[0][1];

/** How soon a reaction may play again (ms), and the calm cap on hops. */
const COOLDOWNS: Partial<Record<string, number>> = {
  nod: 700,
  perk: 1200,
  flinch: 1500,
  hop: 4000,
};
