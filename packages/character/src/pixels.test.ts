import { describe, expect, it } from "vitest";

import type { Vec } from "./math.ts";
import { posePixels, type Raster } from "./pixels.ts";
import { settledPose } from "./pose.ts";
import { landmarks } from "./scene.ts";

const SIZE = 24;
const BLEED = 2;
/** Art units a pixel at 24 (the viewBox is 400 units across, from 100). */
const UNITS = 400 / SIZE;

/** Where an art-units point falls in the raster. */
const toPixel = ([x, y]: Vec): [number, number] => [
  Math.floor((x - 100) / UNITS) + BLEED,
  Math.floor((y - 100) / UNITS) + BLEED,
];

const at = (raster: Raster, x: number, y: number) => {
  const index = (y * raster.width + x) * 4;
  return {
    rgb: [...raster.data.subarray(index, index + 3)],
    cover: raster.data[index + 3]!,
  };
};

/** How light a colour is, 0 (black) to 1. */
const light = ([r, g, b]: readonly number[]) => (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;

const idle = posePixels(settledPose("idle", 1, SIZE), { size: SIZE, bleed: BLEED });

describe("a pose as pixels", () => {
  it("is the box and the bleed round it, Auni inside it, nothing in its corners", () => {
    expect([idle.width, idle.height]).toEqual([SIZE + 2 * BLEED, SIZE + 2 * BLEED]);
    expect(idle.data).toHaveLength(idle.width * idle.height * 4);
    for (const [x, y] of [
      [0, 0],
      [idle.width - 1, 0],
      [0, idle.height - 1],
      [idle.width - 1, idle.height - 1],
    ] as const)
      expect(at(idle, x, y).cover).toBe(0);
    // The middle of the body: whole, and its light blue.
    const middle = at(idle, ...toPixel([300, 380]));
    expect(middle.cover).toBe(1);
    expect(middle.rgb[2]).toBeGreaterThan(middle.rgb[0]!);
  });

  it("puts the eyes' ink where the rig puts them, and shuts them asleep", () => {
    const eyes = landmarks(settledPose("idle", 1, SIZE), SIZE).eyes;
    for (const eye of eyes) expect(light(at(idle, ...toPixel(eye)).rgb)).toBeLessThan(0.2);
    // Asleep, the lids sit low: above where an open eye's middle was is the body again.
    const asleep = posePixels(settledPose("asleep", 1, SIZE), { size: SIZE, bleed: BLEED });
    const [x, y] = toPixel(eyes[1]!);
    expect(light(at(asleep, x, y - 1).rgb)).toBeGreaterThan(0.4);
  });

  it("draws the curl in its lavender, over the head", () => {
    const { curlTip } = landmarks(settledPose("idle", 1, SIZE), SIZE);
    // A pixel in from the tip, toward the root.
    const [x, y] = toPixel(curlTip);
    const curl = at(idle, x - 1, y);
    const head = at(idle, ...toPixel([300, 380]));
    expect(curl.cover).toBe(1);
    // The lavender: its red nearly as strong as its green, where the body's blue is greener.
    expect(curl.rgb[1]! - curl.rgb[0]!).toBeLessThan(head.rgb[1]! - head.rgb[0]! - 10);
  });

  // At 24 px waiting's glow says it; a terminal draws no light, so there its marks do.
  it("draws what reaches past the box into the bleed: an unlit waiting's marks, in cobalt", () => {
    const waiting = posePixels(settledPose("waiting", 1, SIZE), {
      size: SIZE,
      bleed: BLEED,
      unlit: true,
    });
    let cobalt = 0;
    for (let y = 0; y < waiting.height; y++)
      for (let x = 0; x < waiting.width; x++) {
        const { rgb, cover } = at(waiting, x, y);
        if (cover > 0.9 && rgb[2]! > 200 && rgb[0]! < 80) cobalt++;
      }
    expect(cobalt).toBeGreaterThanOrEqual(2);
  });

  it("keeps a light that fades as how much of a pixel it covers, never solid", () => {
    // Waiting's glow lies past the outline, faint: pixels a little covered, none whole.
    const glowing = posePixels(settledPose("waiting", 1, SIZE), { size: SIZE, bleed: BLEED });
    const dark = posePixels(
      { ...settledPose("waiting", 1, SIZE), glow: 0 },
      { size: SIZE, bleed: BLEED },
    );
    let faint = 0;
    for (let y = 0; y < glowing.height; y++)
      for (let x = 0; x < glowing.width; x++)
        if (at(dark, x, y).cover === 0 && at(glowing, x, y).cover > 0) {
          faint++;
          expect(at(glowing, x, y).cover).toBeLessThan(0.5);
        }
    expect(faint).toBeGreaterThan(10);
  });

  it("draws the same pixels for the same pose", () => {
    const again = posePixels(settledPose("idle", 1, SIZE), { size: SIZE, bleed: BLEED });
    expect(again.data).toEqual(idle.data);
  });

  it("draws a dark palette's lifted rim", () => {
    const dark = posePixels(settledPose("idle", 1, SIZE), {
      size: SIZE,
      bleed: BLEED,
      palette: "dark",
    });
    const [x, y] = toPixel([112, 340]);
    expect(light(at(dark, x, y).rgb)).toBeGreaterThan(light(at(idle, x, y).rgb));
  });

  it("pulls an eye's edge toward ink or body as it is sharpened", () => {
    // Pixels round the eyes that are neither ink nor body: a smudge at a few pixels.
    const smudges = (sharpness: number) => {
      const raster = posePixels(settledPose("idle", 1, SIZE), {
        size: SIZE,
        bleed: BLEED,
        sharpness,
      });
      let count = 0;
      for (const eye of landmarks(settledPose("idle", 1, SIZE), SIZE).eyes) {
        const [cx, cy] = toPixel(eye);
        for (let y = cy - 3; y <= cy + 3; y++)
          for (let x = cx - 2; x <= cx + 2; x++) {
            const shade = light(at(raster, x, y).rgb);
            if (shade > 0.15 && shade < 0.4) count++;
          }
      }
      return count;
    };
    expect(smudges(0)).toBeGreaterThan(smudges(0.5));
    expect(smudges(1)).toBe(0);
  });

  it("puts a still face's eyes on whole pixels, so at rest an eye is ink and not a smudge", () => {
    const pose = settledPose("idle", 1, SIZE);
    const [cx, cy] = toPixel(landmarks(pose, SIZE).eyes[0]!);
    const greys = (still: boolean) => {
      const raster = posePixels({ ...pose, still }, { size: SIZE, bleed: BLEED, sharpness: 0.5 });
      let count = 0;
      for (let y = cy - 3; y <= cy + 3; y++)
        for (let x = cx - 2; x <= cx + 2; x++) {
          const shade = light(at(raster, x, y).rgb);
          if (shade > 0.1 && shade < 0.45) count++;
        }
      return count;
    };
    expect(greys(true)).toBeLessThan(greys(false));
    expect(greys(true)).toBeLessThanOrEqual(1);
  });
});
