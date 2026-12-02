import { posePixels, type Pose } from "@auni/character/headless";

// Auni in the terminal: the page's Auni, the same rig and the same drawing (the engine's
// `posePixels`), at a size whose detail is drawn for a handful of pixels, two pixels to a
// character with half blocks (scene.ts). Every pixel is solid: a terminal's background may be
// light or dark and nothing here can see it, so an edge can't fade into it. A pixel is Auni where
// Auni covers most of it, and its glow, a light that only exists by fading into what is behind,
// is left to the page. Where its edge is pale (the warm cheek low on the right), the edge's
// pixel deepens a little toward the curl's lavender, so its outline holds on a white terminal
// as the page's soft edge does.
//
//    ▄▄▄▄██▀▀▀▀▄            one character: ▀ the upper pixel's colour over the lower's
//   ██▀▀ ▀▀██████▄
//   ██  █  █ ████▀

/** Auni's box, in pixels: the size the engine picks its detail for (24 is its 20 to 31 px). */
export const SPRITE_SIZE = 24;
/** Pixels round the box, for what Auni draws past it: its marks, a perk, a lean. */
const BLEED = 2;
/** Characters across: one a pixel. */
export const SPRITE_COLUMNS = SPRITE_SIZE + 2 * BLEED;
/** Characters down, two pixels each: the box and the room above it (none under its foot). */
export const SPRITE_ROWS = (SPRITE_SIZE + BLEED) / 2;

/** A pixel's colour as "rrggbb", or null where Auni isn't. */
export type Pixel = string | null;

/**
 * How crisp the eyes' and brow's edges are (the engine's `sharpness`): crisp enough that a pixel
 * an eye half covers isn't a smudge, soft enough that the eyes stay ovals and not blocks.
 */
const SHARPNESS = 0.5;
/** How much of a pixel Auni covers for it to be drawn: most of it. */
const SOLID = 0.5;
/**
 * Covered less than this, a pixel that only juts from the outline is left out: one touching at
 * most one other, or a bump of one or two standing a pixel proud of the edge (a corner of the
 * curve caught by the pixel grid), which reads as a lump on a round body. A mark, laid whole on
 * the grid, covers its pixels fully and stays.
 */
const JUT = 0.8;

/** Auni's pixels in `pose`, rows top to bottom: `SPRITE_COLUMNS` by `2 × SPRITE_ROWS`. */
export function spritePixels(pose: Pose): Pixel[][] {
  const raster = posePixels(pose, {
    size: SPRITE_SIZE,
    bleed: BLEED,
    sharpness: SHARPNESS,
    unlit: true,
  });
  const { width } = raster;
  const height = SPRITE_ROWS * 2;
  const cover = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : raster.data[(y * width + x) * 4 + 3]!;
  const solid = (x: number, y: number) => cover(x, y) > SOLID;
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x): Pixel => {
      const covered = cover(x, y);
      if (covered <= SOLID) return null;
      const neighbours = [solid(x - 1, y), solid(x + 1, y), solid(x, y - 1), solid(x, y + 1)];
      const drawn = neighbours.filter(Boolean).length;
      if (covered < JUT && (drawn <= 1 || bump(solid, x, y))) return null;
      const at = (y * width + x) * 4;
      const colour = [0, 1, 2].map((channel) => raster.data[at + channel]!);
      return hex(drawn < 4 ? edged(colour) : colour);
    }),
  );
}

/**
 * Whether the pixel at (x, y) is in a bump on the outline: a run of one or two pixels along an
 * edge, a pixel further out than the edge either side of it.
 */
function bump(solid: (x: number, y: number) => boolean, x: number, y: number): boolean {
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const) {
    // Out (dx, dy) is empty and in is drawn: (x, y) is on this edge.
    if (solid(x + dx, y + dy) || !solid(x - dx, y - dy)) continue;
    // Along the edge, both ways, while the pixels stay on it.
    const [ax, ay] = [dy, dx];
    const onEdge = (cx: number, cy: number) => solid(cx, cy) && !solid(cx + dx, cy + dy);
    let run = 1;
    let ends = 0;
    for (const way of [1, -1]) {
      let [cx, cy] = [x + way * ax, y + way * ay];
      while (onEdge(cx, cy) && run <= 2) {
        run++;
        [cx, cy] = [cx + way * ax, cy + way * ay];
      }
      // The run ends where the edge steps back in: nothing there, the body a pixel inward.
      if (!solid(cx, cy) && solid(cx - dx, cy - dy)) ends++;
    }
    if (run <= 2 && ends === 2) return true;
  }
  return false;
}

/** The lavender a pale edge deepens toward: the curl's own middle. */
const RIM = [0x7b, 0x91, 0xf8];

/** An edge pixel, deepened toward the rim as far as it is pale; Auni's blues stay as they are. */
function edged(colour: readonly number[]): number[] {
  const linear = colour.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
  const t = 0.45 * Math.min(1, Math.max(0, (luminance - 0.5) / 0.3));
  return colour.map((value, channel) => value + (RIM[channel]! - value) * t);
}

/**
 * Each channel in steps of this: finer than the eye tells apart in a few pixels, and coarse
 * enough that a breath moving Auni less than a pixel leaves most of it as it was, so a frame
 * rewrites only the rows that really changed.
 */
const STEP = 4;

const hex = (colour: readonly number[]): string =>
  colour
    .map((value) =>
      Math.min(255, Math.round(value / STEP) * STEP)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
