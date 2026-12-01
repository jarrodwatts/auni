// Auni as a terminal sprite: Tittle, the dot of its name (the web draws it in
// apps/web/components/brand/auni-art.tsx, whose poses these are), worked out into 16 by 16 square
// pixels from the same geometry, two shapes in every pose. Its head is Auni's cobalt and its body
// the terminal's own text colour, so it shows on a light terminal and a dark one alike. There is
// no face: like the web's, all its life is in how it stands.

/**
 * How Auni stands here: sitting back (`idle`), its head dipped a pixel (`bob`, its breath while
 * it waits), straightened with its head high (`done`, a happy moment), and turned into a "!"
 * (`needs-you`, when something only the owner can do is missing).
 */
export type Pose = "idle" | "bob" | "done" | "needs-you";

/** The pixel that is the body: drawn in the terminal's own text colour, not one of ours. */
export const STEM = "stem";

/** The head: Auni's cobalt. */
const COBALT = "2e60fe";

/** Each pose in the web's 100-unit box, standing on y = 97: the body's foot and tilt, the head's centre. */
const POSES: Readonly<
  Record<Pose, { foot: [number, number]; tilt: number; head: [number, number] }>
> = {
  idle: { foot: [40, 97], tilt: -18, head: [56.58, 29.99] },
  bob: { foot: [40, 97], tilt: -18, head: [57.8, 36.2] },
  done: { foot: [42, 97], tilt: -2, head: [63.35, 20.64] },
  "needs-you": { foot: [50, 2], tilt: 180, head: [50, 78] },
};
const HEAD_R = 19;
const STEM_W = 20;
const STEM_L = 44;

export const SPRITE_W = 16;
export const SPRITE_H = 16;

/** How far toward the owner's right its head reaches as it looks, in pixels. */
const LOOK = 1;

/** Whether the box's point `x, y` is on the body or the head of a pose, or neither. */
function partAt(pose: Pose, look: number, x: number, y: number): Pixel {
  const { foot, tilt, head } = POSES[pose];
  const [hx, hy] = [head[0] + (look * LOOK * 100) / SPRITE_W, head[1]];
  if (Math.hypot(x - hx, y - hy) <= HEAD_R) return COBALT;
  // The body: within half its width of the line between its two cap centres.
  const rad = (tilt * Math.PI) / 180;
  const [ux, uy] = [Math.sin(rad), -Math.cos(rad)];
  const [ax, ay] = [foot[0] + (ux * STEM_W) / 2, foot[1] + (uy * STEM_W) / 2];
  const length = STEM_L - STEM_W;
  const along = Math.max(0, Math.min(length, (x - ax) * ux + (y - ay) * uy));
  return Math.hypot(x - (ax + ux * along), y - (ay + uy * along)) <= STEM_W / 2 ? STEM : null;
}

/** A pose's pixels: each is the part covering most of it, sampled 4 by 4. */
function drawn(pose: Pose, look: number): Pixel[][] {
  const unit = 100 / SPRITE_W;
  return Array.from({ length: SPRITE_H }, (_, py) =>
    Array.from({ length: SPRITE_W }, (_, px) => {
      const counts = new Map<Pixel, number>();
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const part = partAt(
            pose,
            look,
            (px + (sx + 0.5) / 4) * unit,
            (py + (sy + 0.5) / 4) * unit,
          );
          counts.set(part, (counts.get(part) ?? 0) + 1);
        }
      const [cobalt, stem] = [counts.get(COBALT) ?? 0, counts.get(STEM) ?? 0];
      return cobalt >= 8 && cobalt >= stem ? COBALT : stem >= 8 ? STEM : null;
    }),
  );
}

/** One pixel's colour as "rrggbb", `STEM` for the body, or null where Auni isn't. */
export type Pixel = string | null;

/**
 * Auni's pixels in a pose, its head a pixel toward where it looks, and squashed (`squash` > 0,
 * shorter, as it lands or crouches) or stretched (< 0, as it leaps), from its feet. Rows run top
 * to bottom.
 */
export function spritePixels({
  pose,
  look = 0,
  squash = 0,
}: {
  readonly pose: Pose;
  readonly look?: -1 | 0 | 1;
  readonly squash?: number;
}): Pixel[][] {
  const rows = drawn(pose, look);
  if (squash === 0) return rows;
  // Squashed, Auni loses rows from the top and keeps its width; stretched, it gains them.
  const height = Math.max(4, Math.round(SPRITE_H * (1 - squash * 0.25)));
  return Array.from({ length: height }, (_, y) => {
    const from = Math.min(SPRITE_H - 1, Math.floor((y * SPRITE_H) / height));
    return [...rows[from]!];
  });
}
