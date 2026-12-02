import { describe, expect, it } from "vitest";

import { Character } from "./character.ts";
import type { Vec } from "./math.ts";
import { MOODS, type Mood } from "./moods.ts";
import type { Pose } from "./pose.ts";
import type { Reaction } from "./reactions.ts";
import { PALETTES } from "./palette.ts";
import { landmarks, scene, type SvgNode } from "./scene.ts";
import { poseToSvg } from "./svg.ts";

const FRAME = 1000 / 60;

/** Lets `ms` pass a frame at a time, handing each frame's pose to `each`. */
function play(auni: Character, ms: number, each?: (pose: Pose, at: number) => void): void {
  for (let at = 0; at < ms; at += FRAME) {
    auni.advance(FRAME);
    each?.(auni.pose(), at);
  }
}

const settled = (mood: Mood, options: ConstructorParameters<typeof Character>[0] = {}) => {
  const auni = new Character({ seed: 7, mood, ...options });
  play(auni, 1500);
  return auni;
};

const far = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const shapeOf = (node: SvgNode): string =>
  `${node.tag}(${(node.children ?? []).map(shapeOf).join(",")})`;

/** The transitions the product uses (the bible, 6.2), and a few defaults. */
const CHANGES: readonly [Mood, Mood][] = [
  ["idle", "listening"],
  ["listening", "idle"],
  ["listening", "thinking"],
  ["idle", "thinking"],
  ["thinking", "working"],
  ["working", "thinking"],
  ["working", "idle"],
  ["idle", "waiting"],
  ["waiting", "glad"],
  ["glad", "idle"],
  ["waiting", "idle"],
  ["working", "sorry"],
  ["idle", "asleep"],
  ["asleep", "idle"],
  ["idle", "content"],
  ["listening", "away"],
  ["away", "listening"],
  ["sorry", "idle"],
  ["thinking", "idle"],
  ["content", "waiting"],
];

/** The snaps that make a hop's takeoff and landing, and a flinch, read: allowed more travel a frame. */
const SNAPS = new Set(["waiting>glad", "working>sorry"]);

describe("no pops (the bible, 13.3)", () => {
  const watch = (auni: Character, ms: number, limit: number) => {
    let before = auni.pose();
    const shape = shapeOf(scene(before, { size: auni.size, palette: PALETTES.light, id: "a" }));
    play(auni, ms, (pose) => {
      const a = landmarks(before, auni.size);
      const b = landmarks(pose, auni.size);
      const saccade = auni.motor.moving(auni.now) || auni.motor.moving(auni.now - FRAME);
      for (const [index, eye] of b.eyes.entries())
        expect(far(eye, a.eyes[index]!)).toBeLessThanOrEqual(saccade ? 40 : limit);
      for (const [index, point] of b.brows.entries())
        expect(far(point, a.brows[index]!)).toBeLessThanOrEqual(saccade ? 40 : limit);
      expect(far(b.top, a.top)).toBeLessThanOrEqual(limit);
      expect(far(b.side, a.side)).toBeLessThanOrEqual(limit);
      expect(far(b.curlTip, a.curlTip)).toBeLessThanOrEqual(limit);
      expect(Math.abs(pose.glow - before.glow)).toBeLessThanOrEqual(0.25);
      expect(Math.abs(pose.blush - before.blush)).toBeLessThanOrEqual(0.25);
      expect(Math.abs(pose.browL.draw - before.browL.draw)).toBeLessThanOrEqual(0.35);
      expect(Math.abs(pose.browR.draw - before.browR.draw)).toBeLessThanOrEqual(0.35);
      for (const set of ["attention", "joy"] as const)
        pose.marks[set].forEach((mark, index) => {
          const old = before.marks[set][index]!;
          // A mark that has just finished leaving resets while unseen (nothing of it is drawn).
          if (old.to - old.from > 0.001 && mark.to - mark.from > 0.001)
            expect(Math.abs(mark.to - mark.from - (old.to - old.from))).toBeLessThanOrEqual(0.35);
        });
      // Nothing is added to or taken from the drawing mid-animation.
      expect(shapeOf(scene(pose, { size: auni.size, palette: PALETTES.light, id: "a" }))).toBe(
        shape,
      );
      before = pose;
    });
  };

  for (const [from, to] of CHANGES)
    it(`${from} to ${to}`, () => {
      for (const size of [96, 24]) {
        const auni = settled(from, { size });
        auni.setMood(to);
        watch(
          auni,
          from === "idle" && to === "asleep" ? 5600 : 3000,
          SNAPS.has(`${from}>${to}`) ? 40 : 12,
        );
      }
    });

  for (const kind of [
    "nod",
    "hop",
    "perk",
    "flinch",
    "shake",
    "sigh",
    "wink",
    "lookAround",
  ] as Reaction[])
    it(`the ${kind}`, () => {
      const auni = settled(kind === "sigh" ? "sorry" : "idle");
      auni.react(kind);
      watch(auni, 2600, kind === "hop" || kind === "flinch" ? 40 : 12);
    });

  it("the hold, to commit and to relief", () => {
    for (const end of [1, 0.6]) {
      const auni = settled("waiting");
      const pill = { left: 60, top: 150, width: 220, height: 44 };
      let before = auni.pose();
      for (let at = 0; at < 2400; at += FRAME) {
        const p = Math.min(end, at / 500);
        if (at < 900) auni.hold(p, pill);
        else if (at < 900 + FRAME) auni.release();
        auni.advance(FRAME);
        const pose = auni.pose();
        const a = landmarks(before, 96);
        const b = landmarks(pose, 96);
        expect(far(b.top, a.top)).toBeLessThanOrEqual(12);
        expect(Math.abs(pose.glow - before.glow)).toBeLessThanOrEqual(0.25);
        before = pose;
      }
    }
  });
});

describe("timing (the bible, 13.4)", () => {
  it("blinks in 220 ms, closing faster than it opens", () => {
    const auni = settled("thinking");
    auni.habits.blink({});
    const closes: number[] = [];
    play(auni, 400, (pose) => closes.push(pose.eyes[0].close));
    const shut = closes.findIndex((close) => close > 0.99);
    const open = closes.findIndex(
      (close, index) => index > shut && close <= closes[closes.length - 1]! + 0.001,
    );
    expect(shut * FRAME).toBeLessThanOrEqual(70);
    expect(open * FRAME).toBeGreaterThanOrEqual(200);
    expect(open * FRAME).toBeLessThanOrEqual(240);
  });

  it("hops 35 units high, its apex at 263 ms", () => {
    const auni = settled("idle");
    auni.react("hop");
    let apex = { at: 0, y: 0 };
    let takeoff = 0;
    for (let at = FRAME; at < 700; at += FRAME) {
      auni.advance(FRAME);
      if (at <= 115) takeoff = Math.max(takeoff, auni.o.bodyY);
      if (auni.o.bodyY < apex.y) apex = { at, y: auni.o.bodyY };
    }
    expect(takeoff - apex.y).toBeGreaterThan(34);
    expect(takeoff - apex.y).toBeLessThan(36);
    expect(Math.abs(apex.at - 263)).toBeLessThanOrEqual(17);
  });

  it("goes from happy arcs to open eyes through shut ones", () => {
    const auni = settled("glad");
    auni.setMood("idle");
    const closes: number[] = [];
    play(auni, 600, (pose) => closes.push(pose.eyes[0].smile < 0.2 ? pose.eyes[0].close : 1));
    expect(Math.max(...closes.slice(5))).toBeGreaterThanOrEqual(0.9);
    expect(closes.at(-1)).toBeLessThan(0.1);
  });

  it("moves its eyes at least 40 ms before its face follows a saccade", () => {
    const auni = settled("idle");
    const face = auni.pose().faceX;
    auni.lookAt({ x: 400, y: 0 });
    let eyes = -1;
    let head = -1;
    play(auni, 400, (pose, at) => {
      if (eyes < 0 && Math.abs(pose.gaze[0]) > 0.05) eyes = at;
      if (head < 0 && Math.abs(pose.faceX - face) > 0.1) head = at;
    });
    expect(eyes).toBeGreaterThanOrEqual(0);
    expect(head - eyes).toBeGreaterThanOrEqual(40 - FRAME);
  });

  it("moves its body before its eyes in a mood change", () => {
    const auni = settled("idle");
    const start = auni.pose();
    auni.setMood("waiting");
    let body = -1;
    let eyes = -1;
    play(auni, 600, (pose, at) => {
      if (body < 0 && Math.abs(pose.squash - start.squash) > 0.002) body = at;
      if (eyes < 0 && Math.abs(pose.eyes[0].size - start.eyes[0].size) > 0.005) eyes = at;
    });
    expect(body).toBeGreaterThanOrEqual(0);
    expect(eyes).toBeGreaterThan(body);
  });
});

describe("irregularity (the bible, 13.5)", () => {
  it("never blinks or breathes like a machine over a minute of idle", () => {
    const auni = new Character({ seed: 7, mood: "idle" });
    const blinks: number[] = [];
    const breaths = new Set<number>();
    let shut = false;
    play(auni, 60_000, (pose, at) => {
      if (!shut && pose.eyes[0].close > 0.9) blinks.push(at);
      shut = pose.eyes[0].close > 0.9;
      breaths.add(Math.round(auni.habits.breathLength));
    });
    expect(blinks.length).toBeGreaterThanOrEqual(9);
    const gaps = blinks.slice(1).map((at, index) => at - blinks[index]!);
    expect(gaps.some((gap) => gap < 400)).toBe(true);
    const intervals = gaps.filter((gap) => gap > 400);
    for (let index = 1; index < intervals.length; index++)
      expect(Math.abs(intervals[index]! - intervals[index - 1]!)).toBeGreaterThanOrEqual(
        100 - 2 * FRAME,
      );
    expect(Math.max(...breaths) - Math.min(...breaths)).toBeGreaterThanOrEqual(400);
  });

  it("never glances at the same place twice running", () => {
    const auni = new Character({ seed: 7, mood: "idle" });
    const targets: Vec[] = [];
    play(auni, 60_000, () => {
      const target = auni.motor.target;
      if (!targets.length || far(targets.at(-1)!, target) > 0.001) targets.push(target);
    });
    expect(targets.length).toBeGreaterThan(5);
    for (let index = 2; index < targets.length; index++)
      expect(far(targets[index]!, targets[index - 1]!)).toBeGreaterThan(0.001);
  });
});

describe("determinism (the bible, 13.6)", () => {
  it("draws the same SVG every frame for the same seed and events", () => {
    const script = (auni: Character) => {
      const frames: string[] = [];
      for (let frame = 0; frame < 900; frame++) {
        if (frame === 60) auni.setMood("thinking");
        if (frame === 200) auni.setMood("working");
        if (frame === 400) auni.setMood("waiting");
        if (frame === 500) auni.hold(0.5);
        if (frame === 540) auni.release();
        if (frame === 600) auni.setMood("glad");
        auni.advance(FRAME);
        frames.push(poseToSvg(auni.pose(), { size: 96 }));
      }
      return frames;
    };
    expect(script(new Character({ seed: 7 }))).toEqual(script(new Character({ seed: 7 })));
    expect(script(new Character({ seed: 7 }))).not.toEqual(script(new Character({ seed: 8 })));
  });

  it("moves the same whatever the frame rate", () => {
    const at = (fps: number) => {
      const auni = new Character({ seed: 7 });
      auni.setMood("glad");
      for (let frame = 0; frame < (1200 * fps) / 1000; frame++) auni.advance(1000 / fps);
      return poseToSvg(auni.pose(), { size: 96 });
    };
    expect(at(60)).toBe(at(120));
    expect(at(60)).toBe(at(30));
  });
});

describe("calm (the bible, 13.8)", () => {
  it("hops at most once in 4 s", () => {
    const auni = settled("idle");
    auni.react("hop");
    play(auni, 1500);
    auni.react("hop");
    expect(auni.playing("hop")).toBe(false);
    play(auni, 2600);
    auni.react("hop");
    play(auni, 50);
    expect(auni.playing("hop")).toBe(true);
  });

  it("pings while waiting no more often than every 3.2 s", () => {
    const auni = new Character({ seed: 7, mood: "waiting" });
    const perks: number[] = [];
    play(auni, 60_000, (_, at) => {
      if (auni.playing("perk") && (!perks.length || at - perks.at(-1)! > 1000)) perks.push(at);
    });
    expect(perks.length).toBeGreaterThan(3);
    for (let index = 1; index < perks.length; index++)
      expect(perks[index]! - perks[index - 1]!).toBeGreaterThanOrEqual(3200 - FRAME);
  });

  it("winks never while sorry", () => {
    const auni = settled("sorry");
    auni.react("wink");
    play(auni, 50);
    expect(auni.playing("wink")).toBe(false);
  });
});

describe("the hold (the bible, 8)", () => {
  const pill = { left: 60, top: 150, width: 220, height: 44 };

  it("leans in and lights with the fill, eyes on its leading edge", () => {
    const auni = settled("waiting");
    const rest = auni.pose();
    for (let at = 0; at <= 500; at += FRAME) {
      auni.hold(at / 500, pill);
      auni.advance(FRAME);
    }
    play(auni, 300, () => auni.hold(1, pill));
    const held = auni.pose();
    expect(held.glow).toBeGreaterThanOrEqual(0.99);
    expect(held.bodyY).toBeGreaterThan(rest.bodyY + 1);
    expect(held.lean).toBeGreaterThan(rest.lean + 2);
    expect(held.gaze[0]).toBeGreaterThan(0.3);
    expect(held.light).toBe(1);
  });

  it("commits at full, and is relieved before it", () => {
    const full = settled("waiting");
    full.hold(1, pill);
    play(full, 100);
    expect(full.release()).toBe("commit");
    const early = settled("waiting");
    early.hold(0.6, pill);
    play(early, 100);
    expect(early.release()).toBe("relief");
    expect(early.mood).toBe("waiting");
    // Once let go, the draining pill moves nothing until it's empty.
    early.hold(0.4, pill);
    expect(early.holding).toBe(0);
  });
});

describe("reduced motion (the bible, 11)", () => {
  it("holds still, and crossfades a mood change over 200 ms", () => {
    const auni = new Character({ seed: 7, reducedMotion: true });
    const first = poseToSvg(auni.pose(), { size: 96 });
    play(auni, 5000);
    expect(poseToSvg(auni.pose(), { size: 96 })).toBe(first);
    auni.react("hop");
    auni.setMood("sorry");
    play(auni, 100);
    const layers = auni.layers();
    expect(layers).toHaveLength(2);
    expect(layers[1]!.opacity).toBeGreaterThan(0.4);
    expect(layers[1]!.opacity).toBeLessThan(0.6);
    play(auni, 150);
    expect(auni.layers()).toHaveLength(1);
  });

  it("answers the hold with light alone", () => {
    const auni = new Character({ seed: 7, mood: "waiting", reducedMotion: true });
    const rest = auni.pose();
    auni.hold(0.5);
    const held = auni.pose();
    expect(held.glow).toBeCloseTo(0.775, 3);
    expect(held.bodyY).toBe(rest.bodyY);
  });
});

describe("dozing (the bible, 4.6)", () => {
  it("dozes after two minutes alone, and wakes when the owner comes back", () => {
    const auni = new Character({ seed: 7 });
    play(auni, 95_000);
    expect(auni.habits.drowsy).toBe(true);
    play(auni, 30_000);
    expect(auni.mood).toBe("asleep");
    auni.input();
    play(auni, 1500);
    expect(auni.mood).toBe("idle");
  });

  it("never dozes while it says what the agent is doing", () => {
    for (const mood of ["thinking", "working", "waiting", "sorry"] as Mood[]) {
      const auni = new Character({ seed: 7, mood });
      play(auni, 130_000);
      expect(auni.mood).toBe(mood);
    }
  });

  it("wakes for the owner after a long hidden tab", () => {
    const auni = new Character({ seed: 7 });
    auni.returned(400_000);
    expect(auni.mood).toBe("asleep");
    play(auni, 1500);
    expect(auni.mood).toBe("idle");
  });
});

describe("every mood", () => {
  it("settles to a pose that differs from idle's", () => {
    const idle = poseToSvg(settled("idle").pose(), { size: 96 });
    for (const mood of MOODS.filter((name) => name !== "idle"))
      expect(poseToSvg(settled(mood).pose(), { size: 96 })).not.toBe(idle);
  });
});
