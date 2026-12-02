import type { Character } from "./character.ts";
import {
  clamp,
  curve,
  inOutSine,
  inQuad,
  outCubic,
  outQuad,
  smoothstep,
  type Vec,
} from "./math.ts";
import { HABITS, POSES, type BlinkHabit, type Mood, type Range } from "./moods.ts";
import { act } from "./reactions.ts";
import { Tween } from "./timeline.ts";

interface Blink {
  /** Its own habit's (a blink due, a double, a long saccade's), not one a performance asked for. */
  readonly own: boolean;
  readonly start: number;
  readonly close: number;
  readonly closed: number;
  readonly open: number;
  /** How open the eyes are as it starts to open (0 but for a blink turned back). */
  readonly from?: number;
}

interface Breath {
  readonly start: number;
  readonly length: number;
  readonly depth: number;
  /** Its shares breathing in and out; what is left of it is still. */
  readonly split: readonly [inhale: number, exhale: number];
}

/** A mood's own loop: what its eyes and body do by themselves while it lasts. */
interface Script {
  tick(now: number): void;
}

const seconds = (auni: Character, [min, max]: Range) => auni.rng.range(min, max) * 1000;
const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Auni's habits (the motion bible, section 4): blinks, breaths, glances, the curl's sway,
 * fidgets, each mood's own loop, and dozing off. One per Auni, on its clock and its random
 * source, so nothing repeats and a recording repeats exactly.
 */
export class Behaviours {
  readonly #auni: Character;
  /** The mood whose habits are running (it changes a while after the mood does). */
  mood: Mood;
  #running = false;

  /** No scheduled blink before this (an eye reaction just played). */
  eyesBusyUntil = 0;
  /**
   * No blink of Auni's own before this: a mood change is the eyes' to act, so none of its habits
   * (a blink due, a double's second, a long saccade's) lands in the first 600 ms of one. A
   * transition that lists a blink plays it itself.
   */
  #quietUntil = 0;
  /** When the last blink began. */
  lastBlink = -Infinity;
  #blink: Blink | null = null;
  #after: number[] = [];
  #nextBlink = Infinity;
  #lastInterval = 0;
  #interval = 1;

  #breath: Breath;
  #breaths = 0;
  #nextDeeper = 7;
  /** Whether the last breath was from the short half of the range. */
  #lastShort: boolean | null = null;
  #deepen: { from: number; count: number } | null = null;
  /** This step's breath: how much it stretches the body and lifts it, and lights the glow. */
  breath = { squash: 0, y: 0, glow: 0 };

  #swayAt = 0;
  readonly #swayAmount = new Tween(0);
  /** Degrees the curl's rest sways by now. */
  sway = 0;

  #nextGlance = Infinity;
  /** The glance due now already waited once for a pause between breaths. */
  #glanceWaited = false;
  #glanceBack: number | null = null;
  #lastGlance: Vec = [0, 0];
  #lastNotice = -Infinity;
  #noticeUntil = 0;
  #nextFidget = Infinity;
  #lastFidget = "";

  drowsy = false;
  /** It fell asleep by itself, so the owner's return wakes it. */
  dozed = false;
  /** Asleep, it settles further now and then (up to two). */
  readonly slump = new Tween(0);
  #script: Script | null = null;

  constructor(auni: Character) {
    this.#auni = auni;
    this.mood = auni.mood;
    this.#breath = this.#nextBreath(0);
  }

  /** The mood's habits begin (a transition's t600); its first blink no sooner than 200 ms on. */
  start(mood: Mood, now: number): void {
    const auni = this.#auni;
    const was = this.mood;
    this.mood = mood;
    this.#running = true;
    const habit = HABITS[mood];
    this.#nextBlink = habit.blink
      ? now + Math.max(200, seconds(auni, habit.blink.every) * 0.6)
      : Infinity;
    this.#nextGlance = habit.glances ? now + seconds(auni, habit.glances) : Infinity;
    this.#nextFidget = habit.fidgets ? now + auni.rng.range(14_000, 30_000) : Infinity;
    this.#swayAmount.schedule(now, habit.sway ? habit.sway.degrees : 0, 600, inOutSine);
    if (mood === "asleep" && was !== "asleep")
      this.#deepen = { from: this.#breath.depth, count: 0 };
    if (mood !== "asleep") this.slump.schedule(now, 0, 600, inOutSine);
    if (mood !== "idle" && mood !== "content") this.drowsy = false;
    this.#script = auni.reduced ? null : script(auni, mood, now);
  }

  /** The mood is changing: its loops stop where they are until the next mood's begin. */
  stop(): void {
    this.#running = false;
    this.#script = null;
    this.#nextBlink = Infinity;
    this.#nextGlance = Infinity;
    this.#glanceBack = null;
    this.#nextFidget = Infinity;
  }

  /** The mood is changing at `now`: no blink of Auni's own until 600 ms on. */
  moodChanged(now: number): void {
    this.#quietUntil = now + 600;
    this.#after = [];
    // A blink of its own still closing turns back and opens: the eyes are the new mood's.
    const blink = this.#blink;
    if (blink?.own && now - blink.start < blink.close) {
      const from = this.blinkOpen(now);
      this.#blink = {
        own: true,
        start: now,
        close: 0,
        closed: 0,
        open: 60 + 60 * (1 - from),
        from,
      };
    }
  }

  /** The blink under way, if any, stops here (the eyes are taken on from where they are). */
  cancelBlink(): void {
    this.#blink = null;
    this.#after = [];
  }

  /** The owner is here: no dozing, and a doze ends. */
  noticed(): void {
    this.drowsy = false;
    if (this.dozed && this.#auni.mood === "asleep") this.#auni.wake();
  }

  /** The caret moved while listening: a line jump may blink, a pause may nod. */
  caretMoved(from: Vec, to: Vec): void {
    if (this.#script instanceof Listening) this.#script.typed(from, to);
  }

  /** Blink soon, if nothing stops it (a long saccade, a page read). */
  blinkSoon(): void {
    if (this.#blocked(this.#auni.now)) return;
    this.blink(undefined, true);
  }

  /** Blinks now. */
  blink(shape?: Partial<Omit<Blink, "start" | "own">>, own = false): void {
    const now = this.#auni.now;
    if (
      this.#blink &&
      now < this.#blink.start + this.#blink.close + this.#blink.closed + this.#blink.open
    )
      return;
    const habit = HABITS[this.mood].blink;
    const slow = habit?.slow;
    const long = habit?.long && this.#auni.rng.chance(habit.long.chance) ? habit.long : null;
    this.lastBlink = now;
    this.#blink = {
      own,
      start: now,
      close: shape?.close ?? slow?.close ?? 65,
      closed: shape?.closed ?? slow?.closed ?? long?.closed ?? 35,
      open: shape?.open ?? slow?.open ?? long?.open ?? (this.drowsy ? 200 : 120),
    };
    // Follow-through: the brows dip and the face nods a hair as the lids come down.
    for (const brow of [this.#auni.browL, this.#auni.browR])
      for (const index of [1, 3, 5]) brow[index]!.kickBy(1.5);
    this.#auni.s.faceY.kickBy(1);
  }

  /** A blink of its own habit's is under way (not one a transition or a reaction asked for). */
  blinkingOfItsOwn(now: number): boolean {
    return this.#blink !== null && this.#blink.own && this.blinkOpen(now) < 1;
  }

  /** How open a blink leaves the eyes now, 1 to 0 and back: a curve, so a lid never overshoots. */
  blinkOpen(now: number): number {
    const blink = this.#blink;
    if (!blink) return 1;
    const t = now - blink.start;
    if (t < 0) return 1;
    if (t < blink.close) return 1 - inQuad(t / blink.close);
    if (t < blink.close + blink.closed) return 0;
    if (t < blink.close + blink.closed + blink.open) {
      const from = blink.from ?? 0;
      return from + (1 - from) * outCubic((t - blink.close - blink.closed) / blink.open);
    }
    return 1;
  }

  /** A working page's line returned: a blink due soon comes now, with it. */
  lineReturned(): void {
    const now = this.#auni.now;
    if (this.#nextBlink - now < 0.3 * this.#interval && !this.#blocked(now)) {
      this.blink(undefined, true);
      this.#scheduleBlink(now);
    }
  }

  #blocked(now: number): boolean {
    const auni = this.#auni;
    const habit = HABITS[this.mood].blink;
    return (
      !habit ||
      now < this.eyesBusyUntil ||
      now < this.#quietUntil ||
      auni.holding > 0.05 ||
      auni.smile.at(now) > 0.5 ||
      auni.routeClose.at(now) > 0.5 ||
      auni.s.open.target < 0.2
    );
  }

  #scheduleBlink(now: number): void {
    const habit = HABITS[this.mood].blink;
    if (!habit) {
      this.#nextBlink = Infinity;
      return;
    }
    // No two intervals in a row alike (within 100 ms): that is what makes blinking look mechanical.
    let interval = seconds(this.#auni, habit.every);
    for (let tries = 0; tries < 4 && Math.abs(interval - this.#lastInterval) < 100; tries++)
      interval = seconds(this.#auni, habit.every);
    this.#lastInterval = interval;
    this.#interval = interval;
    this.#nextBlink = now + interval;
  }

  #blinkTick(now: number, habit: BlinkHabit | null): void {
    const blink = this.#blink;
    const end = blink ? blink.start + blink.close + blink.closed + blink.open : -Infinity;
    if (blink && now >= end) this.#blink = null;
    if (!this.#blink && this.#after.length > 0 && this.#after[0]! <= now) {
      this.#after.shift();
      if (!this.#blocked(now)) this.blink(undefined, true);
    }
    if (!habit || now < this.#nextBlink) return;
    if (this.#blocked(now)) {
      this.#nextBlink = now + 300;
      return;
    }
    this.blink(undefined, true);
    const rng = this.#auni.rng;
    const first = this.#blink!;
    const done = first.start + first.close + first.closed + first.open;
    if (rng.chance(habit.double)) {
      const second = done + rng.uniform(120, 160);
      this.#after.push(second);
      if (habit.triple && rng.chance(habit.triple / habit.double))
        this.#after.push(second + 220 + rng.uniform(120, 160));
    }
    // The next one counts from the last blink of this one's group, the gap the owner sees.
    this.#scheduleBlink(this.#after.at(-1) ?? now);
  }

  #nextBreath(now: number): Breath {
    const auni = this.#auni;
    const rng = auni.rng;
    const habit = HABITS[this.mood].breath;
    // Its length: three times in four it answers the last one, a long breath after a short one
    // and a short after a long (from the far 45% of the range), so any few seconds show both;
    // otherwise drawn evenly. Its depth is drawn on its own, ±30%: a long breath may be shallow.
    const [low, high] = habit.length;
    const answer = this.#lastShort !== null && rng.chance(3 / 4);
    const u = answer ? (this.#lastShort ? rng.uniform(0.55, 1) : rng.uniform(0, 0.45)) : rng.next();
    this.#lastShort = u < 0.5;
    let length = (low + (high - low) * u) * 1000;
    let depth = habit.depth * rng.uniform(0.7, 1.3);
    // Each breath its own shape: in a little longer or shorter, out the same, the rest between.
    const inhale = habit.split[0] + rng.uniform(-0.04, 0.04);
    const exhale = habit.split[1] + rng.uniform(-0.03, 0.03);
    if (this.drowsy) length = auni.rng.range(4.4, 5) * 1000;
    this.#breaths += 1;
    if (habit.deeper && this.#breaths >= this.#nextDeeper) {
      depth *= habit.deeper.depth;
      length *= habit.deeper.length;
      this.#breaths = 0;
      this.#nextDeeper = Math.round(auni.rng.uniform(habit.deeper.every[0], habit.deeper.every[1]));
    }
    if (this.#deepen) {
      // Falling asleep, breathing deepens over three breaths.
      this.#deepen.count += 1;
      depth = this.#deepen.from + (depth - this.#deepen.from) * Math.min(1, this.#deepen.count / 3);
      if (this.#deepen.count >= 3) this.#deepen = null;
    }
    // Now and then it stays still a moment after breathing out: after a long breath only (twice
    // as often), so a short breath stays short and the two stay apart.
    const still =
      u >= 0.5 && rng.chance(2 * habit.still.chance)
        ? rng.uniform(habit.still.length[0], habit.still.length[1]) * 1000
        : 0;
    const active = length;
    length += still;
    return {
      start: now,
      length,
      depth: depth * this.#deeperNext,
      split: [(inhale * active) / length, (exhale * active) / length],
    };
  }

  #deeperNext = 1;

  /** When the breath under way has gone out, and the pause after it begins (now, if it has). */
  #pauseAt(now: number): number {
    const breath = this.#breath;
    const out = breath.start + (breath.split[0] + breath.split[1]) * breath.length;
    return Math.max(now, out);
  }

  /** How long the breath under way takes (ms). */
  get breathLength(): number {
    return this.#breath.length;
  }

  /** The next breath is a deeper one (asleep's occasional sigh of sleep). */
  deeperBreath(): void {
    this.#deeperNext = 1.6;
  }

  #breathTick(now: number): void {
    let breath = this.#breath;
    if (now - breath.start >= breath.length) {
      breath = this.#breath = this.#nextBreath(now);
      this.#deeperNext = 1;
    }
    const t = now - breath.start;
    const [inhale, exhale] = breath.split;
    const inEnd = inhale * breath.length;
    const outEnd = (inhale + exhale) * breath.length;
    const b =
      t < inEnd
        ? inOutSine(t / inEnd)
        : t < outEnd
          ? 1 - smoothstep(0, 1, (t - inEnd) / (outEnd - inEnd))
          : 0;
    const scale = this.#auni.detail.breathing;
    const amount = breath.depth * b * scale;
    this.breath = {
      squash: amount,
      y: 110 * amount,
      glow: this.#auni.s.glow.value > 0.3 ? 0.04 * b : 0,
    };
  }

  #swayTick(now: number): void {
    const habit = HABITS[this.mood].sway;
    this.#swayAt += 1 / 240 / (habit?.period ?? 6.5);
    this.sway =
      this.#swayAmount.at(now) * this.#auni.detail.sway * this.#auni.noise.at(this.#swayAt);
  }

  #glanceTick(now: number): void {
    const auni = this.#auni;
    const habit = HABITS[this.mood].glances;
    const busy = auni.lookTarget !== null || auni.wants("pointer");
    if (this.#glanceBack !== null && now >= this.#glanceBack) {
      this.#glanceBack = null;
      auni.want("glance", null);
    }
    if (!habit || now < this.#nextGlance) return;
    // Often a glance due mid-breath waits for the pause after it: eyes that move between
    // breaths, as well as during them.
    const pause = this.#pauseAt(now);
    if (!this.#glanceWaited && pause > now && auni.rng.chance(0.6)) {
      this.#glanceWaited = true;
      this.#nextGlance = pause + auni.rng.uniform(40, 200);
      return;
    }
    this.#glanceWaited = false;
    this.#nextGlance = now + seconds(auni, habit);
    if (busy || this.drowsy) return;
    const rng = auni.rng;
    const kind = rng.pick([
      ["small", 0.55],
      ["side", 0.3],
      ["up", 0.15],
    ] as const);
    const rest = auni.restGaze(this.mood);
    let to: Vec;
    let hold: number | null = null;
    if (kind === "small") {
      const angle = rng.next() * Math.PI * 2;
      const reach = rng.uniform(0.15, 0.35);
      to = [rest[0] + Math.cos(angle) * reach, rest[1] + Math.sin(angle) * reach * 0.7];
    } else if (kind === "side") {
      // Never the same side twice running.
      const side = this.#lastGlance[0] > 0.3 ? -1 : this.#lastGlance[0] < -0.3 ? 1 : rng.sign();
      to = [side * rng.uniform(0.5, 0.8), rest[1] + rng.uniform(-0.1, 0.15)];
      // Most looks over are short, now and then a longer one (the bible's u^1.5).
      hold = rng.range(300, 1400);
    } else {
      to = [rest[0] + rng.uniform(-0.25, 0.25), -0.5];
      hold = rng.range(350, 900);
    }
    if (distance(to, this.#lastGlance) < 0.1) to = [to[0] + 0.15, to[1]];
    this.#lastGlance = to;
    // A glance is a look at something still: a saccade there (and back), however small.
    auni.want("glance", { to, how: "jump" });
    this.#glanceBack = hold === null ? null : now + hold;
  }

  /** The pointer, the caret, and noticing someone close by. */
  #attentionTick(now: number): void {
    const auni = this.#auni;
    const pointer = auni.pointerAt;
    const awake = auni.mood !== "asleep" && auni.mood !== "away";
    auni.want(
      "lookAt",
      auni.lookTarget && awake ? { to: auni.reading(auni.lookTarget), how: "auto" } : null,
    );
    auni.want(
      "pointer",
      auni.follows && pointer && awake && now - pointer.moved < 2500
        ? { to: pointer.gaze, how: "auto" }
        : null,
    );
    if (now >= this.#noticeUntil) auni.want("notice", null);
    if (
      pointer &&
      awake &&
      !auni.follows &&
      now - this.#lastNotice > 8000 &&
      now - pointer.moved < 100 &&
      Math.hypot(pointer.px[0], pointer.px[1]) < 1.5 * auni.size
    ) {
      this.#lastNotice = now;
      this.#noticeUntil = now + auni.rng.uniform(500, 700);
      auni.want("notice", { to: pointer.gaze, how: "jump" });
    }
  }

  #fidgetTick(now: number): void {
    const auni = this.#auni;
    if (now < this.#nextFidget) return;
    this.#nextFidget = now + auni.rng.range(14_000, 30_000);
    const choices = (
      [
        ["shift", 0.4],
        ["brow", 0.25],
        ["blink", 0.2],
        ["flick", 0.15],
      ] as const
    ).filter(([kind]) => kind !== this.#lastFidget);
    const kind = auni.rng.pick(choices);
    this.#lastFidget = kind;
    if (kind === "shift") {
      const side = auni.rng.sign() * 0.8;
      auni.play(
        act("shift", 720, (t, o) => {
          const k = curve(
            [
              [0, 0],
              [220, 1, outQuad],
              [720, 0, inOutSine],
            ],
            t,
          );
          o.squash = 0.015 * k;
          o.lean = side * k;
        }),
      );
    } else if (kind === "brow") {
      auni.play(
        act(
          "browTwitch",
          700,
          (t, o) =>
            (o.browY =
              -4 *
              curve(
                [
                  [0, 0],
                  [120, 1, outQuad],
                  [400, 1],
                  [700, 0, inOutSine],
                ],
                t,
              )),
        ),
      );
    } else if (kind === "blink") {
      if (!this.#blocked(now)) this.blink({ close: 110, closed: 90, open: 220 }, true);
    } else auni.kickCurl(-5);
  }

  #dozeTick(now: number): void {
    const auni = this.#auni;
    const quiet = now - auni.lastInput;
    if (auni.mood === "listening" && quiet > 120_000) auni.setMood("idle");
    if (!HABITS[auni.mood].dozes || !HABITS[this.mood].dozes) return;
    if (quiet > 90_000 && !this.drowsy) this.drowsy = true;
    if (quiet > 120_000) {
      this.dozed = true;
      this.drowsy = false;
      auni.setMood("asleep");
    }
  }

  /** One step of every habit. */
  tick(now: number): void {
    const habit = HABITS[this.mood];
    this.#blinkTick(now, this.#running ? habit.blink : null);
    this.#breathTick(now);
    this.#swayTick(now);
    this.slump.at(now);
    this.#attentionTick(now);
    if (!this.#running) return;
    this.#glanceTick(now);
    if (habit.fidgets) this.#fidgetTick(now);
    this.#script?.tick(now);
    this.#dozeTick(now);
  }

  /** Under reduced motion only the timers run: dozing, and waking. */
  tickReduced(now: number): void {
    this.#dozeTick(now);
  }
}

/** The loop a mood runs by itself, if it has one. */
function script(auni: Character, mood: Mood, now: number): Script | null {
  switch (mood) {
    case "listening":
      return new Listening(auni, now);
    case "thinking":
      return new Ponder(auni, now);
    case "working":
      // Under 32 px a doing Auni's small looks don't show (no micro-saccades): it reads in lines.
      return auni.task === "do" && auni.detail.microSaccades
        ? new Doing(auni, now)
        : new Reading(auni, now);
    case "waiting":
      return new Waiting(auni, now);
    case "sorry":
      return new Sorry(auni, now);
    case "asleep":
      return new Sleeping(auni, now);
    case "away":
      return new Away(auni, now);
    default:
      return null;
  }
}

/** Listening: a nod now and then when typing pauses, a blink on a line jump. */
class Listening implements Script {
  readonly #auni: Character;
  #typedAt: number;
  #pause: number;
  #nodded = true;
  #lastNod = -Infinity;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#typedAt = now;
    this.#pause = auni.rng.uniform(700, 1200);
  }

  typed(from: Vec, to: Vec): void {
    const auni = this.#auni;
    if (distance(from, to) >= 0.35 && auni.rng.chance(0.35)) auni.habits.blinkSoon();
    this.#typedAt = auni.now;
    this.#nodded = false;
    this.#pause = auni.rng.uniform(700, 1200);
  }

  tick(now: number): void {
    if (this.#nodded || now - this.#typedAt < this.#pause) return;
    this.#nodded = true;
    if (now - this.#lastNod > 4000 && this.#auni.rng.chance(0.3)) {
      this.#lastNod = now;
      this.#auni.react("nod", 0.3);
    }
  }
}

/** Where a thinking Auni's eyes wander: always up and to the left, so it reads at 24 px. */
const PONDER: readonly Vec[] = [
  [-0.5, -0.58],
  [-0.4, -0.75],
  [-0.7, -0.55],
  [-0.6, -0.7],
];

/** Thinking: the eyes wander slow and high, the brow knits, a "hmm" tilt. */
class Ponder implements Script {
  readonly #auni: Character;
  #next: number;
  #last = 0;
  #knit: number;
  #hmm: number;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#next = now + auni.rng.range(1600, 3200);
    this.#knit = now + auni.rng.range(2500, 5000);
    // The first "hmm" comes soon, so a short think shows it.
    this.#hmm = now + auni.rng.range(1800, 3600);
    auni.want("script", { to: auni.motor.target, how: "follow" });
  }

  tick(now: number): void {
    const auni = this.#auni;
    const rng = auni.rng;
    if (now >= this.#next) {
      this.#next = now + rng.range(1600, 3200);
      let index = Math.floor(rng.next() * PONDER.length);
      if (index === this.#last) index = (index + 1) % PONDER.length;
      this.#last = index;
      const point = PONDER[index]!;
      const to: Vec = [point[0] + rng.uniform(-0.05, 0.05), point[1] + rng.uniform(-0.05, 0.05)];
      auni.want(
        "script",
        rng.chance(0.6) ? { to, how: "drift", ms: rng.uniform(500, 800) } : { to, how: "jump" },
      );
    }
    if (now >= this.#knit) {
      this.#knit = now + rng.range(2500, 5000);
      auni.play(
        act(
          "knit",
          800,
          (t, o) =>
            (o.browP2 =
              3 *
              curve(
                [
                  [0, 0],
                  [300, 1, inOutSine],
                  [800, 0, inOutSine],
                ],
                t,
              )),
        ),
      );
    }
    if (now >= this.#hmm) {
      this.#hmm = now + rng.range(5000, 10_000);
      auni.play(
        act(
          "hmm",
          1200,
          (t, o) =>
            // The head tilts toward where it looks (up and left), further at small sizes, as a
            // gesture does: a pixel at 20 px.
            (o.lean =
              -1.5 *
              auni.detail.gesture *
              curve(
                [
                  [0, 0],
                  [600, 1, inOutSine],
                  [1200, 0, inOutSine],
                ],
                t,
              )),
        ),
      );
    }
  }
}

/**
 * Reading's lines, in gaze units: where a line starts and ends across, and the step down. The
 * page is below and to the right, where the work is, so busy reading never reads as pondering
 * (thinking looks up and to the left), even at 16 px.
 */
const LINE = { from: -0.35, to: 0.7, first: 0.05, down: 0.16 } as const;
/** Where reading starts: the first line's start. */
export const READ_FROM: Vec = [LINE.from, LINE.first];

/**
 * Working on a page or a filing: the eyes read in lines you can see. Each line is two or three
 * quick jumps across with a fixation after each, a pause at its end, then one sweep back to the
 * next line's start with a nod of the head. The face follows each jump (gaze, 5), so the head
 * turns across the line in steps and comes back with the sweep. The same at every size: the
 * jumps are big enough to read as steps at 24 px (a pixel each), and few enough not to flicker.
 */
class Reading implements Script {
  readonly #auni: Character;
  #at: number;
  #lines = 0;
  #line = 0;
  #y: number = LINE.first;
  #x: number = LINE.from;
  #jumps = 0;
  #phase: "read" | "return" | "rest" = "read";

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#page();
    auni.want("script", { to: [LINE.from, LINE.first], how: "jump" });
    this.#at = now + this.#fixation();
  }

  #fixation(): number {
    return this.#auni.rng.uniform(200, 300);
  }

  #page(): void {
    const rng = this.#auni.rng;
    this.#lines = 3 + Math.floor(rng.next() * 3);
    this.#line = 0;
    this.#y = LINE.first;
    this.#startLine();
  }

  #startLine(): void {
    this.#x = LINE.from;
    this.#jumps = this.#auni.rng.chance(0.5) ? 2 : 3;
  }

  tick(now: number): void {
    if (now < this.#at) return;
    const auni = this.#auni;
    const rng = auni.rng;
    if (this.#phase === "rest") {
      this.#phase = "read";
      auni.want("script", { to: [LINE.from, this.#y], how: "jump" });
      this.#at = now + 60 + this.#fixation();
      return;
    }
    if (this.#phase === "read") {
      // A jump across, and a fixation; after the last, a pause at the line's end.
      const step = (LINE.to - LINE.from) / this.#jumps;
      this.#jumps -= 1;
      this.#x =
        this.#jumps === 0
          ? LINE.to + rng.uniform(-0.04, 0.04)
          : this.#x + step * rng.uniform(0.85, 1.15);
      const ms = rng.uniform(50, 70);
      auni.want("script", { to: [this.#x, this.#y], how: "jump", ms });
      this.#at = now + ms + (this.#jumps === 0 ? rng.uniform(380, 520) : this.#fixation());
      if (this.#jumps === 0) this.#phase = "return";
      return;
    }
    this.#line += 1;
    if (this.#line >= this.#lines) {
      // The page is read: a blink, perhaps, and a moment's rest before the next.
      if (rng.chance(0.5)) auni.habits.blinkSoon();
      auni.want("script", { to: [0.1, 0.1], how: "jump" });
      this.#phase = "rest";
      this.#page();
      this.#at = now + rng.uniform(400, 700);
      return;
    }
    // The return sweep down to the next line, the head nodding and turning back with it.
    this.#y += LINE.down;
    this.#startLine();
    this.#phase = "read";
    auni.want("script", { to: [LINE.from, this.#y], how: "jump", ms: 110 });
    auni.play(
      act("lineNod", 380, (t, o) => {
        const k = curve(
          [
            [0, 0],
            [70, 1, outQuad],
            [160, 1],
            [380, 0, inOutSine],
          ],
          t,
        );
        o.faceY = 4 * k * auni.detail.gesture;
        o.roll = -1.5 * k;
      }),
    );
    auni.habits.lineReturned();
    this.#at = now + 110 + this.#fixation();
  }
}

/** Working on anything else: eyes down on the job, small shifts, a look up now and then. */
class Doing implements Script {
  readonly #auni: Character;
  #next: number;
  #up: number;
  #back: number | null = null;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#next = now + auni.rng.uniform(300, 700);
    this.#up = now + auni.rng.range(5000, 10_000);
    auni.want("script", { to: POSES.working.gaze, how: "auto" });
  }

  tick(now: number): void {
    const auni = this.#auni;
    const rng = auni.rng;
    if (this.#back !== null) {
      if (now < this.#back) return;
      this.#back = null;
      auni.want("script", { to: POSES.working.gaze, how: "jump" });
    }
    if (now >= this.#up) {
      this.#up = now + rng.range(5000, 10_000);
      this.#back = now + rng.uniform(300, 500);
      auni.want("script", { to: [0, 0], how: "jump" });
      return;
    }
    if (now >= this.#next) {
      this.#next = now + rng.uniform(300, 700);
      const angle = rng.next() * Math.PI * 2;
      const reach = rng.uniform(0.08, 0.15);
      const [x, y] = POSES.working.gaze;
      auni.want("script", {
        to: [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.6],
        how: "jump",
      });
    }
  }
}

/** Waiting on the owner: patient pings, eyes between the card and the owner. */
class Waiting implements Script {
  readonly #auni: Character;
  readonly #start: number;
  #ping: number;
  #switch: number;
  #atDock = true;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#start = auni.since;
    this.#ping = now + auni.rng.range(3200, 5000);
    this.#switch = now + auni.rng.range(2000, 4000);
  }

  tick(now: number): void {
    const auni = this.#auni;
    const rng = auni.rng;
    const waited = now - this.#start;
    auni.patience = 1 - 0.25 * clamp((waited - 30_000) / 90_000);
    const dock = auni.lookTarget ? auni.reading(auni.lookTarget) : ([0, 0.25] as Vec);
    if (now >= this.#switch) {
      this.#switch = now + rng.range(2000, 4000);
      this.#atDock = rng.chance(0.6);
    }
    auni.want("script", { to: this.#atDock ? dock : [0, 0], how: "auto" });
    if (now < this.#ping) return;
    this.#ping =
      now +
      (waited < 30_000
        ? rng.range(3200, 5000)
        : waited < 120_000
          ? rng.range(6000, 9000)
          : rng.range(10_000, 16_000));
    if (auni.holding > 0) return;
    auni.react("perk", 0.35);
    auni.reping("attention", now);
    auni.play(
      act(
        "pingGlow",
        900,
        (t, o) =>
          (o.glow =
            0.1 *
            curve(
              [
                [0, 0],
                [150, 1, outQuad],
                [600, 1],
                [900, 0, inOutSine],
              ],
              t,
            )),
      ),
    );
  }
}

/** Sorry: eyes mostly down, looking up at the owner now and then; a sigh. */
class Sorry implements Script {
  readonly #auni: Character;
  #look: number;
  #back: number | null = null;
  #sigh: number;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#look = now + auni.rng.range(3000, 6000);
    this.#sigh = auni.since + auni.rng.uniform(2600, 4000);
    auni.want("script", { to: auni.motor.target, how: "follow" });
  }

  tick(now: number): void {
    const auni = this.#auni;
    const rng = auni.rng;
    if (this.#back !== null && now >= this.#back) {
      this.#back = null;
      auni.want("script", { to: [-0.25, 0.45], how: "drift", ms: 380 });
    }
    if (now >= this.#look && this.#back === null) {
      const held = rng.uniform(700, 1100);
      this.#look = now + held + rng.range(3000, 6000);
      this.#back = now + held;
      auni.want("script", { to: [0, -0.05], how: "jump" });
      auni.play(
        act(
          "hopeful",
          held + 300,
          (t, o) =>
            (o.browInner =
              -2 *
              curve(
                [
                  [0, 0],
                  [160, 1, outQuad],
                  [held, 1],
                  [held + 300, 0, inOutSine],
                ],
                t,
              )),
        ),
      );
    }
    if (now >= this.#sigh) {
      this.#sigh = now + rng.range(7000, 12_000);
      auni.react("sigh");
    }
  }
}

/** Asleep: deep breaths, and every while a deeper one, a curl flick or a settle. */
class Sleeping implements Script {
  readonly #auni: Character;
  #next: number;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#next = now + auni.rng.range(15_000, 40_000);
    auni.want("script", { to: [0, 0.1], how: "follow" });
  }

  tick(now: number): void {
    if (now < this.#next) return;
    const auni = this.#auni;
    this.#next = now + auni.rng.range(15_000, 40_000);
    const kind = auni.rng.pick([
      ["breath", 0.5],
      ["flick", 0.3],
      ["settle", 0.2],
    ] as const);
    if (kind === "breath") auni.habits.deeperBreath();
    else if (kind === "flick") auni.kickCurl(-6);
    else {
      const slump = auni.habits.slump;
      slump.schedule(now, Math.min(2, Math.round(slump.goal) + 1), 2000, inOutSine);
    }
  }
}

/** Away while a secret goes in: eyes shut and turned aside, a brow twitch now and then. */
class Away implements Script {
  readonly #auni: Character;
  #next: number;

  constructor(auni: Character, now: number) {
    this.#auni = auni;
    this.#next = now + auni.rng.range(6000, 10_000);
  }

  tick(now: number): void {
    if (now < this.#next) return;
    const auni = this.#auni;
    this.#next = now + auni.rng.range(6000, 10_000);
    auni.play(
      act(
        "browTwitch",
        500,
        (t, o) =>
          (o.browY =
            -2 *
            curve(
              [
                [0, 0],
                [80, 1, outQuad],
                [300, 1],
                [500, 0, inOutSine],
              ],
              t,
            )),
      ),
    );
  }
}
