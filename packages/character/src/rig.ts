import type { Vec } from "./math.ts";

/**
 * The real Auni's parts, measured from its art (apps/web/public/brand/auni-*.png, 1254 px square)
 * scaled to 600 art units, and checked by drawing them over each pose. The motion bible,
 * section 1.
 */

/** The body's outline, without the curl: the traced drop, the head rounded off under the curl. */
// prettier-ignore
export const BODY_POINTS: readonly Vec[] = [
  [305, 104.5], [277.9, 108.6], [251.6, 116.3], [226.9, 128.1], [204.5, 143.9], [184.4, 162.6],
  [166.5, 183.5], [150.8, 205.9], [136.9, 229.6], [124.8, 254.2], [115.1, 279.9], [108.5, 306.5],
  [105.2, 333.7], [106.8, 361.1], [113, 387.8], [125, 412.4], [142, 434], [163.5, 451],
  [187.2, 464.8], [212.5, 475.4], [238.6, 483.7], [265.4, 489.6], [292.6, 493.2], [320, 495],
  [347.4, 494.3], [374.7, 491.5], [401.5, 485.9], [427.3, 476.5], [450.6, 462.2], [469.5, 442.4],
  [483.2, 418.6], [490.7, 392.3], [493, 365], [489.7, 337.8], [482.1, 311.5], [470.9, 286.4],
  [456, 263.3], [439.8, 241.2], [428, 210], [410, 172], [382, 140], [346, 116],
];

/** The curl: the swept lock that overhangs to the right, rooted on the head. */
// prettier-ignore
export const CURL_POINTS: readonly Vec[] = [
  [279, 109], [305, 104.5], [332.4, 104.5], [359.7, 107.5], [386.6, 112.8], [412.8, 121.1],
  [437, 133.9], [455.5, 153.9], [464.5, 179.6], [461.6, 206.6], [438.6, 214.4], [421, 209],
  [399, 196], [375, 180], [348, 160], [318, 139], [290, 126],
];

/** Squash and lean pivot here. */
export const FOOT: Vec = [300, 494];
/** The face's roll pivots here. */
export const FACE_CENTRE: Vec = [297, 267];
/** The curl chain's pivot. */
export const CURL_ROOT: Vec = [292, 118];
/** Where the glow is centred. */
export const GLOW_CENTRE: Vec = [299, 320];
/** The body's height above the foot, for a lean whose top lags its base. */
export const BODY_HEIGHT = 390;

/** How far along the curl a point is, 0 at its root to 1 at its tip. */
export const curlReach = (x: number): number => Math.min(1, Math.max(0, (x - 322) / 145));
/** Where each of the curl's three segments starts along it. */
export const CURL_SEGMENTS = [0, 0.33, 0.66] as const;
/** How a mood's curl angle is shared over the segments, root to tip. */
export const CURL_SHARE = [0.25, 0.35, 0.4] as const;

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
  working: { p0: [205, 214], c: [235, 217], p2: [264, 237], w: 15, peak: 0.2 },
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
 * The dark crease where the curl folds over the head, as a cubic crescent: start, then two
 * curves of three points each. It rides the curl.
 */
// prettier-ignore
export const CREASE: readonly Vec[] = [
  [282, 127],
  [330, 138], [385, 175], [422, 210],
  [384, 186], [331, 149], [282, 127],
];

/** The soft shadow the curl casts on the head, just under the crease. */
// prettier-ignore
export const OCCLUSION: readonly Vec[] = [
  [282, 127],
  [330, 138], [385, 175], [422, 210],
  [392, 214], [334, 176], [282, 127],
];
/** The occlusion fades along this line. */
export const OCCLUSION_FADE: readonly [Vec, Vec] = [
  [352, 166],
  [336, 192],
];
/** The curl's colour runs along this line, root to tip. */
export const CURL_FADE: readonly [Vec, Vec] = [
  [290, 118],
  [462, 190],
];
