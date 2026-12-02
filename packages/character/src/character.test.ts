import { describe, expect, it, vi } from "vitest";

import { Character } from "./character.ts";
import { MOODS, type Mood } from "./moods.ts";
import { settledPose, type Pose } from "./pose.ts";
import type { Reaction } from "./reactions.ts";
import { PALETTES } from "./palette.ts";
import { detailFor, unitsPerPx } from "./lod.ts";
import type { Vec } from "./math.ts";
import { GAZE } from "./rig.ts";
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
      const drawn = scene(pose, { size: auni.size, palette: PALETTES.light, id: "a" });
      expect(shapeOf(drawn)).toBe(shape);
      // A mark that can be seen is a line, never a dot (drawing on, or leaving).
      const lines = (node: SvgNode): SvgNode[] =>
        node.tag === "line" ? [node] : (node.children ?? []).flatMap(lines);
      for (const line of lines(drawn)) {
        if (Number(line.attrs.opacity) < 0.3) continue;
        const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((name) => Number(line.attrs[name]));
        expect(Math.hypot(x2! - x1!, y2! - y1!)).toBeGreaterThanOrEqual(
          Number(line.attrs["stroke-width"]),
        );
      }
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

  it("hops 45 units high, its apex at 283 ms, and hangs there a moment", () => {
    const auni = settled("idle");
    auni.react("hop");
    let apex = { at: 0, y: 0 };
    let takeoff = 0;
    let hang = 0;
    for (let at = FRAME; at < 700; at += FRAME) {
      auni.advance(FRAME);
      if (at <= 115) takeoff = Math.max(takeoff, auni.o.bodyY);
      if (auni.o.bodyY < apex.y) apex = { at, y: auni.o.bodyY };
      if (auni.o.bodyY < -40) hang += FRAME;
    }
    expect(takeoff - apex.y).toBeGreaterThan(44);
    expect(takeoff - apex.y).toBeLessThan(46);
    expect(Math.abs(apex.at - 283)).toBeLessThanOrEqual(17);
    expect(hang).toBeGreaterThanOrEqual(100);
  });

  it("lands the body first, the curl's swing after, and lets it rebound only a little", () => {
    const auni = settled("waiting");
    auni.setMood("glad");
    const frames: { air: number; curl: number }[] = [];
    play(auni, 1600, (pose) => frames.push({ air: pose.air, curl: pose.curl[2] }));
    const takeoff = frames.findIndex((frame) => frame.air > 1);
    const contact = frames.findIndex((frame, index) => index > takeoff && frame.air === 0);
    // The tip's droop peaks some frames after the body touches down...
    let peak = contact;
    for (let index = contact; index < contact + 30; index++)
      if (frames[index]!.curl > frames[peak]!.curl) peak = index;
    expect(peak - contact).toBeGreaterThanOrEqual(3);
    // ...and swings back past its rest by a few degrees at most: never flat on the head.
    const rest = auni.poseOf("glad").curl[2];
    const rebound = Math.min(...frames.slice(peak).map((frame) => frame.curl));
    expect(rest - rebound).toBeLessThan(4);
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

describe("blinks keep out of mood changes (the bible, 4.1)", () => {
  /** Transitions that list a blink of their own: T4, T16 and T19. */
  const LISTS = new Set(["idle>thinking", "idle>asleep", "idle>content"]);

  it("starts no blink of its own in the first 600 ms of a transition", () => {
    for (const [from, to] of CHANGES) {
      if (LISTS.has(`${from}>${to}`)) continue;
      // Many seeds and lead-ins, so blinks fall due all around the change.
      for (let seed = 1; seed <= 24; seed++) {
        const auni = new Character({ seed, mood: from });
        play(auni, 1500 + seed * 97);
        auni.setMood(to);
        const start = auni.now;
        const before = auni.habits.lastBlink;
        play(auni, 600);
        const blink = auni.habits.lastBlink;
        if (blink !== before) expect(blink - start).toBeGreaterThanOrEqual(600);
      }
    }
  });

  it("takes a blink under way straight on to shut on the way to happy, never open again first", () => {
    for (const lead of [0, 30, 60, 100, 160]) {
      const auni = settled("waiting");
      auni.habits.blink();
      play(auni, lead);
      auni.setMood("glad");
      let most = 0;
      play(auni, 400, (pose) => {
        const eye = pose.eyes[0];
        if (eye.smile > 0.05) return;
        // Once the lids have come down this far, they never go back up before the arc.
        expect(eye.close).toBeGreaterThanOrEqual(most - 0.02);
        most = Math.max(most, eye.close);
      });
    }
  });
});

describe("the body says sorry with the face (T15)", () => {
  it("sinks the crown 3% by +320 ms, the foot planted, and the curl's tip sags after it", () => {
    const auni = settled("working");
    auni.setMood("sorry");
    const crown: number[] = [];
    const tip: number[] = [];
    const foot: number[] = [];
    play(auni, 1200, (pose) => {
      const marks = landmarks(pose, 96);
      crown.push(marks.top[1]);
      tip.push(marks.curlTip[1] - marks.top[1]);
      foot.push(marks.bottom[1]);
    });
    const frame = (ms: number) => Math.round(ms / FRAME) - 1;
    // The body catches itself after the flinch, then gives way: 3% of its height (390 units).
    const caught = Math.min(...crown.slice(frame(150), frame(260)));
    expect(crown[frame(360)]! - caught).toBeGreaterThanOrEqual(0.03 * 390 * 0.85);
    // The crown has settled by +350 (as it is before the shake at +620) while the tip is still on
    // its way down at +450.
    // (Within a breath: at 96 px a breath moves the crown 2 to 3 px.)
    const settledCrown = crown[frame(600)]!;
    expect(Math.abs(crown[frame(350)]! - settledCrown)).toBeLessThan(3 * detailFor(96).breathing);
    expect(tip[frame(450)]! - tip[frame(350)]!).toBeGreaterThan(1.5);
    // The foot stays planted.
    for (const y of foot) expect(Math.abs(y - foot[0]!)).toBeLessThan(2);
  });
});

describe("gestures you can see at 24 px (the bible, 7 and 9)", () => {
  it("nods its eyes a pixel or more at 24 px", () => {
    const size = 24;
    const auni = settled("idle", { size });
    // Hold the eyes open and still, so only the nod moves them.
    const rest = landmarks(auni.pose(), size).eyes[0]![1];
    auni.react("nod");
    let most = 0;
    play(auni, 460, (pose) => {
      most = Math.max(most, landmarks(pose, size).eyes[0]![1] - rest);
    });
    expect(most / unitsPerPx(size)).toBeGreaterThanOrEqual(1);
  });
});

describe("poses you can read at 24 px (the bible, 5 and 9)", () => {
  const px = (units: number, size: number) => units / unitsPerPx(size);

  it("looks at the caret while listening, and up and to the left while thinking", () => {
    const size = 24;
    const idle = landmarks(settledPose("idle", 1, size), size).eyes;
    const listening = new Character({ seed: 7, mood: "listening", size });
    listening.lookAt({ x: -60, y: 160 });
    play(listening, 1500);
    const toward = landmarks(listening.pose(), size).eyes;
    for (const [index, eye] of toward.entries()) {
      const moved = [eye[0] - idle[index]![0], eye[1] - idle[index]![1]];
      // Toward the caret (down and to the left), by a pixel or more.
      expect(
        px((-60 * moved[0]! + 160 * moved[1]!) / Math.hypot(60, 160), size),
      ).toBeGreaterThanOrEqual(1);
    }
    const mean = (eyes: readonly Vec[], axis: 0 | 1) => (eyes[0]![axis] + eyes[1]![axis]) / 2;
    const rest = idle;
    const thinking = landmarks(settledPose("thinking", 1, size), size).eyes;
    expect(px(mean(rest, 0) - mean(thinking, 0), size)).toBeGreaterThanOrEqual(1);
    expect(px(mean(rest, 1) - mean(thinking, 1), size)).toBeGreaterThanOrEqual(1);
    // And wherever its pondering takes the eyes, they stay up and to the left.
    const ponder = settled("thinking", { size });
    play(ponder, 12_000, (pose, at) => {
      if (at < 1000) return;
      const eyes = landmarks(pose, size).eyes;
      expect(px(mean(rest, 0) - mean(eyes, 0), size)).toBeGreaterThan(0.75);
      expect(px(mean(rest, 1) - mean(eyes, 1), size)).toBeGreaterThan(0.75);
    });
  });

  it("reads in sweeps you can see: 3 px at 96 and 1.5 at 24", () => {
    for (const [size, least] of [
      [96, 3],
      [24, 1.5],
    ] as const) {
      const auni = settled("working", { size });
      let low = Infinity;
      let high = -Infinity;
      play(auni, 6000, (pose) => {
        const [left] = landmarks(pose, size).eyes;
        low = Math.min(low, left![0]);
        high = Math.max(high, left![0]);
      });
      expect(px(high - low, size)).toBeGreaterThanOrEqual(least);
    }
  });

  it("leans toward the pill with the fill, crown first, its foot planted, at 24 px", () => {
    const size = 24;
    const pill = { left: 30, top: 20, width: 80, height: 24 };
    const auni = settled("waiting", { size });
    const rest = landmarks(auni.pose(), size);
    const crowns: number[] = [];
    for (const fill of [0.25, 0.5, 1]) {
      play(auni, 400, () => auni.hold(fill, pill));
      const now = landmarks(auni.pose(), size);
      crowns.push(px(now.top[0] - rest.top[0], size));
      // Its foot stays where it stands (the mark keeps its place beside the words); the crown
      // leads toward the pill.
      const base = px(now.bottom[0] - rest.bottom[0], size);
      expect(Math.abs(base)).toBeLessThan(1);
      expect(crowns.at(-1)!).toBeGreaterThan(base);
    }
    expect(crowns[1]!).toBeGreaterThan(crowns[0]! + 0.2);
    expect(crowns[2]!).toBeGreaterThan(crowns[1]! + 0.2);
    // At full the crown has come 2.5 px or more toward the pill.
    expect(crowns[2]!).toBeGreaterThanOrEqual(2.5);
    // The waiting marks have drawn back as the fill rose.
    for (const mark of auni.pose().marks.attention) expect(mark.to - mark.from).toBeLessThan(0.05);
    // Let go early, and it unwinds.
    auni.hold(0.6, pill);
    auni.release();
    play(auni, 1200, () => auni.hold(0, pill));
    expect(Math.abs(px(landmarks(auni.pose(), size).top[0] - rest.top[0], size))).toBeLessThan(0.5);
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

  it("breathes with no beat to count, whatever the seed", () => {
    for (const seed of [7, 8, 9]) {
      const auni = new Character({ seed, mood: "idle" });
      const lengths: number[] = [];
      let last = -1;
      play(auni, 30_000, () => {
        const length = auni.habits.breathLength;
        if (length !== last) lengths.push(length);
        last = length;
      });
      const mean = lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
      const spread = Math.sqrt(
        lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / lengths.length,
      );
      expect(spread / mean).toBeGreaterThanOrEqual(0.12);
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThanOrEqual(1200);
    }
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
    // The light rises inside Auni; its edge stays as waiting's.
    expect(held.light).toBe(1);
    expect(held.glow).toBeLessThan(rest.glow + 0.1);
    expect(held.bodyY).toBeGreaterThan(rest.bodyY + 1);
    expect(held.lean).toBeGreaterThan(rest.lean + 2);
    expect(held.gaze[0]).toBeGreaterThan(0.3);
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

  it("holds idle's look at a thing below it still, crossfaded in, and never follows the caret", () => {
    // A gate's command, 128 px under a 64 px Auni: looked at well down, as live.
    const size = 64;
    const live = settled("idle", { size });
    live.lookAt({ x: 0, y: 128 });
    play(live, 1500);
    const still = new Character({ seed: 7, size, reducedMotion: true });
    still.lookAt({ x: 0, y: 128 });
    expect(still.layers()).toHaveLength(2);
    play(still, 250);
    const [held] = still.layers();
    expect(held!.pose.gaze[1]).toBeCloseTo(0.9, 3);
    // Where the live one's eyes rest, give or take a micro-saccade.
    expect(Math.abs(held!.pose.gaze[1] - live.pose().gaze[1])).toBeLessThan(0.1);
    // Held, the eyes sit further in the face than the look alone puts them, live and still.
    const glance = settledPose("idle", 1, size, {});
    expect(held!.pose.eyes[0].dy - glance.eyes[0].dy).toBeCloseTo(0.9 * GAZE.held[1], 3);
    expect(Math.abs(live.pose().eyes[0].dy - held!.pose.eyes[0].dy)).toBeLessThan(0.5);
    // A scroll's nudge moves it without a fade.
    still.lookAt({ x: 4, y: 120 });
    expect(still.layers()).toHaveLength(1);
    // Listening's caret moves with every key: held still, the eyes keep the box's look.
    const listening = new Character({ seed: 7, mood: "listening", size, reducedMotion: true });
    listening.lookAt({ x: -200, y: 40 });
    expect(listening.pose().gaze).toEqual(settledPose("listening", 1, size).gaze);
  });

  it("looks squarely at a thing off to one side, its way at full strength", () => {
    // A gate's Copy, down and to the right of a 64 px Auni: its way kept, and far enough to show.
    const auni = new Character({ seed: 7, size: 64, reducedMotion: true });
    auni.lookAt({ x: 114, y: 128 });
    play(auni, 250);
    const [gx, gy] = auni.pose().gaze;
    expect(gx).toBeGreaterThan(0.7);
    expect(gy).toBeGreaterThanOrEqual(0.8);
    expect(auni.pose().eyes[1].dx).toBeGreaterThan(5);
  });

  it("keeps a little of a letdown, and lets it go with a new mood", () => {
    const live = settled("idle", { size: 64 });
    const before = live.pose();
    live.letdown();
    play(live, 4000);
    const kept = live.pose();
    expect(kept.curl[2] - before.curl[2]).toBeGreaterThan(4);
    expect(kept.squash).toBeGreaterThan(before.squash);
    live.setMood("thinking");
    live.setMood("idle");
    play(live, 4000);
    // Let go: none of it kept (the curl itself rides each breath, a degree and more either way).
    expect(live.s.letdown.value).toBeCloseTo(0, 2);
    expect(Math.abs(live.pose().curl[2] - before.curl[2])).toBeLessThan(2);
    // Held still, the kept end is the pose, crossfaded in: the lids a touch lower.
    const still = new Character({ seed: 7, size: 64, reducedMotion: true });
    const open = still.pose().eyes[0].close;
    still.letdown();
    expect(still.layers()).toHaveLength(2);
    play(still, 250);
    expect(still.pose().eyes[0].close).toBeGreaterThan(open + 0.1);
  });

  // A still Auni beside the hold answered it with a light a 20 px mark can't show, so rest, half
  // and full were one picture (move-sheet-2 r1). It holds the hold's pose at the fill instead:
  // only as far as the finger has filled the pill, and nothing moves by itself.
  it("holds the hold's pose at the fill, and moves no further by itself", () => {
    const pill = { left: 300, top: 160, width: 400, height: 52 };
    const auni = new Character({ seed: 7, mood: "waiting", size: 20, reducedMotion: true });
    const rest = auni.pose();
    auni.hold(0.5, pill);
    const half = auni.pose();
    expect(half.light).toBe(0.5);
    // By half it has leaned in most of the way: the crown 6° toward the pill, its face turned
    // down to it, eyes wider; its glow has only begun to gather.
    expect(half.leanTop - rest.leanTop).toBeCloseTo(6, 1);
    expect(half.faceX).toBeGreaterThan(rest.faceX + 10);
    expect(half.faceY).toBeGreaterThan(rest.faceY + 10);
    expect(half.eyes[0].size).toBeGreaterThan(rest.eyes[0].size + 0.15);
    expect(half.glow).toBeGreaterThan(rest.glow + 0.1);
    // It never leaves its place: its foot stays where it stands.
    expect(half.bodyX).toBe(rest.bodyX);
    play(auni, 1000, () => auni.hold(0.5, pill));
    expect(poseToSvg(auni.pose(), { size: 20 })).toBe(poseToSvg(half, { size: 20 }));
    auni.hold(1, pill);
    const full = auni.pose();
    // Full is its own picture: the crown at the calm cap, and the glow, gathering late, well past
    // half's (half and full read as one at chat size, move-sheet-2 r2).
    expect(full.leanTop - rest.leanTop).toBeCloseTo(8, 1);
    expect(full.glow - half.glow).toBeGreaterThan(half.glow - rest.glow);
    // Let go, it is the mood's still pose again.
    auni.release();
    expect(auni.pose().leanTop).toBe(rest.leanTop);
  });
});

describe("a still Auni's look (the bible, 11)", () => {
  // A still turn mark waiting on a card looked at the owner, its eyes a third of a pixel lower
  // than idle's, so it never read as looking at the card under it (move-sheet-2 r1).
  it("looks at the card it waits on, settled, and aims again only for a real move", () => {
    const auni = new Character({ seed: 7, mood: "waiting", size: 20, reducedMotion: true });
    const rest = auni.pose().gaze;
    auni.lookAt({ x: 360, y: 200 });
    const looked = auni.pose().gaze;
    expect(looked[0]).toBeGreaterThan(0.6);
    // Down at it, well down (move-sheet-2 r2: a look across at the card read as idle at 20 px):
    // its eyes a pixel and more below idle's.
    expect(looked[1]).toBeGreaterThanOrEqual(0.8);
    const eyesY = (pose: Pose) => {
      const [left, right] = landmarks(pose, 20).eyes;
      return (left![1] + right![1]) / 2 / unitsPerPx(20);
    };
    expect(eyesY(auni.pose()) - eyesY(settledPose("idle", 1, 20))).toBeGreaterThanOrEqual(1);
    expect(looked[1]).toBeGreaterThan(rest[1]);
    // A scroll of a few pixels leaves the eyes where they were.
    auni.lookAt({ x: 360, y: 190 });
    expect(auni.pose().gaze).toEqual(looked);
    // The card somewhere else, they go to it.
    auni.lookAt({ x: -360, y: 200 });
    expect(auni.pose().gaze[0]).toBeLessThan(-0.6);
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

describe("Auni in the app's sizes (the bible, 19)", () => {
  const px = (units: number, size: number) => units / unitsPerPx(size);
  it("draws its body the size of its box", () => {
    for (const size of [96, 72, 48, 20]) {
      const marks = landmarks(settledPose("idle", 1, size), size);
      // The body's height, crown to foot, is nearly the whole box.
      expect(px(marks.bottom[1] - marks.top[1], size)).toBeGreaterThan(0.9 * size);
    }
  });

  it("breathes 2 to 3 px at 96", () => {
    const auni = settled("idle");
    let low = Infinity;
    let high = -Infinity;
    play(auni, 12_000, (pose) => {
      const crown = landmarks(pose, 96).top[1];
      low = Math.min(low, crown);
      high = Math.max(high, crown);
    });
    expect(px(high - low, 96)).toBeGreaterThanOrEqual(2);
    expect(px(high - low, 96)).toBeLessThanOrEqual(4.5);
  });

  it("wakes slowly enough to see: open by 800 ms, the left eye first, a blink soon after", () => {
    const auni = new Character({ seed: 7, mood: "asleep" });
    play(auni, 1500);
    auni.setMood("idle");
    const opens: [number, number][] = [];
    let blinked = -1;
    let wasOpen = false;
    play(auni, 2400, (pose, at) => {
      opens.push([1 - pose.eyes[0].close, 1 - pose.eyes[1].close]);
      const open = pose.eyes[0].close < 0.2;
      if (at > 900 && wasOpen && pose.eyes[0].close > 0.9 && blinked < 0) blinked = at;
      wasOpen = open || wasOpen;
    });
    const frame = (ms: number) => Math.round(ms / FRAME);
    // Shut until the stir is done, open by 800 ms.
    expect(opens[frame(380)]![0]).toBeLessThan(0.05);
    expect(opens[frame(820)]![0]).toBeGreaterThan(0.9);
    // The right eye a frame behind the left as the lids first lift.
    expect(opens[frame(500)]![0]).toBeGreaterThan(opens[frame(500)]![1] + 0.02);
    // A blink within 0.8 s of the eyes opening.
    expect(blinked).toBeGreaterThan(800);
    expect(blinked).toBeLessThan(1600);
  });

  it("hops about 3 px at 20 px, and shakes its sorry 1 px or more there", () => {
    const size = 20;
    const glad = settled("waiting", { size });
    const rest = landmarks(glad.pose(), size).bottom[1];
    glad.setMood("glad");
    let lift = 0;
    play(glad, 1200, (pose) => {
      lift = Math.max(lift, rest - landmarks(pose, size).bottom[1]);
    });
    expect(px(lift, size)).toBeGreaterThanOrEqual(2.7);
    const sorry = settled("working", { size });
    sorry.setMood("sorry");
    const xs: number[] = [];
    play(sorry, 1600, (pose, at) => {
      if (at > 600) xs.push(landmarks(pose, size).eyes[0]![0]);
    });
    expect(px(Math.max(...xs) - Math.min(...xs), size)).toBeGreaterThanOrEqual(1);
  });

  it("nods as an answer's blocks land while it is still working, and reads in lines at 20 px", () => {
    const size = 20;
    const auni = settled("working", { size, task: "do" });
    const nod = vi.spyOn(auni, "react");
    auni.streamed();
    expect(nod).toHaveBeenCalledWith("nod", 1);
    // Doing, its eyes still step across in lines: a pixel or more from end to end.
    let low = Infinity;
    let high = -Infinity;
    play(auni, 5000, (pose) => {
      const [left] = landmarks(pose, size).eyes;
      low = Math.min(low, left![0]);
      high = Math.max(high, left![0]);
    });
    expect(px(high - low, size)).toBeGreaterThanOrEqual(1);
  });
});
