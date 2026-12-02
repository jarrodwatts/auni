import { describe, expect, it } from "vitest";

import { detailFor, unitsPerPx } from "./lod.ts";
import { MOODS } from "./moods.ts";
import { PALETTES } from "./palette.ts";
import { settledPose } from "./pose.ts";
import { BROWS, EYES } from "./rig.ts";
import { landmarks, scene, type SvgNode } from "./scene.ts";
import { moodToSvg, poseToSvg } from "./svg.ts";

const walk = (node: SvgNode, visit: (node: SvgNode) => void): void => {
  visit(node);
  for (const child of node.children ?? []) walk(child, visit);
};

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
    it(`keeps glad's two arcs apart at ${size} px`, () => {
      const detail = detailFor(size);
      const pose = settledPose("glad", 1, size);
      const [left, right] = landmarks(pose, size).eyes;
      const reach = 25 * detail.arcScale[0] + detail.arc / 2;
      const gap = Math.hypot(right![0] - left![0], right![1] - left![1]) - 2 * reach;
      expect(gap / unitsPerPx(size)).toBeGreaterThanOrEqual(1);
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

describe("the static renderer", () => {
  it("names a picture, or hides decoration", () => {
    expect(moodToSvg("waiting", { size: 64, label: "Auni is waiting on you" })).toContain(
      'aria-label="Auni is waiting on you"',
    );
    expect(moodToSvg("idle", { size: 64 })).toContain('aria-hidden="true"');
  });

  it("draws the dark look with its lifted rim", () => {
    expect(poseToSvg(settledPose("idle"), { size: 96, palette: "dark" })).toContain("#4A88FA");
  });
});
