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
    const line = node.attrs["stroke-linecap"] === "butt";
    if (!node.attrs.d?.includes("Q") && !line) return;
    const n = numbers(node.attrs.d!);
    strokes.push({
      from: [n[0]!, n[1]!],
      to: line ? [n[2]!, n[3]!] : [n[4]!, n[5]!],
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
    it(`keeps every line at least 1.25 px at ${size} px (a mark on the pixel grid, exactly 1)`, () => {
      const units = unitsPerPx(size);
      for (const mood of MOODS)
        walk(
          scene(settledPose(mood, 1, size), { size, palette: PALETTES.light, id: "a" }),
          (node) => {
            const width = Number(node.attrs["stroke-width"] ?? NaN);
            if (!(width > 0)) return;
            if (node.tag === "line" && detailFor(size).pixelMarks)
              expect(width).toBeCloseTo(units, 1);
            else expect(width).toBeGreaterThanOrEqual(1.25 * units - 0.01);
          },
        );
    });

  // At 20 to 31 px a tick beside Auni read as a speck of dust (move-sheet-2 r2): the glow says it
  // there. At 16 px, with no glow, two ticks do.
  it("draws no marks at 20 to 31 px, and at 16 each set as two ticks of three whole pixels", () => {
    for (const size of [24, 20, 16]) {
      const units = unitsPerPx(size);
      const [vx, vy] = detailFor(size).view;
      for (const mood of ["waiting", "glad"] as const) {
        const ticks: Vec[][] = [];
        let shift: Vec = [0, 0];
        walk(
          scene(settledPose(mood, 1, size), { size, palette: PALETTES.light, id: "a" }),
          (node) => {
            const moved = node.attrs.transform?.match(/^translate\((\S+) (\S+)\)$/);
            if (moved) shift = [Number(moved[1]), Number(moved[2])];
            const pixels = (node.children ?? []).filter(
              (child) => child.tag === "rect" && Number(child.attrs.opacity) > 0,
            );
            if (node.tag === "g" && pixels.length > 0)
              ticks.push(pixels.map((rect) => [Number(rect.attrs.x), Number(rect.attrs.y)]));
          },
        );
        expect(ticks).toHaveLength(detailFor(size).marks.length);
        // At 16 px each step is two pixels side by side, so a tick is one unbroken stroke.
        const wide = detailFor(size).tickWidth;
        const steps = ticks.map((all) => {
          expect(all).toHaveLength(3 * wide);
          for (let k = 0; k < 3 && wide === 2; k++) {
            const [a, b] = [all[2 * k]!, all[2 * k + 1]!];
            expect(Math.abs(b[0] - a[0]) / units).toBeCloseTo(1, 1);
            expect(b[1]).toBeCloseTo(a[1], 1);
          }
          const tick = all.filter((_, index) => index % wide === 0);
          // On the grid: each pixel's corner on a pixel's corner.
          for (const [x, y] of tick) {
            const gx = (x + shift[0] - vx) / units;
            const gy = (y + shift[1] - vy) / units;
            expect(Math.abs(gx - Math.round(gx))).toBeLessThan(0.02);
            expect(Math.abs(gy - Math.round(gy))).toBeLessThan(0.02);
          }
          // A diagonal, one pixel a step.
          const step: Vec = [
            (tick[1]![0] - tick[0]![0]) / units,
            (tick[1]![1] - tick[0]![1]) / units,
          ];
          expect(Math.abs(step[0])).toBeCloseTo(1, 1);
          expect(Math.abs(step[1])).toBeCloseTo(1, 1);
          return step;
        });
        if (size >= 20) {
          expect(ticks).toHaveLength(0);
          continue;
        }
        // Parallel, and a clear pixel between them.
        expect(steps[0]![0]).toBeCloseTo(steps[1]![0], 1);
        expect(steps[0]![1]).toBeCloseTo(steps[1]![1], 1);
        const across: Vec = [-steps[0]![1], steps[0]![0]];
        const gap =
          ((ticks[1]![1]![0] - ticks[0]![1]![0]) * across[0] +
            (ticks[1]![1]![1] - ticks[0]![1]![1]) * across[1]) /
          units;
        expect(Math.abs(gap)).toBeGreaterThan(3.95);
      }
    }
  });

  // A renderer that draws no light (the terminal's) has no glow to say waiting at 20 to 31 px.
  it("draws an unlit Auni with no glow, and its marks where its size leaves them to the glow", () => {
    const drawn = (unlit: boolean) => {
      const tree = scene(settledPose("waiting", 1, 24), {
        size: 24,
        palette: PALETTES.light,
        id: "a",
        unlit,
      });
      const seen = { glow: 0, ticks: [] as number[] };
      walk(tree, (node) => {
        if (node.attrs.fill === PALETTES.light.glow) seen.glow++;
        const pixels = (node.children ?? []).filter(
          (child) => child.tag === "rect" && Number(child.attrs.opacity) > 0,
        );
        // Each a stroke of three steps, two pixels a step.
        if (node.tag === "g" && pixels.length > 0) seen.ticks.push(pixels.length);
      });
      return seen;
    };
    expect(drawn(false)).toEqual({ glow: 1, ticks: [] });
    expect(drawn(true)).toEqual({ glow: 0, ticks: [6, 6] });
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

describe("the quiet moods (round 3)", () => {
  const height = (eye: { T: Vec; B: Vec }) => Math.hypot(eye.T[0] - eye.B[0], eye.T[1] - eye.B[1]);

  it("draws content's eyes as the cheeks coming up: a quarter shorter, the top where idle's is", () => {
    const idle = eyeShapes(settledPose("idle"), 96);
    const content = eyeShapes(settledPose("content"), 96);
    for (const index of [0, 1]) {
      const stroke = 9;
      const ratio = (height(content[index]!) + stroke) / (height(idle[index]!) + stroke);
      expect(ratio).toBeGreaterThan(0.7);
      expect(ratio).toBeLessThan(0.8);
      // The top stays (only the face's small settle moves it); the bottom comes up.
      expect(Math.abs(content[index]!.T[1] - idle[index]!.T[1])).toBeLessThan(4);
      expect(idle[index]!.B[1] - content[index]!.B[1]).toBeGreaterThan(8);
    }
    // At 24 px, still a pixel shorter.
    const small = (mood: "idle" | "content") => eyeShapes(settledPose(mood, 1, 24), 24)[0]!;
    expect((height(small("idle")) - height(small("content"))) / unitsPerPx(24)).toBeGreaterThan(1);
  });

  it("shuts away's eyes as two clean lids of nearly one length, set high", () => {
    const [left, right] = eyeShapes(settledPose("away"), 96);
    const length = (eye: { L: Vec; R: Vec }) =>
      Math.hypot(eye.R[0] - eye.L[0], eye.R[1] - eye.L[1]) + 9;
    const [a, b] = [length(left!), length(right!)];
    expect(Math.min(a, b) / Math.max(a, b)).toBeGreaterThanOrEqual(0.7);
    // Higher on the face than asleep's lids, at every size.
    for (const size of [96, 24, 16]) {
      const away = landmarks(settledPose("away", 1, size), size).eyes;
      const asleep = landmarks(settledPose("asleep", 1, size), size).eyes;
      expect(asleep[0]![1] - away[0]![1]).toBeGreaterThan(unitsPerPx(size));
    }
  });
});

describe("the fold under the curl (the bible, 10)", () => {
  it("is one crisp shape and one soft shadow, never stacked copies", () => {
    const folds: SvgNode[] = [];
    let turned = 0;
    walk(
      scene(settledPose("idle", 1, 400), { size: 400, palette: PALETTES.light, id: "a" }),
      (node) => {
        if (node.attrs.fill === "url(#a-fold)") folds.push(node);
        if (node.tag === "use" && node.attrs.transform?.startsWith("rotate(")) turned += 1;
      },
    );
    expect(folds).toHaveLength(1);
    expect(turned).toBe(0);
  });

  it("starts as nothing at the root, inside the crown", () => {
    const tree = scene(settledPose("idle", 1, 400), {
      size: 400,
      palette: PALETTES.light,
      id: "a",
    });
    let first: string | undefined;
    walk(tree, (node) => {
      if (node.attrs.id === "a-fold") first = node.children?.[0]?.attrs["stop-opacity"];
    });
    expect(first).toBe("0");
  });
});

describe("the static renderer", () => {
  it("names a picture, or hides decoration", () => {
    expect(moodToSvg("waiting", { size: 64, label: "Auni is waiting on you" })).toContain(
      'aria-label="Auni is waiting on you"',
    );
    expect(moodToSvg("idle", { size: 64 })).toContain('aria-hidden="true"');
  });

  it("fades a brow in and out, so it is never a lone dot", () => {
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
    expect(opacity(0.6)).toBe(1);
    // A fifth of a brow or less is a dot at its end: nothing is drawn.
    expect(opacity(0.2)).toBe(0);
    expect(opacity(0.06)).toBe(0);
  });

  it("draws the dark look with its lifted rim", () => {
    expect(poseToSvg(settledPose("idle"), { size: 96, palette: "dark" })).toContain("#4A88FA");
  });
});
