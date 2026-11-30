import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { blurs, durations, easings, reducedMotion, springs, springTo } from "./motion";

const tokens = readFileSync(new URL("../app/tokens.css", import.meta.url), "utf8");

/** The value CSS gives a custom property, or undefined when it has none. */
function cssToken(name: string): string | undefined {
  return new RegExp(`--${name}:\\s*([^;]+);`, "u").exec(tokens)?.[1]?.trim();
}

describe("motion tokens", () => {
  it("gives CSS the same curves as the Web Animations API", () => {
    for (const [name, value] of Object.entries(easings)) {
      expect(cssToken(`motion-${name}`), name).toBe(value);
    }
  });

  it("gives CSS the same durations", () => {
    for (const [name, value] of Object.entries(durations)) {
      expect(cssToken(`motion-duration-${name}`), name).toBe(`${value}ms`);
    }
  });

  it("gives CSS the same blurs", () => {
    for (const [name, value] of Object.entries(blurs)) {
      expect(cssToken(`motion-blur-${name}`), name).toBe(`${value}px`);
    }
  });
});

describe("reducedMotion", () => {
  it("is off on the server, where there is no one to ask", () => {
    expect(reducedMotion()).toBe(false);
  });
});

/** An element that records the animations it's given, as a browser would run them. */
function fakeElement() {
  const runs: {
    keyframes: Keyframe[];
    duration: number;
    animation: {
      currentTime: number;
      startTime: number | null;
      cancel(): void;
      cancelled: boolean;
    };
  }[] = [];
  const el = {
    style: { transform: "", opacity: "" },
    animate(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      let reject = (_: unknown) => {};
      const finished = new Promise<void>((_, no) => {
        reject = no;
      });
      finished.catch(() => undefined);
      const animation = {
        currentTime: 0,
        startTime: null as number | null,
        cancelled: false,
        finished,
        cancel() {
          this.cancelled = true;
          reject(new Error("cancelled"));
        },
      };
      runs.push({ keyframes, duration: Number(options.duration), animation });
      return animation;
    },
  };
  return { el: el as unknown as HTMLElement, runs };
}

/** The y a keyframe moves to. */
const yOf = (frame: Keyframe) =>
  Number(/translate\([^,]+, (-?[\d.e-]+)px\)/u.exec(String(frame.transform))![1]);

/** A run's y `ms` in, between its keyframes as the browser draws it. */
function yAt(run: { keyframes: Keyframe[]; duration: number }, ms: number) {
  const at = (Math.min(ms, run.duration) / run.duration) * (run.keyframes.length - 1);
  const i = Math.min(Math.floor(at), run.keyframes.length - 2);
  const a = yOf(run.keyframes[i]!);
  return a + (yOf(run.keyframes[i + 1]!) - a) * (at - i);
}

describe("springTo", () => {
  it("bakes each spring to its measured times: settle looks done in 310ms, rests in 734", () => {
    for (const [name, done, rest] of [
      ["settle", 310, 734],
      ["quick", 186, 440],
    ] as const) {
      const { el, runs } = fakeElement();
      void springTo(el, { y: 100 }, { y: 0 }, springs[name]);
      const [run] = runs;
      expect(run!.keyframes).toHaveLength(49);
      expect(Math.abs(run!.duration - rest), name).toBeLessThan(6);
      expect(yAt(run!, done - 4), name).toBeGreaterThan(10);
      expect(yAt(run!, done + 4), name).toBeLessThan(10);
    }
  });

  it("never passes its target, and ends exactly on it with no transform left", () => {
    const { el, runs } = fakeElement();
    void springTo(el, { y: 100, opacity: 0 }, { y: 0, opacity: 1 });
    const ys = runs[0]!.keyframes.map(yOf);
    expect(ys[0]).toBe(100);
    for (let i = 1; i < ys.length; i++) expect(ys[i]!).toBeLessThanOrEqual(ys[i - 1]!);
    expect(ys.at(-1)).toBe(0);
    expect(runs[0]!.keyframes.at(-1)!.opacity).toBe(1);
    expect(el.style.transform).toBe("");
    expect(el.style.opacity).toBe("1");
  });

  it("never passes its target when let go already heading home fast", () => {
    // A sheet let go 10px down while the finger moves it back up at 500px/s.
    const { el, runs } = fakeElement();
    void springTo(el, { y: 10 }, { y: 0 }, { velocity: { y: -500 } });
    const ys = runs[0]!.keyframes.map(yOf);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(ys.at(-1)).toBe(0);
  });

  it("carries on from where it got to, and how fast, when interrupted", () => {
    const { el, runs } = fakeElement();
    void springTo(el, { y: 0 }, { y: 100 });
    runs[0]!.animation.currentTime = 100;
    const there = yAt(runs[0]!, 100);
    void springTo(el, { y: 0 }, { y: 0 });
    expect(runs[0]!.animation.cancelled).toBe(true);
    const next = runs[1]!;
    // From the very place it had got to, not from `from` or either end...
    expect(Math.abs(yOf(next.keyframes[0]!) - there)).toBeLessThan(1);
    // ...still moving up at first, as it was, before it turns for its new target.
    expect(yOf(next.keyframes[1]!)).toBeGreaterThan(yOf(next.keyframes[0]!));
    expect(yOf(next.keyframes.at(-1)!)).toBe(0);
  });

  it("takes a finger's speed at release, and keeps a channel it isn't told about going", () => {
    const { el, runs } = fakeElement();
    void springTo(el, { y: 0 }, { y: 0 }, { velocity: { y: 2000 } });
    expect(Math.max(...runs[0]!.keyframes.map(yOf))).toBeGreaterThan(20);

    void springTo(el, { opacity: 0 }, { opacity: 1 }, springs.quick);
    // The y spring was cut off mid-way, so it carries on alongside the fade.
    expect(runs[1]!.keyframes[0]!.transform).toBeDefined();
    expect(yOf(runs[1]!.keyframes.at(-1)!)).toBe(0);
  });

  it("moves only opacity when only opacity is asked for", () => {
    const { el, runs } = fakeElement();
    void springTo(el, { opacity: 0 }, { opacity: 1 }, springs.quick);
    expect(runs[0]!.keyframes.every((frame) => frame.transform === undefined)).toBe(true);
    expect(el.style.transform).toBe("");
  });
});
