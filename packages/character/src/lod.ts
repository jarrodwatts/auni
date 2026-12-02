/**
 * How much of Auni is drawn at each size, so every mood still reads at 16 px and nothing turns
 * to mush (the motion bible, section 9). Size is the CSS px of Auni's square box.
 */
export interface Detail {
  readonly level: 0 | 1 | 2 | 3;
  /** The viewBox: x, y, width, height in art units. */
  readonly view: readonly [number, number, number, number];
  /** The body's shade, occlusion and crease are drawn. */
  readonly shading: boolean;
  /** The blush is drawn. */
  readonly blush: boolean;
  /** The curl's gradient (else one flat colour). */
  readonly curlGradient: boolean;
  /** The curl's chain, × its bends. */
  readonly chain: number;
  /** Eyes, about each centre. */
  readonly eyeScale: number;
  /** A shut lid's line and a happy arc's, in art units. */
  readonly lid: number;
  readonly arc: number;
  /**
   * The happy arc's size across and up: the smallest keep a gap between the two arcs, so they
   * never read as one, and stand a little taller, so they stay domes.
   */
  readonly arcScale: readonly [number, number];
  /** A tapered brow (with this tip), else an even stroke this wide and raised this much. */
  readonly browTip: number | null;
  readonly browStroke: number;
  readonly browRaise: number;
  /** Moods that keep a brow at all (null: every mood). */
  readonly browMoods: readonly string[] | null;
  /** How many marks of a set, their stroke, and how far in toward the head they move. */
  readonly marks: number;
  readonly markStroke: number;
  readonly markIn: number;
  /** The glow halo, × its size (0: none; the core's centre lightens instead). */
  readonly halo: number;
  readonly floor: boolean;
  /** How far the eyes travel for a gaze, × (at L3 half of it is the face sliding). */
  readonly gazeTravel: number;
  readonly microSaccades: boolean;
  readonly breathing: number;
  readonly hop: number;
  readonly squashKicks: number;
  readonly sway: number;
  /** Reading in smooth sweeps rather than saccades and fixations. */
  readonly sweeps: boolean;
}

const L0: Detail = {
  level: 0,
  view: [60, 40, 480, 480],
  shading: true,
  blush: true,
  curlGradient: true,
  chain: 1,
  eyeScale: 1,
  lid: 9,
  arc: 11,
  arcScale: [1, 1],
  browTip: 4,
  browStroke: 0,
  browRaise: 0,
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
  sweeps: false,
};

const L1: Detail = { ...L0, level: 1, browTip: 6, markStroke: 12, halo: 0.8, gazeTravel: 1.15 };

const L2: Detail = {
  ...L1,
  level: 2,
  view: [100, 100, 400, 400],
  shading: false,
  chain: 0.8,
  eyeScale: 1.35,
  lid: 22,
  arc: 24,
  arcScale: [1, 1],
  browTip: null,
  browStroke: 24,
  browRaise: 10,
  marks: 2,
  markStroke: 22,
  markIn: 24,
  halo: 0.7,
  floor: false,
  gazeTravel: 1.6,
  microSaccades: false,
  breathing: 0.6,
  hop: 0.6,
  squashKicks: 0.8,
  sway: 0.8,
  sweeps: true,
};

const L3: Detail = {
  ...L2,
  level: 3,
  blush: false,
  curlGradient: false,
  eyeScale: 1.6,
  lid: 32,
  arc: 34,
  arcScale: [0.62, 0.9],
  browStroke: 32,
  browRaise: 16,
  browMoods: ["thinking", "working", "sorry"],
  markStroke: 32,
  markIn: 30,
  halo: 0,
  gazeTravel: 2,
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
