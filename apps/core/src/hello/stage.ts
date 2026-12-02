import { Character, type Mood, type Pose } from "@auni/character/headless";

import { partFromAuni, renderScene, type ColorMode, type Part } from "./scene.ts";
import { SPRITE_SIZE, spritePixels } from "./sprite.ts";

// The terminal as `auni` starts, played (scene.ts draws each frame): Auni asleep, then it wakes
// for the owner, the engine's own wake (it stirs, its lids flutter open, its curl springs, it
// looks at you), and rests idle beside the lines of its start as each part really comes up. Its
// face says what is true, as the app's does: working while the web app builds, waiting on the
// owner (looking at the line) when there is no AI to think with, idle once all is up. Once it is
// up, what to know goes under the parts and Auni is drawn still where it rests: the terminal is
// the owner's again, and nothing moves in it. An AI the owner signs in later fills its line in
// place, and Auni settles back to idle.
//
// Nothing here waits on anything but what it is told: it runs in a worker (stage-worker.ts), so
// it moves on while Auni's own thread is busy loading, and it is driven by the clock it is
// given, so a test can play it frame by frame.

/** What the brain check found, as the owner reads it. */
export type BrainFound =
  { readonly name: string; readonly line: string } | { readonly name: null; readonly line: string };

/** What happened, as Auni starts (telling.ts sends each). */
export type StageEvent =
  | { readonly kind: "memory" }
  | { readonly kind: "building" }
  | { readonly kind: "page" }
  | { readonly kind: "brain"; readonly found: BrainFound }
  /** A line to leave under the parts. */
  | { readonly kind: "say"; readonly line: string }
  /** Auni is up, the browser opened or not: the scene ends with what to know, then "ended". */
  | { readonly kind: "up"; readonly opened: boolean }
  | { readonly kind: "columns"; readonly columns: number };

/** The scene has ended, its last frame drawn. */
export type StageSignal = "ended";

/** How often the worker draws a frame (stage-worker.ts). */
export const FRAME_MS = 33;
/** Asleep this long as the scene opens, so the owner sees Auni wake for them. */
export const ASLEEP_MS = 250;
/** The engine's wake, from the first stir until it has looked up at the owner. */
export const WAKE_MS = 1_300;
/** How long a change of mood takes to settle before Auni can be drawn still. */
const SETTLE_MS = 900;
/** The longest the scene waits on a brain check still running once Auni is up. */
export const BRAIN_WAIT_MS = 3_000;
/** With no AI here, the next step, once the browser has opened to take it. */
export const SIGN_IN_THERE = "Sign in to your AI in the browser.";
/**
 * Screen pixels a terminal pixel is, about (half a character of a usual font): how far, as the
 * page measures it, a line beside Auni is from its eyes.
 */
const SCREEN_PX = 9;

const PART = { memory: 0, brain: 1, page: 2 } as const;

/** Where the story has got to: playing, up and settling to rest, or still on the terminal. */
type Step = "playing" | "ending" | "ended";

interface StageOptions {
  readonly color: ColorMode;
  /** The terminal's width, which what to know wraps to. */
  readonly columns: number;
  /** The clock's time as the scene starts. */
  readonly now: number;
  /** The version beside Auni's name. */
  readonly version: string | null;
  /** Auni's own random source: a new one each start, so no two wakes are quite alike. */
  readonly seed: number;
  /** Puts a frame on the terminal. */
  readonly write: (frame: string) => void;
  readonly signal: (signal: StageSignal) => void;
}

export class Stage {
  private readonly auni: Character;
  private readonly parts: Part[] = [
    { label: "Memory", state: "working" },
    { label: "Your AI", state: "waiting" },
    { label: "Web app", state: "waiting" },
  ];
  private notes: string[] = [];
  /** The lines on screen, under which the cursor waits. */
  private shown: string[] = [];
  private step: Step = "playing";
  private readonly started: number;
  private lastFrame: number;
  /** When Auni's mood last changed: it is drawn still only once that has settled. */
  private changed: number;
  /** Ended, but moving again for something that came later (an AI signed in). */
  private restless = false;
  private tickCount = 0;
  // What really happened.
  private page = false;
  private building = false;
  private brain: BrainFound | null = null;
  private up: { readonly opened: boolean; readonly at: number } | null = null;
  private readonly kept: string[] = [];
  private columns: number;
  private readonly options: StageOptions;

  constructor(options: StageOptions) {
    this.options = options;
    this.columns = options.columns;
    this.started = this.lastFrame = this.changed = options.now;
    this.auni = new Character({ mood: "asleep", size: SPRITE_SIZE, seed: options.seed });
  }

  /** What the scene shows, as a test reads it. */
  get view(): {
    readonly step: Step;
    readonly mood: Mood;
    readonly pose: Pose;
    readonly parts: readonly Part[];
    readonly notes: readonly string[];
    readonly asks: readonly string[];
  } {
    return {
      step: this.step,
      mood: this.auni.mood,
      pose: this.auni.pose(),
      parts: this.parts,
      notes: this.notes,
      asks: this.asks(),
    };
  }

  /** Whether the clock should run: while the scene plays, and while Auni settles after it. */
  get moving(): boolean {
    return this.step !== "ended" || this.restless;
  }

  hear(event: StageEvent, now: number): void {
    switch (event.kind) {
      case "memory":
        this.parts[PART.memory] = { label: "Memory", state: "ready" };
        // Auni starts the rest from its memory: its AI's check and the web app.
        for (const index of [PART.brain, PART.page])
          if (this.parts[index]!.state === "waiting")
            this.parts[index] = { ...this.parts[index]!, state: "working" };
        break;
      case "building":
        this.building = true;
        if (!this.page)
          this.parts[PART.page] = { label: "Web app", state: "working", aside: "building" };
        break;
      case "page":
        this.page = true;
        this.parts[PART.page] = { label: "Web app", state: "ready" };
        break;
      case "brain":
        this.brain = event.found;
        // The line names what Auni found to think with, the moment it's known.
        this.parts[PART.brain] = event.found.name
          ? { label: event.found.name, state: "ready" }
          : { label: "Your AI", state: "missing", aside: "needs you" };
        // Found once Auni is up (signed in from the browser), what to know says so too.
        if (this.step !== "playing") this.notes = this.summary();
        break;
      case "say":
        this.kept.push(...event.line.trim().split("\n").filter(Boolean));
        break;
      case "up":
        this.up = { opened: event.opened, at: now };
        break;
      case "columns":
        this.columns = event.columns;
        break;
    }
    // Still on the terminal, the scene shows it at once, and Auni moves again if its face must.
    if (this.step === "ended") {
      this.direct(now);
      this.draw();
    }
  }

  /** Plays the time since the last frame, and draws the frame. */
  tick(now: number): void {
    if (!this.moving) return;
    this.auni.advance(Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    this.tickCount = Math.floor((now - this.started) / 140);
    this.direct(now);
    if (this.step === "playing" && this.done(now)) {
      this.notes = this.summary();
      this.step = "ending";
    }
    this.draw();
    if (!this.atRest(now)) return;
    if (this.step === "ending") {
      this.step = "ended";
      this.options.signal("ended");
    }
    this.restless = false;
  }

  /** Takes the scene off the terminal, as Auni stops or fails to start: what it says reads better alone. */
  clear(): void {
    if (this.step !== "ended") this.options.write(redraw(this.shown, []));
    this.shown = [];
    this.step = "ended";
    this.restless = false;
  }

  /** Auni's mood for what is true now: the one rule its face follows. */
  private moodNow(now: number): Mood {
    const since = now - this.started;
    if (since < ASLEEP_MS) return "asleep";
    // Its wake plays whole whatever happens meanwhile: it ends looking at the owner.
    if (since < ASLEEP_MS + WAKE_MS) return "idle";
    // Something only the owner can do: Auni has no AI to think with.
    if (this.brain && !this.brain.name) return "waiting";
    if (this.building && !this.page) return "working";
    return "idle";
  }

  /** Sets Auni's mood and where it looks, when they change. */
  private direct(now: number): void {
    const mood = this.moodNow(now);
    if (mood === this.auni.mood) return;
    // Drawn still, Auni's time stood still too: it moves on from where it rested.
    if (this.step === "ended" && !this.restless) this.lastFrame = now;
    this.auni.setMood(mood, mood === "working" ? { task: "read" } : {});
    // Waiting on the owner, it looks at the line that needs them.
    if (mood === "waiting") {
      const { x, y } = partFromAuni(PART.brain);
      this.auni.lookAt({ x: x * SCREEN_PX, y: y * SCREEN_PX });
    } else this.auni.lookAt(null);
    this.changed = now;
    if (this.step === "ended") this.restless = true;
  }

  /** Whether Auni is up and the scene can end: all told, and the wake played. */
  private done(now: number): boolean {
    if (!this.up || !this.page || now - this.started < ASLEEP_MS + WAKE_MS) return false;
    return this.brain !== null || now - this.up.at >= BRAIN_WAIT_MS;
  }

  /**
   * Whether Auni can be drawn still as it is now: its mood settled, its face at rest with its
   * eyes open, its marks whole or gone, and idle, looking at the owner. Never a frame mid-blink,
   * mid-glance or mid-mark.
   */
  private atRest(now: number): boolean {
    if (now - this.changed < SETTLE_MS) return false;
    const pose = this.auni.pose();
    if (!pose.still || !pose.eyes.every((eye) => eye.close < 0.05 && eye.smile < 0.05))
      return false;
    if (this.auni.mood === "idle" && Math.hypot(...pose.gaze) > 0.12) return false;
    return Object.values(pose.marks)
      .flat()
      .every(({ from, to }) => to - from < 0.02 || (from < 0.02 && to > 0.95));
  }

  /** What to know under the parts once Auni is up. */
  private summary(): string[] {
    const brain = this.brain;
    // A found AI's line is said only when it says more than the part's ✓ does: "Claude Code is
    // ready." (agent/brain.ts, terminalBrainLine) doesn't; one at its usage limit does.
    const more = brain?.name && brain.line !== `${brain.name} is ready.` ? [brain.line] : [];
    return [...this.kept, ...more];
  }

  /** What only the owner can do: sign in an AI, in the browser if one opened, else as it says. */
  private asks(): string[] {
    const brain = this.brain;
    if (this.step === "playing" || !brain || brain.name) return [];
    return this.up?.opened ? [SIGN_IN_THERE] : brain.line.split("\n");
  }

  private draw(): void {
    const lines = renderScene(
      {
        auni: spritePixels(this.auni.pose()),
        version: this.options.version,
        parts: this.parts,
        notes: this.notes,
        asks: this.asks(),
        tick: this.tickCount,
      },
      this.options.color,
      // Never into the last column, where a terminal wraps.
      this.columns - 1,
    );
    const frame = redraw(this.shown, lines);
    if (frame) this.options.write(frame);
    this.shown = lines;
  }
}

const SYNC_START = "\u001B[?2026h";
const SYNC_END = "\u001B[?2026l";

/**
 * What takes the terminal from `before` (the lines on screen, the cursor at the start of the row
 * under them) to `after`: only the rows that changed are written, each over its cleared row, and
 * the cursor is left under the last. Wrapped in synchronized output, so a terminal that knows it
 * paints the frame at once (one that doesn't ignores it). Empty when nothing changed.
 */
export function redraw(before: readonly string[], after: readonly string[]): string {
  // The row the cursor is on, counted from the top of the scene.
  let row = before.length;
  const to = (target: number) => {
    const moved =
      target < row ? `\u001B[${row - target}F` : target > row ? `\u001B[${target - row}E` : "";
    row = target;
    return moved;
  };
  let out = "";
  after.forEach((line, index) => {
    if (index < before.length && before[index] === line) return;
    out += `${to(index)}\u001B[2K${line}\n`;
    row = index + 1;
  });
  out += after.length < before.length ? `${to(after.length)}\u001B[J` : to(after.length);
  return out === "" ? "" : `${SYNC_START}${out}${SYNC_END}`;
}
