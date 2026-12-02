import { describe, expect, it } from "vitest";

import {
  ASLEEP_MS,
  BRAIN_WAIT_MS,
  FRAME_MS,
  SIGN_IN_THERE,
  Stage,
  WAKE_MS,
  type StageEvent,
  type StageSignal,
} from "./stage.ts";

const FOUND = { name: "Claude Code", line: "Claude Code is ready." };
const MISSING = { name: null, line: "Claude Code isn't signed in. Run: claude auth login" };
const WHERE = "\nAuni is open in your browser.\nhttp://localhost:3000";
const AWAKE = ASLEEP_MS + WAKE_MS;

/** A stage on a clock of its own, played a frame at a time, keeping what each frame showed. */
function play(seed = 7) {
  let now = 0;
  const frames: string[] = [];
  const signals: { readonly signal: StageSignal; readonly at: number }[] = [];
  const stage = new Stage({
    color: "truecolor",
    columns: 100,
    now,
    version: "0.3.0",
    seed,
    write: (frame) => frames.push(frame),
    signal: (signal) => signals.push({ signal, at: now }),
  });
  const views: (typeof stage.view)[] = [];
  return {
    stage,
    frames,
    signals,
    views,
    get now() {
      return now;
    },
    hear: (event: StageEvent) => stage.hear(event, now),
    /** Plays `ms` of the scene, a frame at a time, as the worker does while Auni moves. */
    run(ms: number) {
      for (const end = now + ms; now < end;) {
        now += FRAME_MS;
        stage.tick(now);
        views.push(stage.view);
      }
    },
    /** Plays until `done`, or fails after `limit`. */
    until(done: () => boolean, limit = 20_000) {
      const end = now + limit;
      while (!done()) {
        if (now > end) throw new Error("the scene never got there");
        this.run(FRAME_MS);
      }
    },
    ended() {
      this.until(() => signals.some(({ signal }) => signal === "ended"));
      return signals.find(({ signal }) => signal === "ended")!.at;
    },
  };
}

/** Everything comes up at once, as on a fast machine. */
function upAtOnce(scene: ReturnType<typeof play>, brain: typeof FOUND | typeof MISSING = FOUND) {
  scene.hear({ kind: "memory" });
  scene.hear({ kind: "brain", found: brain });
  scene.hear({ kind: "page" });
  scene.hear({ kind: "say", line: WHERE });
  scene.hear({ kind: "up", opened: true });
}

describe("the terminal's Auni", () => {
  it("sleeps first, then wakes for the owner, and the wake plays whole however fast Auni is up", () => {
    const scene = play();
    upAtOnce(scene);
    scene.run(ASLEEP_MS - 2 * FRAME_MS);
    expect(scene.stage.view.mood).toBe("asleep");
    scene.run(4 * FRAME_MS);
    expect(scene.stage.view.mood).toBe("idle");
    expect(scene.ended()).toBeGreaterThanOrEqual(AWAKE);
  });

  it("never tells a part before it happens: with nothing told, it waits, moving", () => {
    const scene = play();
    scene.run(3_000);
    expect(scene.stage.view.step).toBe("playing");
    expect(scene.stage.view.parts.map(({ state }) => state)).toEqual([
      "working",
      "waiting",
      "waiting",
    ]);
    expect(scene.signals).toEqual([]);
    expect(scene.stage.moving).toBe(true);
  });

  it("ticks each part as it really comes up, naming the AI it found", () => {
    const scene = play();
    scene.hear({ kind: "memory" });
    expect(scene.stage.view.parts.map(({ state }) => state)).toEqual([
      "ready",
      "working",
      "working",
    ]);
    scene.hear({ kind: "brain", found: FOUND });
    scene.hear({ kind: "page" });
    expect(scene.stage.view.parts).toEqual([
      { label: "Memory", state: "ready" },
      { label: "Claude Code", state: "ready" },
      { label: "Web app", state: "ready" },
    ]);
  });

  it("works while the web app builds, and rests once it is ready", () => {
    const scene = play();
    scene.hear({ kind: "memory" });
    scene.hear({ kind: "brain", found: FOUND });
    scene.hear({ kind: "building" });
    expect(scene.stage.view.parts[2]).toEqual({
      label: "Web app",
      state: "working",
      aside: "building",
    });
    scene.run(AWAKE + 200);
    expect(scene.stage.view.mood).toBe("working");
    scene.hear({ kind: "page" });
    scene.run(FRAME_MS);
    expect(scene.stage.view.mood).toBe("idle");
  });

  it("waits on the owner, looking at the line, when there is no AI to think with", () => {
    const scene = play();
    upAtOnce(scene, MISSING);
    scene.run(AWAKE + 600);
    const { mood, pose, parts } = scene.stage.view;
    expect(mood).toBe("waiting");
    expect(parts[1]).toEqual({ label: "Your AI", state: "missing", aside: "needs you" });
    // Its eyes on the line, which is to its right.
    expect(pose.gaze[0]).toBeGreaterThan(0.3);
    scene.ended();
    expect(scene.stage.view.asks).toEqual([SIGN_IN_THERE]);
  });

  it("says how to fix the AI where no browser opened to do it in", () => {
    const scene = play();
    scene.hear({ kind: "memory" });
    scene.hear({ kind: "brain", found: MISSING });
    scene.hear({ kind: "page" });
    scene.hear({ kind: "say", line: "\nAuni is at http://localhost:3000" });
    scene.hear({ kind: "up", opened: false });
    scene.ended();
    expect(scene.stage.view.notes).toEqual(["Auni is at http://localhost:3000"]);
    expect(scene.stage.view.asks).toEqual([MISSING.line]);
  });

  it("ends once up with what to know, drawn still: eyes open, looking at the owner", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const scene = play(seed);
      upAtOnce(scene);
      scene.ended();
      const { pose, notes, step } = scene.stage.view;
      expect(step).toBe("ended");
      expect(notes).toEqual(["Auni is open in your browser.", "http://localhost:3000"]);
      for (const eye of pose.eyes) expect(eye.close, `seed ${seed}`).toBeLessThan(0.05);
      expect(Math.hypot(...pose.gaze), `seed ${seed}`).toBeLessThan(0.12);
      // Still: the clock stops, and no frame is written again.
      expect(scene.stage.moving).toBe(false);
      const drawn = scene.frames.length;
      scene.run(2_000);
      expect(scene.frames.length).toBe(drawn);
    }
  });

  it("says a found AI's line only where it adds to the part's tick", () => {
    const resting = { name: "Claude Code", line: "Claude Code has reached its usage limit." };
    for (const [found, said] of [
      [FOUND, []],
      [resting, [resting.line]],
    ] as const) {
      const scene = play();
      upAtOnce(scene, found);
      scene.ended();
      expect(scene.stage.view.notes.slice(2)).toEqual(said);
    }
  });

  it("fills an AI signed in later in place, and settles back to rest", () => {
    const scene = play();
    upAtOnce(scene, MISSING);
    scene.ended();
    expect(scene.stage.view.mood).toBe("waiting");
    const before = scene.frames.length;
    scene.hear({ kind: "brain", found: FOUND });
    // At once, without a clock: its line, and no more asking.
    expect(scene.frames.length).toBe(before + 1);
    expect(scene.frames.at(-1)).toContain("Claude Code");
    expect(scene.stage.view.asks).toEqual([]);
    // Then Auni moves again, to idle, and rests once more.
    expect(scene.stage.moving).toBe(true);
    scene.until(() => !scene.stage.moving);
    expect(scene.stage.view.mood).toBe("idle");
    expect(scene.signals.filter(({ signal }) => signal === "ended")).toHaveLength(1);
  });

  it("waits on a brain check still running only so long once Auni is up", () => {
    const scene = play();
    scene.hear({ kind: "memory" });
    scene.hear({ kind: "page" });
    scene.run(AWAKE);
    const up = scene.now;
    scene.hear({ kind: "up", opened: true });
    const ended = scene.ended();
    expect(ended - up).toBeGreaterThanOrEqual(BRAIN_WAIT_MS);
    expect(ended - up).toBeLessThan(BRAIN_WAIT_MS + 3_000);
  });

  it("writes frames well under what a terminal reads at once", () => {
    const scene = play();
    upAtOnce(scene);
    scene.ended();
    const sizes = scene.frames.map((frame) => Buffer.byteLength(frame));
    expect(Math.max(...sizes)).toBeLessThan(12_000);
  });

  it("clears itself off the terminal as Auni stops", () => {
    const scene = play();
    scene.run(300);
    scene.stage.clear();
    expect(scene.frames.at(-1)).toContain("\u001B[J");
    const drawn = scene.frames.length;
    scene.run(300);
    expect(scene.frames.length).toBe(drawn);
  });
});
