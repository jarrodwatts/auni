import { Character, type Mood } from "@auni/character/headless";
import { describe, expect, it } from "vitest";

import { SPRITE_COLUMNS, SPRITE_ROWS, SPRITE_SIZE, spritePixels, type Pixel } from "./sprite.ts";

/** A mood settled: the engine's Auni at the terminal's size, after its change has played. */
function settled(mood: Mood) {
  const auni = new Character({ mood, size: SPRITE_SIZE, seed: 7 });
  auni.advance(1_500);
  return auni.pose();
}

const shade = (hex: string) => {
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
};

const drawn = (pixels: Pixel[][], x: number, y: number) => Boolean(pixels[y]?.[x]);

describe("Auni in the terminal", () => {
  it("is the engine's Auni, a pixel a character across and two down, each one solid or empty", () => {
    const pixels = spritePixels(settled("idle"));
    expect(pixels).toHaveLength(SPRITE_ROWS * 2);
    for (const row of pixels) {
      expect(row).toHaveLength(SPRITE_COLUMNS);
      for (const pixel of row) if (pixel) expect(pixel).toMatch(/^[0-9a-f]{6}$/u);
    }
    // About the drop's area in its box: most of the middle drawn, the corners empty.
    const count = pixels.flat().filter(Boolean).length;
    expect(count).toBeGreaterThan(SPRITE_SIZE * SPRITE_SIZE * 0.55);
    expect(count).toBeLessThan(SPRITE_SIZE * SPRITE_SIZE * 0.85);
    expect(pixels[0]![0]).toBeNull();
  });

  it("has dark eyes in a light body", () => {
    const shades = spritePixels(settled("idle"))
      .flat()
      .filter((pixel): pixel is string => pixel !== null)
      .map(shade);
    expect(shades.filter((value) => value < 0.15).length).toBeGreaterThanOrEqual(8);
    expect(shades.filter((value) => value > 0.5).length).toBeGreaterThan(200);
  });

  it("draws no glow: a light that fades into a background it can't see", () => {
    const waiting = settled("waiting");
    expect(waiting.glow).toBeGreaterThan(0);
    expect(spritePixels(waiting)).toEqual(spritePixels({ ...waiting, glow: 0 }));
  });

  it("leaves no pixel alone on the outline, but keeps a mark's", () => {
    for (const mood of ["idle", "asleep", "thinking", "working", "sorry"] satisfies Mood[]) {
      const pixels = spritePixels(settled(mood));
      pixels.forEach((row, y) =>
        row.forEach((pixel, x) => {
          if (!pixel) return;
          const touching = [
            drawn(pixels, x - 1, y),
            drawn(pixels, x + 1, y),
            drawn(pixels, x, y - 1),
            drawn(pixels, x, y + 1),
          ].filter(Boolean).length;
          expect(touching, `${mood} at ${x},${y}`).toBeGreaterThan(0);
        }),
      );
    }
    // Waiting's tick, three pixels touching only at their corners, stays.
    const marks = spritePixels(settled("waiting"))
      .flat()
      .filter(
        (pixel) =>
          pixel &&
          Number.parseInt(pixel.slice(4), 16) > 200 &&
          Number.parseInt(pixel.slice(0, 2), 16) < 80,
      );
    expect(marks.length).toBeGreaterThanOrEqual(2);
  });

  it("holds its outline on a white terminal: no edge as pale as its lightest inside", () => {
    const pixels = spritePixels(settled("idle"));
    let palestEdge = 0;
    let palestInside = 0;
    pixels.forEach((row, y) =>
      row.forEach((pixel, x) => {
        if (!pixel) return;
        const edge = ![
          drawn(pixels, x - 1, y),
          drawn(pixels, x + 1, y),
          drawn(pixels, x, y - 1),
          drawn(pixels, x, y + 1),
        ].every(Boolean);
        if (edge) palestEdge = Math.max(palestEdge, shade(pixel));
        else palestInside = Math.max(palestInside, shade(pixel));
      }),
    );
    expect(palestEdge).toBeLessThan(0.82);
    expect(palestInside).toBeGreaterThan(palestEdge);
  });

  it("is the same picture for the same pose", () => {
    expect(spritePixels(settled("thinking"))).toEqual(spritePixels(settled("thinking")));
  });
});
