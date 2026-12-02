/**
 * Auni's colours, fitted to the real art (the motion bible, section 10). All shading is
 * gradients clipped to the body, never a blur, so every edge stays crisp at every size.
 */

/** A gradient stop: where (0..1), the colour, and how opaque. */
export type Stop = readonly [offset: number, colour: string, opacity?: number];

export interface Palette {
  readonly name: "light" | "dark";
  /** The body's core light, radial at (350, 335), r 275. */
  readonly core: readonly Stop[];
  /** The lower-left shade, radial at (160, 495), r 225. */
  readonly shade: readonly Stop[];
  /** The warm blush, radial at (462, 405), r 165. */
  readonly blush: readonly Stop[];
  /** The curl, root to tip. */
  readonly curl: readonly Stop[];
  /** The curl's shadow on the head (rig.ts, CREASE_SHADOW), × each band's opacity. */
  readonly crease: string;
  /** Eyes and brows. */
  readonly ink: string;
  readonly marks: string;
  /** The marks under 32 px: deeper, so two short lines at 1x read as marks and not dust. */
  readonly marksSmall: string;
  /** The glow, Auni's one light, and how strongly the glow channel lights it. */
  readonly glow: readonly Stop[];
  readonly glowGain: number;
  readonly floor: readonly Stop[];
  readonly floorWidth: number;
  /** Under 20 px: the body's two stops and the curl's one colour. */
  readonly smallCore: readonly Stop[];
  readonly smallCurl: string;
}

const LIGHT: Palette = {
  name: "light",
  core: [
    [0, "#BEDDFC"],
    [0.3, "#B4D7FB"],
    [0.55, "#8AB8FA"],
    [0.8, "#5A92F9"],
    [1, "#3F81F9"],
  ],
  shade: [
    [0, "#3A7EF9", 0.6],
    [1, "#3A7EF9", 0],
  ],
  blush: [
    [0, "#FDE7DD", 1],
    [0.35, "#FAE5E4", 0.85],
    [0.7, "#E6E2F2", 0.35],
    [1, "#E6E2F2", 0],
  ],
  curl: [
    [0, "#5D80F8"],
    [0.45, "#7B91F8"],
    [1, "#A9AFF9"],
  ],
  crease: "#2A49D4",
  ink: "#0A142D",
  marks: "#5A8DFD",
  marksSmall: "#2E60FE",
  // Brightest at the silhouette (about 0.83 of the way out) and gone 40 units past it: a light
  // that hugs Auni, never a haze that competes with its shading.
  glow: [
    [0, "#6F95FF", 0.75],
    [0.8, "#6F95FF", 0.75],
    [0.86, "#6F95FF", 0.42],
    [0.93, "#6F95FF", 0.12],
    [1, "#6F95FF", 0],
  ],
  glowGain: 1,
  floor: [
    [0, "#0E1014", 0.1],
    [1, "#0E1014", 0],
  ],
  floorWidth: 1,
  smallCore: [
    [0, "#A9CFFB"],
    [1, "#3F81F9"],
  ],
  smallCurl: "#8A9AF8",
};

/** On dark paper (#0E1014) the body stays light and the eyes dark on it; its rim lifts. */
const DARK: Palette = {
  ...LIGHT,
  name: "dark",
  core: [
    [0, "#B6D8FB"],
    [0.3, "#AED3FB"],
    [0.55, "#8AB8FA"],
    [0.8, "#5E95F9"],
    [1, "#4A88FA"],
  ],
  shade: [
    [0, "#3A7EF9", 0.5],
    [1, "#3A7EF9", 0],
  ],
  blush: [
    [0, "#FDE7DD", 0.9],
    [0.35, "#FAE5E4", 0.72],
    [0.7, "#E6E2F2", 0.3],
    [1, "#E6E2F2", 0],
  ],
  curl: [
    [0, "#5D80F8"],
    [0.45, "#7B91F8"],
    [1, "#B3B8FB"],
  ],
  crease: "#2443C8",
  marks: "#7C9DFF",
  marksSmall: "#9DB6FF",
  glow: [
    [0, "#5E86FF", 0.75],
    [0.8, "#5E86FF", 0.75],
    [0.86, "#5E86FF", 0.42],
    [0.93, "#5E86FF", 0.12],
    [1, "#5E86FF", 0],
  ],
  glowGain: 1.25,
  floor: [
    [0, "#000000", 0.35],
    [1, "#000000", 0],
  ],
  floorWidth: 0.9,
  smallCore: [
    [0, "#B0D3FB"],
    [1, "#4A88FA"],
  ],
};

export const PALETTES = { light: LIGHT, dark: DARK } as const;

export type PaletteName = keyof typeof PALETTES;

/** `colour` (#RRGGBB) mixed `t` of the way to white. */
export function toWhite(colour: string, t: number): string {
  if (t <= 0) return colour;
  const channel = (index: number) => {
    const value = parseInt(colour.slice(1 + index * 2, 3 + index * 2), 16);
    return Math.round(value + (255 - value) * Math.min(1, t))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(1)}${channel(2)}`.toUpperCase();
}
