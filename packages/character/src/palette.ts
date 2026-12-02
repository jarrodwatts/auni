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
  /** The fold under the curl, and its shadow by the notch (rig.ts, FOLD). */
  readonly crease: string;
  /** The curl's volume: deeper toward its underside, a soft light on the lobe (rig.ts). */
  readonly curlDepth: string;
  readonly curlShine: string;
  /** The hold's light, from within (rig.ts, INNER_LIGHT). */
  readonly inner: string;
  /** Eyes and brows. */
  readonly ink: string;
  readonly marks: string;
  /** The marks under 32 px: deeper, so two short lines at 1x read as marks and not dust. */
  readonly marksSmall: string;
  /** The glow, Auni's one light, and how strongly the glow channel lights it. */
  readonly glow: string;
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
  curlDepth: "#5177F6",
  curlShine: "#E0E2FF",
  inner: "#F4F8FF",
  ink: "#0A142D",
  marks: "#5A8DFD",
  marksSmall: "#2E60FE",
  // Drawn from Auni's own outline (scene.ts): brightest at the silhouette and gone about 20 units
  // past it, less beneath, and never in the notch under the curl.
  glow: "#6F95FF",
  glowGain: 1,
  floor: [
    [0, "#0E1014", 0.07],
    [0.5, "#0E1014", 0.035],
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
  curlDepth: "#4A70F2",
  marks: "#7C9DFF",
  marksSmall: "#9DB6FF",
  glow: "#5E86FF",
  glowGain: 1.1,
  floor: [
    [0, "#000000", 0.3],
    [0.5, "#000000", 0.15],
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
