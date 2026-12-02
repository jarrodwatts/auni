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
  /** Which marks of a set are drawn, their stroke, and how far in toward the head they move. */
  readonly marks: readonly number[];
  readonly markStroke: number;
  readonly markIn: number;
  /**
   * Each set's marks two crisp parallel ticks of three whole pixels on a diagonal, on the pixel
   * grid: a slanted line of a pixel and a bit reads as a speck of dust at 1x (scene.ts).
   */
  readonly pixelMarks: boolean;
  /** How many pixels wide each step of a tick is: two under 32 px, so it reads as one stroke. */
  readonly tickWidth: number;
  /**
   * Each brow a crisp line one pixel thick and three long, square-ended, keeping its slant: a
   * round-capped stroke two pixels long is a blob at 16 px.
   */
  readonly pixelBrows: boolean;
  /** How far the cheeks come up for a squint, ×: a pleased eye still reads a pixel shorter. */
  readonly squintReach: number;
  /** How steep a brow's slant is, ×: thinking's rises and working's falls a pixel or more. */
  readonly browSlant: number;
  /** How far a gesture moves the face (a nod, a shake, a line's nod), ×, as the gaze reach. */
  readonly gesture: number;
  /**
   * The glow: how many copies of the outline it is drawn with, and how far the biggest reaches
   * (× the outline's size about the glow's centre). Null: none, the core's centre lightens instead.
   */
  readonly halo: { readonly rings: number; readonly spread: number } | null;
  /** The fold under the curl (rig.ts, FOLD): × its width, 0 where it isn't drawn. */
  readonly crease: number;
  readonly floor: boolean;
  /** How far a gaze moves the eyes and the face after them, ×. */
  readonly gazeTravel: number;
  readonly microSaccades: boolean;
  readonly breathing: number;
  readonly hop: number;
  readonly squashKicks: number;
  readonly sway: number;
  /** How much of a shake the whole body takes (× the face's swing): 1 to 2 px at 20 to 24 px. */
  readonly shakeBody: number;
  /** A streamed block's nod, its power: a pixel's nod at 20 px. */
  readonly answerNod: number;
  /**
   * Degrees more sorry's curl droops at its middle joint and its tip. Limp is sorry's strongest
   * cue at 48 to 64 px, where the tip hooks well down about the notch; at 20 to 24 px, where the
   * tip already hooks (`hook`), the middle droops instead, so the notch stays open.
   */
  readonly sorryDroop: readonly [middle: number, tip: number];
  /**
   * The hold at this size, at full: how far its face turns toward the pill (art units), how much
   * wider its eyes, how far its crown leans toward the pill (degrees; the base leans 1.5/3.5 of
   * it), how much its glow rises past waiting's, and how much further the glow reaches (× its
   * spread). A 20 px Auni has no room for the light from within to show, so it leans, turns to
   * the pill wide-eyed, and its glow gathers round it; it never grows or leaves its place.
   */
  readonly hold: {
    readonly face: number;
    readonly eyes: number;
    readonly tilt: number;
    readonly glow: number;
    readonly bloom: number;
  };
}

const L0: Detail = {
  level: 0,
  // The box is the body's (x 105..493, y 104..495): a 96 px Auni is 96 px of Auni. The glow,
  // the marks, a hop and the floor's shadow draw past it (overflow visible).
  view: [100, 100, 400, 400],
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
  browFade: 0.55,
  browsApart: 1,
  browMoods: null,
  marks: [0, 1, 2],
  markStroke: 9,
  markIn: 0,
  pixelMarks: false,
  tickWidth: 1,
  pixelBrows: false,
  squintReach: 1,
  browSlant: 1,
  gesture: 1.5,
  halo: { rings: 10, spread: 0.12 },
  crease: 1,
  floor: true,
  gazeTravel: 1,
  microSaccades: true,
  // 2 to 3 px of breath at 96: at the art's depth a breath moved the crown a pixel.
  breathing: 1.8,
  hop: 1,
  squashKicks: 1,
  sway: 1,
  shakeBody: 0.4,
  answerNod: 0.5,
  sorryDroop: [2, 8],
  // 3.5° × √gesture, as the crown has leaned since round 4.
  hold: { face: 4, eyes: 0.12, tilt: 4.3, glow: 0, bloom: 0 },
};

/** A hero: big enough that each step of the glow would show as a band. */
const HERO: Detail = { ...L0, halo: { rings: 18, spread: 0.12 } };

const L1: Detail = {
  ...L0,
  level: 1,
  browTip: 6,
  markStroke: 12,
  halo: { rings: 7, spread: 0.11 },
  gazeTravel: 1.15,
  gesture: 1.6,
  breathing: 1.4,
  hold: { ...L0.hold, tilt: 4.4 },
};

const L2: Detail = {
  ...L1,
  level: 2,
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
  // None: a tick of three pixels beside a 20 px Auni reads as a speck of dust, not a mark. Here
  // the glow says it (waiting's light, the hold's gathering); 16 px, with no glow, keeps its ticks.
  // Drawn unlit (scene.ts), two ticks of two pixels a step, as at 16 px: single pixels read as a
  // stray dash off the head here, and two strokes of them blurred into a "v".
  marks: [],
  markStroke: 22,
  markIn: 24,
  pixelMarks: true,
  tickWidth: 2,
  squintReach: 1.9,
  browSlant: 1.25,
  gesture: 2,
  halo: { rings: 4, spread: 0.14 },
  crease: 0,
  floor: false,
  gazeTravel: 2.3,
  microSaccades: false,
  breathing: 0.6,
  // About 3 px of air at 20 px, with a squash you can see before and after.
  hop: 1.5,
  squashKicks: 1.2,
  sway: 0.8,
  shakeBody: 2.5,
  answerNod: 1,
  // The middle only: the tip already hooks (`hook`), and 3.5° more is the most that keeps the
  // notch open with sorry's own curl (13.7: 5 units at 24 px).
  sorryDroop: [3.5, 0],
  // Readable in a still at 20 px, its footprint kept: by half (the posture comes in early,
  // `outQuad` of the fill) the crown leans 6° and the face has turned down to the pill; at full
  // the crown is at the calm cap (8°), the eyes at their widest, and the glow, which gathers late
  // (the fill squared), at its brightest and furthest: half and full are two pictures.
  hold: { face: 28, eyes: 0.25, tilt: 8, glow: 0.65, bloom: 1.6 },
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
  // A crisp line clears its eye by a whole pixel, and keeps a pixel of head above it.
  browGap: 1,
  browsApart: 2,
  browMoods: ["thinking", "working", "sorry"],
  marks: [0, 1],
  markStroke: 32,
  markIn: 30,
  tickWidth: 2,
  pixelBrows: true,
  squintReach: 1.8,
  browSlant: 1.6,
  gesture: 2.5,
  halo: null,
  gazeTravel: 2.6,
  breathing: 0,
  hop: 1.6,
  squashKicks: 1,
  sway: 0,
  sorryDroop: [3, 0],
};

/** The detail for a box `size` CSS px across. */
export function detailFor(size: number): Detail {
  if (size >= 128) return HERO;
  if (size >= 64) return L0;
  if (size >= 32) return L1;
  if (size >= 20) return L2;
  return L3;
}

/** Art units per CSS px at `size`. */
export const unitsPerPx = (size: number): number => detailFor(size).view[2] / size;
