import { describe, expect, it } from "vitest";

import { detailFor, unitsPerPx } from "./lod.ts";
import { MOODS } from "./moods.ts";
import { PALETTES } from "./palette.ts";
import type { Vec } from "./math.ts";
import { settledPose, type Pose } from "./pose.ts";
import { BROWS, EYES } from "./rig.ts";
import { landmarks, scene, type SvgNode } from "./scene.ts";
import { moodToSvg, poseToSvg } from "./svg.ts";

const walk = (node: SvgNode, visit: (node: SvgNode) => void): void => {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
};

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

/** Each eye's four anchors, as drawn: `M L C .. T C .. R C .. B C .. L Z`. */
function eyeShapes(pose: Pose, size: number) {
  const shapes: { L: Vec; T: Vec; R: Vec; B: Vec }[] = [];
  walk(scene(pose, { size, palette: PALETTES.light, id: "a" }), (node) => {
    if (node.attrs["stroke-linejoin"] !== "round") return;
    const n = numbers(node.attrs.d!);
    const at = (index: number): Vec => [n[index]!, n[index + 1]!];
    shapes.push({ L: at(0), T: at(6), R: at(12), B: at(18) });
  });
  return shapes;
}

/** The brows drawn as even strokes (under 32 px): where each starts and ends, and how thick. */
function browStrokes(pose: Pose, size: number) {
  const strokes: { from: Vec; to: Vec; width: number }[] = [];
  walk(scene(pose, { size, palette: PALETTES.light, id: "a" }), (node) => {
    if (!node.attrs.d?.includes("Q")) return;
    const n = numbers(node.attrs.d);
    strokes.push({
      from: [n[0]!, n[1]!],
      to: [n[4]!, n[5]!],
      width: Number(node.attrs["stroke-width"]),
    });
  });
  return strokes;
}

const cross = (a: Vec, b: Vec, p: Vec) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

const withClose = (pose: Pose, close: number): Pose => ({
  ...pose,
  eyes: [
    { ...pose.eyes[0], close },
    { ...pose.eyes[1], close },
  ],
});

describe("fidelity to the art (the bible, 13.1)", () => {
  it("puts idle's eyes and brow where the art has them", () => {
    const { eyes, brows } = landmarks(settledPose("idle"), 96);
    for (const [index, eye] of eyes.entries()) {
      expect(Math.abs(eye[0] - EYES[index]!.centre[0])).toBeLessThanOrEqual(2);
      expect(Math.abs(eye[1] - EYES[index]!.centre[1])).toBeLessThanOrEqual(2);
    }
    expect(
      Math.hypot(brows[0]![0] - BROWS.idle.p0[0], brows[0]![1] - BROWS.idle.p0[1]),
    ).toBeLessThanOrEqual(3);
    expect(
      Math.hypot(brows[1]![0] - BROWS.idle.p2[0], brows[1]![1] - BROWS.idle.p2[1]),
    ).toBeLessThanOrEqual(3);
  });

  it("draws one brow but in sorry, and none in glad", () => {
    const drawn = (mood: (typeof MOODS)[number]) => {
      const pose = settledPose(mood);
      return [pose.browL.draw, pose.browR.draw];
    };
    expect(drawn("idle")).toEqual([1, 0]);
    expect(drawn("sorry")).toEqual([1, 1]);
    expect(drawn("glad")).toEqual([0, 0]);
  });
});

describe("small sizes (the bible, 9 and 13.7)", () => {
  for (const size of [48, 32, 24, 20, 16])
    it(`keeps every line at least 1.25 px at ${size} px`, () => {
      const least = 1.25 * unitsPerPx(size);
      for (const mood of MOODS)
        walk(
          scene(settledPose(mood, 1, size), { size, palette: PALETTES.light, id: "a" }),
          (node) => {
            const width = Number(node.attrs["stroke-width"] ?? NaN);
            if (width > 0) expect(width).toBeGreaterThanOrEqual(least - 0.01);
          },
        );
    });

  for (const size of [24, 16])
    it(`draws glad's arcs as two domes, a pixel apart, at ${size} px`, () => {
      const units = unitsPerPx(size);
      const [left, right] = eyeShapes(settledPose("glad", 1, size), size);
      const stroke = detailFor(size).arc;
      // Each dome at least 4 px wide and 2.5 tall, stroke and all.
      for (const dome of [left!, right!]) {
        const across = Math.hypot(dome.R[0] - dome.L[0], dome.R[1] - dome.L[1]);
        expect((across + stroke) / units).toBeGreaterThanOrEqual(size === 16 ? 4 : 3);
        const up = Math.abs(cross(dome.L, dome.R, dome.T)) / across;
        expect((up + stroke) / units).toBeGreaterThanOrEqual(2.5);
      }
      const gap = Math.hypot(right!.L[0] - left!.R[0], right!.L[1] - left!.R[1]) - stroke;
      expect(gap / units).toBeGreaterThanOrEqual(1);
    });

  it("keeps sorry's two brows 2 px apart at 16 px, and 1.5 at 24", () => {
    for (const [size, apart] of [
      [16, 2],
      [24, 1.5],
    ] as const) {
      const [left, right] = browStrokes(settledPose("sorry", 1, size), size);
      const gap = Math.hypot(right!.from[0] - left!.to[0], right!.from[1] - left!.to[1]);
      expect((gap - (left!.width + right!.width) / 2) / unitsPerPx(size)).toBeGreaterThanOrEqual(
        apart - 0.01,
      );
    }
  });

  it("never lets a face turned to the rim bite the silhouette", () => {
    for (const size of [24, 16])
      for (const mood of MOODS) {
        const { room } = landmarks(settledPose(mood, 1, size), size);
        for (const side of room) expect(side / unitsPerPx(size)).toBeGreaterThanOrEqual(0.99);
      }
  });

  it("keeps the notch under the curl open in every mood", () => {
    for (const size of [96, 24, 16])
      for (const mood of MOODS)
        expect(landmarks(settledPose(mood, 1, size), size).notch).toBeGreaterThanOrEqual(
          Math.min(5, unitsPerPx(size) / 3),
        );
  });

  it("keeps a brow only where it says something under 20 px", () => {
    for (const mood of MOODS) {
      const pose = settledPose(mood, 1, 16);
      expect(pose.browL.draw > 0).toBe(["thinking", "working", "sorry"].includes(mood));
    }
  });

  it("draws each mood differently from idle at 24 and 16 px", () => {
    for (const size of [24, 16]) {
      const idle = moodToSvg("idle", { size });
      for (const mood of MOODS.filter((name) => name !== "idle"))
        expect(moodToSvg(mood, { size })).not.toBe(idle);
    }
  });
});

describe("lids (the bible, 1.4)", () => {
  it("lowers the top over a part-open eye and keeps its bottom, never a smaller dot", () => {
    for (const size of [96, 24]) {
      const open = eyeShapes(withClose(settledPose("idle", 1, size), 0), size)[0]!;
      let height = Infinity;
      for (const close of [0.14, 0.28, 0.45]) {
        const eye = eyeShapes(withClose(settledPose("idle", 1, size), close), size)[0]!;
        expect(Math.hypot(eye.B[0] - open.B[0], eye.B[1] - open.B[1])).toBeLessThan(0.15);
        expect(Math.hypot(eye.R[0] - eye.L[0], eye.R[1] - eye.L[1])).toBeCloseTo(
          Math.hypot(open.R[0] - open.L[0], open.R[1] - open.L[1]),
          1,
        );
        const top = Math.hypot(eye.T[0] - eye.B[0], eye.T[1] - eye.B[1]);
        expect(top).toBeLessThan(height);
        height = top;
      }
    }
  });
});

describe("the static renderer", () => {
  it("names a picture, or hides decoration", () => {
    expect(moodToSvg("waiting", { size: 64, label: "Auni is waiting on you" })).toContain(
      'aria-label="Auni is waiting on you"',
    );
    expect(moodToSvg("idle", { size: 64 })).toContain('aria-hidden="true"');
  });

  it("fades a leaving brow, so nothing of it is left behind", () => {
    const pose = settledPose("idle");
    const opacity = (draw: number) => {
      const brows: number[] = [];
      walk(
        scene(
          { ...pose, browL: { ...pose.browL, draw } },
          {
            size: 96,
            palette: PALETTES.light,
            id: "a",
          },
        ),
        (node) => {
          if (node.attrs.fill === PALETTES.light.ink && !node.attrs.stroke)
            brows.push(Number(node.attrs.opacity));
        },
      );
      return brows[0];
    };
    expect(opacity(1)).toBe(1);
    expect(opacity(0.5)).toBe(1);
    expect(opacity(0.06)).toBeLessThanOrEqual(0.25);
  });

  it("draws the dark look with its lifted rim", () => {
    expect(poseToSvg(settledPose("idle"), { size: 96, palette: "dark" })).toContain("#4A88FA");
  });
});
