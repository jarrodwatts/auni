import type { Vec } from "./math.ts";

/**
 * The real Auni's parts, measured from its art (apps/web/public/brand/auni-*.png, 1254 px square)
 * scaled to 600 art units, and checked by drawing them over each pose. The motion bible,
 * section 1.
 */

/**
 * The body's outline, without the curl: the traced drop, the head rounded off under the curl.
 * Under the curl's lobe it comes in as the art's does (424, 214), so the notch is as deep.
 */
// prettier-ignore
export const BODY_POINTS: readonly Vec[] = [
  [305, 104.5], [277.9, 108.6], [251.6, 116.3], [226.9, 128.1], [204.5, 143.9], [184.4, 162.6],
  [166.5, 183.5], [150.8, 205.9], [136.9, 229.6], [124.8, 254.2], [115.1, 279.9], [108.5, 306.5],
  [105.2, 333.7], [106.8, 361.1], [113, 387.8], [125, 412.4], [142, 434], [163.5, 451],
  [187.2, 464.8], [212.5, 475.4], [238.6, 483.7], [265.4, 489.6], [292.6, 493.2], [320, 495],
  [347.4, 494.3], [374.7, 491.5], [401.5, 485.9], [427.3, 476.5], [450.6, 462.2], [469.5, 442.4],
  [483.2, 418.6], [490.7, 392.3], [493, 365], [489.7, 337.8], [482.1, 311.5], [470.9, 286.4],
  [456, 263.3], [440, 241.2], [433, 230.5], [427.5, 222], [421.5, 209], [408, 178], [382, 140],
  [346, 106.5],
];

/**
 * The curl: the swept lock that overhangs to the right, rooted on the head. Its underside is the
 * art's edge (measured on auni-mascot-color.png): along the head, then a round lobe under the
 * tip, lowest near x 450, meeting the body in the notch at (422, 208).
 */
// prettier-ignore
export const CURL_POINTS: readonly Vec[] = [
  [282, 111.5], [305, 104.5], [332.4, 104.5], [359.7, 107.5], [386.6, 112.8], [412.8, 121.1],
  [437, 133.9], [455.5, 153.9], [464.5, 179.6], [463, 204], [457, 214], [449, 217.6],
  [439, 216], [430, 212.5], [422.5, 208.5], [411, 199.5], [398, 188.5], [383, 175],
  [366, 161.5], [346, 148.5], [322, 137], [298, 129.5],
];

/** Squash and lean pivot here. */
export const FOOT: Vec = [300, 494];
/** The face's roll pivots here. */
export const FACE_CENTRE: Vec = [297, 267];
/**
 * The glow is Auni's own outline (body and curl) drawn a little bigger, again and again, about
 * this point: below the body's centre, so the light reaches further above Auni than beneath it.
 */
export const GLOW_CENTRE: Vec = [299, 380];
/**
 * The notch under the curl is a crevice the light doesn't reach. Its deep part is the space
 * between the curl's underside (from the lobe's lowest point, `lobe`, back to its root) and the
 * head's rim (from the crown down to `rim`, the rim's point a little below the lobe): indices into
 * CURL_POINTS and BODY_POINTS. No light there; and round the notch's mouth (the line from the
 * lobe's lowest point to the rim) the light dims as it comes, the way it falls off Auni's edge:
 * none within `core` of `reach` units of a point `inset` units in from the mouth's middle, all of
 * it `reach` units out, so the rim's light and the lobe's fade into the crevice and never stop at
 * a line (round 3's glow was cut off hard just below the lobe).
 */
export const NOTCH = { lobe: 11, rim: 36, inset: 10, reach: 120, core: 0.32 } as const;
/** The body's height above the foot, for a lean whose top lags its base. */
export const BODY_HEIGHT = 390;

/** How far along the curl a point is, 0 at its root to 1 at its tip. */
export const curlReach = (x: number): number => Math.min(1, Math.max(0, (x - 322) / 145));
/** Where each of the curl's three segments starts along it. */
export const CURL_SEGMENTS = [0, 0.33, 0.66] as const;
/**
 * Each segment's joint: a segment turns about its own joint, carrying the ones beyond it, as a
 * real chain does. The root's is on the crown; the others sit on the curl's underside, where it
 * lies on the head, the tip's in the notch itself. So a droop of the tip swings the overhang down
 * about the notch: the curl hooks, and the overhang and the notch under it stay, as in the sad
 * art. (Joints on the curl's centreline swung the lobe left into the notch: a hanging ear.)
 */
export const CURL_JOINTS: readonly [Vec, Vec, Vec] = [
  [292, 118],
  [378, 171],
  [422, 207],
];
/**
 * The curl sits on the head and turns with it: when the face slides across (a turned head, a
 * glance), the curl's far end slides this much of the way with it, its root staying put. The
 * celebrating art, its face turned left, draws its curl shorter on the right the same way.
 */
export const CURL_TURN = 0.3;
/**
 * How a swing of the curl (a kick, the hold's tension, its sway) is shared over the joints, root
 * to tip: it moves the tip as far as the same angle about the root alone would.
 */
export const CURL_SHARE = [0.6, 0.5, 0.5] as const;

/** One eye at rest, as the art draws it. */
export interface EyeRest {
  readonly centre: Vec;
  /** Half its width and half its height. */
  readonly a: number;
  readonly b: number;
}

export const EYES: readonly [EyeRest, EyeRest] = [
  { centre: [247, 273], a: 16.5, b: 27 },
  { centre: [346, 260], a: 16, b: 26 },
];
/**
 * How far a gaze of 1 moves things, in art units: the eyes inside the face, and the face after
 * them (60% of the eyes'). The far eye goes a little further, as it would round a head. A look
 * held on a thing Auni was asked to look at (a gate's way on) carries the eyes `held` further
 * inside the face again: a glance moves the whole face, while a held look puts the eyes at the
 * face's edge under a brow that stays, which is what reads as looking at something in a still.
 */
export const GAZE = { eyes: [16, 10], head: [9.6, 6], far: 6, held: [10, 16] } as const;

/** Each eye's top leans left, as the art's. */
export const EYE_TILT = -9;
/** The circle's Bézier constant. */
export const KAPPA = 0.5523;

/** A brow: a quadratic curve from `p0` through `c` to `p2`, `w` thick at `peak` along it. */
export interface Brow {
  readonly p0: Vec;
  readonly c: Vec;
  readonly p2: Vec;
  readonly w: number;
  readonly peak: number;
}

export const BROWS = {
  idle: { p0: [206, 236], c: [213, 190], p2: [263, 210], w: 15, peak: 0.42 },
  thinking: { p0: [213, 233], c: [233, 217], p2: [257, 206], w: 13, peak: 0.15 },
  working: { p0: [205, 214], c: [235, 217], p2: [264, 237], w: 18, peak: 0.45 },
  sorryL: { p0: [210, 237], c: [250, 202], p2: [285, 211], w: 13, peak: 0.85 },
  /** The second brow, sorry's only: `p0` is its inner end. */
  sorryR: { p0: [317, 203], c: [346, 198], p2: [377, 224], w: 12, peak: 0.12 },
  asleep: { p0: [209, 240], c: [228, 222], p2: [260, 226], w: 12, peak: 0.45 },
} as const satisfies Record<string, Brow>;

/** `brow` moved by (dx, dy), its middle `c` moved `cy` more. */
export const browMoved = (brow: Brow, dx: number, dy: number, cy = 0): Brow => ({
  ...brow,
  p0: [brow.p0[0] + dx, brow.p0[1] + dy],
  c: [brow.c[0] + dx, brow.c[1] + dy + cy],
  p2: [brow.p2[0] + dx, brow.p2[1] + dy],
});

/** A mark: a short line from its inner end (nearer the head) to its outer end. */
export type Mark = readonly [inner: Vec, outer: Vec];

export const MARKS = {
  /** Upper left: the listening art's. Drawn on from the middle out. */
  attention: {
    lines: [
      [
        [138, 133],
        [121, 105],
      ],
      [
        [115, 155],
        [83, 136],
      ],
      [
        [105, 182],
        [73, 180],
      ],
    ],
    order: [1, 0, 2],
  },
  /** Upper right: the celebrating art's. */
  joy: {
    lines: [
      [
        [443, 100],
        [459, 70],
      ],
      [
        [469, 125],
        [502, 103],
      ],
      [
        [481, 154],
        [512, 149],
      ],
    ],
    order: [0, 1, 2],
  },
} as const satisfies Record<string, { lines: readonly Mark[]; order: readonly number[] }>;

export type MarkSet = keyof typeof MARKS;

/**
 * The fold under the curl, as the art draws it: one crisp dark stroke along the curl's underside,
 * where it meets the head. It starts as nothing at the root inside the crown, is `width` units
 * thick at `peak` of the way along (the art's, measured: 9 by x 320, 14 by x 360), and thins to
 * `end` × that by the notch, where a soft shadow takes over: `shadow`, a fall of the fold's colour
 * from `dark` at the notch to nothing at the edge of an ellipse `r` long and `squeeze` × as wide,
 * turned `angle` degrees down the rim below the notch, as the art's runs on down it. One shape and one
 * gradient, so nothing in it can alias (round 3's 48 stacked copies drew a moiré at hero sizes).
 */
export const FOLD = {
  from: [285, 126.5] as Vec,
  width: 13,
  peak: 0.48,
  end: 0.15,
  shadow: { centre: [427, 215] as Vec, r: 50, squeeze: 0.55, angle: 52, dark: 0.55 },
} as const;
/**
 * The curl grows out of the crown: its paint comes in round its root (none within a fifth of `r`
 * of `centre`, all of it `r` out), so there the head shows through it and there is no edge where
 * the curl begins, as in the art. Its top edge is in by the time it rises above the head's outline.
 */
export const CURL_GROWS = { centre: [291, 127] as Vec, r: 34 } as const;
/**
 * The curl's volume, as the art's: it deepens toward its underside and its lobe's foot, away from
 * a point above it (none within `from` of `r`, the most at `r`), and catches a soft light on the
 * lobe's top (`SHINE`).
 */
export const CURL_DEPTH = { centre: [380, 40] as Vec, r: 180, from: 0.6 } as const;
export const CURL_SHINE = { centre: [450, 150] as Vec, r: 60 } as const;
/**
 * The hold's light comes from within: a broad soft light behind the face, brightest at `centre`
 * and gone `r` units out (clipped to the body), so Auni brightens, not its outline.
 */
export const INNER_LIGHT = { centre: [318, 262] as Vec, r: 215 } as const;
/** The curl's colour runs along this line, root to tip. */
export const CURL_FADE: readonly [Vec, Vec] = [
  [290, 118],
  [462, 190],
];
