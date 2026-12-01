import { useId, type CSSProperties } from "react";

import type { AuniState } from "./auni";

/**
 * Auni's art, Tittle: the dot of its own name, alive (the council's final pick, round 3; its
 * sheet is ~/scratch/auni-brand/round3/mascot/final). The head is a cobalt circle, the body an
 * ink capsule (paper white in the dark), and there is no face: like a desk lamp, all its life is
 * in how it stands and moves. This file is the drawing and its seven poses; auni.css moves it.
 *
 *   auni-follow                the whole figure, leaning toward a point it watches
 *     auni-body                the body's pose: its foot, then its tilt about it
 *       auni-body-move         the body's loop, relative to its pose (a breath, the hop)
 *         auni-stem            the capsule, drawn up from its foot
 *         auni-fill            the hold's cobalt, rising through it from the head end
 *     auni-crane               the head reaching a little further toward that point
 *       auni-head              the head's pose: its centre
 *         auni-head-move       the head's loop, relative to its pose (a bob, a tap, the drop)
 *
 * Every part is placed by a CSS transform, so a change of state tweens one pose into the next.
 */

/** The box the art is drawn in, 100 units a side; everything stands on y = 97. */
export const AUNI_VIEW_BOX = "0 0 100 100";

/** The head's radius, and the body's width and length, in the box's units. */
export const HEAD_R = 19;
export const STEM_W = 20;
export const STEM_L = 44;

/**
 * How a pose is built: the body stands on its foot (the middle of its bottom edge) and tilts
 * `tilt` degrees about it (negative is back, top to the left; 180 is upside down). The head is
 * `gap` units clear of the centre of the body's top cap, in the direction `neck` (degrees from
 * straight up, positive forward), or sits at `head` outright.
 */
type Build = {
  readonly foot: readonly [number, number];
  readonly tilt: number;
} & (
  { readonly neck: number; readonly gap: number } | { readonly head: readonly [number, number] }
);

/** A pose as it's drawn: the body's foot and tilt, and the head's centre. */
export interface Pose {
  readonly foot: readonly [number, number];
  readonly tilt: number;
  readonly head: readonly [number, number];
}

const FLOOR = 97;

/** The seven poses, the sheet's own numbers (its states.svg). */
const BUILDS: Readonly<Record<AuniState, Build>> = {
  /** Sits back 18°, head craned forward over its feet. */
  idle: { foot: [40, FLOOR], tilt: -18, neck: 38, gap: 15 },
  /** Reclines further, head up and behind the body: looking off. */
  thinking: { foot: [53, FLOOR], tilt: -27, neck: -10, gap: 16 },
  /** Tipped forward, head over the line: it taps. */
  working: { foot: [32, FLOOR], tilt: 15, neck: 45, gap: 13 },
  /** Upside down, the head on the floor: a "!", the only upright pose. */
  "needs-you": {
    foot: [50, FLOOR - 2 * HEAD_R - 13 - STEM_L],
    tilt: 180,
    head: [50, FLOOR - HEAD_R],
  },
  /** The top of the hop: straightened, head highest, the widest gap. */
  done: { foot: [42, FLOOR], tilt: -2, neck: 28, gap: 19 },
  /** Bent toward the head it dropped. */
  oops: { foot: [19, FLOOR], tilt: 22, head: [75, FLOOR - HEAD_R] },
  /** Lying flat, the head resting at the end of its body. */
  asleep: { foot: [47, FLOOR - STEM_W / 2], tilt: -90, head: [47 + 13 + HEAD_R, FLOOR - HEAD_R] },
};

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const round = (n: number) => Math.round(n * 100) / 100;
/** Which way is "up" for a body tilted `degrees`. */
const up = (degrees: number) => [Math.sin(rad(degrees)), -Math.cos(rad(degrees))] as const;

/** The centre of the body's top cap, where the neck starts. */
export function capOf({ foot, tilt }: Pick<Pose, "foot" | "tilt">): readonly [number, number] {
  const [ux, uy] = up(tilt);
  const reach = STEM_L - STEM_W / 2;
  return [foot[0] + ux * reach, foot[1] + uy * reach];
}

function resolve(build: Build): Pose {
  if ("head" in build) return build;
  const [cx, cy] = capOf(build);
  const [nx, ny] = up(build.neck);
  const reach = STEM_W / 2 + build.gap + HEAD_R;
  return { ...build, head: [round(cx + nx * reach), round(cy + ny * reach)] };
}

export const POSES: Readonly<Record<AuniState, Pose>> = Object.fromEntries(
  Object.entries(BUILDS).map(([state, build]) => [state, resolve(build)]),
) as Record<AuniState, Pose>;

const bodyAt = ({ foot, tilt }: Pose): CSSProperties => ({
  transform: `translate(${foot[0]}px, ${foot[1]}px) rotate(${tilt}deg)`,
});
const headAt = ({ head }: Pose): CSSProperties => ({
  transform: `translate(${head[0]}px, ${head[1]}px)`,
});

/**
 * Tittle in `state`. With `fill` the body carries the hold's cobalt (`--auni-fill`, 0 to 1, set
 * by `<Auni>`), clipped to the capsule so its round ends stay round at every amount.
 */
export function AuniArt({ state, fill }: { readonly state: AuniState; readonly fill: boolean }) {
  const clip = `auni-clip-${useId().replaceAll(":", "")}`;
  const pose = POSES[state];
  const capsule = {
    x: -STEM_W / 2,
    width: STEM_W,
    height: STEM_L,
    rx: STEM_W / 2,
  };
  return (
    <g className="auni-follow">
      <g className="auni-body" style={bodyAt(pose)}>
        <g className="auni-body-move">
          <rect className="auni-stem" y={-STEM_L} {...capsule} />
          {fill ? (
            <>
              <clipPath id={clip}>
                <rect y={-STEM_L} {...capsule} />
              </clipPath>
              <g clipPath={`url(#${clip})`}>
                <rect className="auni-fill" y={-2 * STEM_L} {...capsule} rx={0} />
              </g>
            </>
          ) : null}
        </g>
      </g>
      <g className="auni-crane">
        <g className="auni-head" style={headAt(pose)}>
          <g className="auni-head-move">
            <circle className="auni-dot" r={HEAD_R} />
          </g>
        </g>
      </g>
    </g>
  );
}
