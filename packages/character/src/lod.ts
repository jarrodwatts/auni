/**
 * How much of Auni is drawn at each size, so every mood still reads at 16 px and nothing turns
 * to mush (the motion bible, section 9). Size is the CSS px of Auni's square box.
 */
export interface Detail {
  readonly level: 0 | 1 | 2 | 3;
  /** The viewBox: x, y, width, height in art units. */
  readonly view: readonly [number, number, number, number];
  /** The body's shade and the crease are drawn. */
  readonly shading: boolean;
  /** The blush is drawn. */
  readonly blush: boolean;
  /** The curl's gradient (else one flat colour). */
  readonly curlGradient: boolean;
  /** The curl's chain, × its bends. */
  readonly chain: number;
  /** Degrees more the curl's tip hooks down: its drop-with-a-curl silhouette at a glance. */
  readonly hook: number;
  /** Eyes, about each centre. */
  readonly eyeScale: number;
  /** A shut lid's line and a happy arc's, in art units. */
  readonly lid: number;
  readonly arc: number;
  /**
   * The shut line: how low it sits (× the eye's half height below its centre), how much of its
   * sag it keeps, and how wide it is (× the open eye's). The smallest sit lower, flatter and
   * wider, so asleep reads as low lids and never as a glad dome or an away dash.
   */
  readonly shut: { readonly low: number; readonly sag: number; readonly wide: number };
  /** The happy arc's size across and up, and how far each moves out from the other (units). */
  readonly arcScale: readonly [number, number];
  readonly arcSpread: number;
  /** A tapered brow (with this tip), else an even stroke this wide and raised this much. */
  readonly browTip: number | null;
  readonly browStroke: number;
  readonly browRaise: number;
  /** Clear px between a brow and its eye, and between sorry's two brows. */
  readonly browGap: number;
  /**
   * How much of a leaving brow's draw is a fade. Under 32 px a stroke shrinking into its point
   * is a dot at 1x, so there a brow mostly fades.
   */
  readonly browFade: number;
  readonly browsApart: number;
  /** Moods that keep a brow at all (null: every mood). */
  readonly browMoods: readonly string[] | null;
  /** How many marks of a set, their stroke, and how far in toward the head they move. */
  readonly marks: number;
  readonly markStroke: number;
  readonly markIn: number;
  /** The glow halo, × its size (0: none; the core's centre lightens instead). */
  readonly halo: number;
  readonly floor: boolean;
  /** How far a gaze moves the eyes and the face after them, ×. */
  readonly gazeTravel: number;
  readonly microSaccades: boolean;
  readonly breathing: number;
  readonly hop: number;
  readonly squashKicks: number;
  readonly sway: number;
}

const L0: Detail = {
  level: 0,
  view: [60, 40, 480, 480],
  shading: true,
  blush: true,
  curlGradient: true,
  chain: 1,
  hook: 0,
  eyeScale: 1,
  lid: 9,
  arc: 11,
  shut: { low: 0.28, sag: 1, wide: 1.2 },
  arcScale: [1, 1],
  arcSpread: 0,
  browTip: 4,
  browStroke: 0,
  browRaise: 0,
  browGap: 1,
  browFade: 0.4,
  browsApart: 1,
  browMoods: null,
  marks: 3,
  markStroke: 9,
  markIn: 0,
  halo: 1,
  floor: true,
  gazeTravel: 1,
  microSaccades: true,
  breathing: 1,
  hop: 1,
  squashKicks: 1,
  sway: 1,
};

const L1: Detail = { ...L0, level: 1, browTip: 6, markStroke: 12, halo: 0.8, gazeTravel: 1.15 };

const L2: Detail = {
  ...L1,
  level: 2,
  view: [100, 100, 400, 400],
  shading: false,
  chain: 0.8,
  hook: 6,
  eyeScale: 1.35,
  lid: 22,
  arc: 24,
  shut: { low: 0.36, sag: 0.7, wide: 1.25 },
  arcScale: [1, 1],
  browTip: null,
  browStroke: 24,
  browRaise: 10,
  browGap: 1.5,
  browFade: 0.75,
  browsApart: 1.5,
  marks: 2,
  markStroke: 22,
  markIn: 24,
  halo: 0.7,
  floor: false,
  gazeTravel: 2.3,
  microSaccades: false,
  breathing: 0.6,
  hop: 0.6,
  squashKicks: 0.8,
  sway: 0.8,
};

const L3: Detail = {
  ...L2,
  level: 3,
  blush: false,
  curlGradient: false,
  hook: 9,
  eyeScale: 1.6,
  lid: 32,
  arc: 34,
  shut: { low: 0.44, sag: 0.45, wide: 1.35 },
  // Domes 4 px wide and 2.5 tall, each moved out half a pixel so a pixel stays between them.
  arcScale: [1.32, 1],
  arcSpread: 12,
  browStroke: 32,
  browRaise: 16,
  browsApart: 2,
  browMoods: ["thinking", "working", "sorry"],
  markStroke: 32,
  markIn: 30,
  halo: 0,
  gazeTravel: 2.6,
  breathing: 0,
  hop: 0.4,
  squashKicks: 0.6,
  sway: 0,
};

/** The detail for a box `size` CSS px across. */
export function detailFor(size: number): Detail {
  if (size >= 64) return L0;
  if (size >= 32) return L1;
  if (size >= 20) return L2;
  return L3;
}

/** Art units per CSS px at `size`. */
export const unitsPerPx = (size: number): number => detailFor(size).view[2] / size;
