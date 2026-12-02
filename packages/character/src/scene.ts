import { detailFor, unitsPerPx, type Detail } from "./lod.ts";
import {
  apply,
  clamp,
  compose,
  lerp,
  matrixAttr,
  mixVec,
  num,
  outQuad,
  pt,
  rotate,
  rotation,
  scaling,
  smoothPath,
  smoothstep,
  translation,
  type Matrix,
  type Vec,
} from "./math.ts";
import { PALETTES, toWhite, type Palette, type Stop } from "./palette.ts";
import type { BrowPose, EyePose, MarkPose, Pose } from "./pose.ts";
import {
  BODY_HEIGHT,
  BODY_POINTS,
  CURL_DEPTH,
  CURL_FADE,
  CURL_GROWS,
  CURL_JOINTS,
  CURL_POINTS,
  CURL_SEGMENTS,
  CURL_SHINE,
  CURL_TURN,
  EYES,
  EYE_TILT,
  FACE_CENTRE,
  FOLD,
  FOOT,
  GAZE,
  GLOW_CENTRE,
  INNER_LIGHT,
  KAPPA as K,
  MARKS,
  NOTCH,
  curlReach,
  type EyeRest,
  type MarkSet,
} from "./rig.ts";

/**
 * A pose drawn as an SVG tree: the one drawing both SVG renderers share. For a given size and
 * palette its shape never changes (the same elements, in the same order, every frame), so the
 * DOM renderer only ever sets attributes, and nothing appears or disappears in one frame.
 */
export interface SvgNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children?: readonly SvgNode[];
}

export interface SceneOptions {
  /** The box's size in CSS px: picks the level of detail, and sets the thinnest line. */
  readonly size: number;
  readonly palette: Palette;
  /** Prefix for gradient and clip ids, unique on the page. */
  readonly id: string;
  /** Device pixels per CSS px, for a tiny Auni's pixel grid (2 unless told). */
  readonly dpr?: number;
  /**
   * Put a still face on whole device pixels at any size, for a renderer that draws pixels (the
   * terminal's): an eye whole pixels fill an odd number of across sits on a pixel's middle and
   * an even one on its edge, so those pixels are ink, never a smudge, and what is left over (a
   * 2.7 px eye's 0.7) falls faintly either side. Under 20 px every renderer puts a still face
   * on the grid (half a device pixel) anyway.
   */
  readonly snap?: boolean;
  /**
   * Draw no light round Auni, for a renderer whose background nobody can see (the terminal's):
   * a glow is only light fading into what is behind it. From 20 to 31 px the glow is what says
   * waiting (a tick there reads as dust beside a line of text), so unlit, the marks say it as at
   * 16 px, which has no glow either: two ticks.
   */
  readonly unlit?: boolean;
}

/** The marks an unlit Auni draws where its size draws none and leaves them to the glow. */
const UNLIT_MARKS = [0, 1];

/** A small cache: what is drawn the same way again and again (an outline at rest, a still curl) is built once. */
function memo<T>(make: (key: string) => T): (key: string) => T {
  const cache = new Map<string, T>();
  return (key) => {
    let value = cache.get(key);
    if (value === undefined) {
      if (cache.size >= 512) cache.clear();
      value = make(key);
      cache.set(key, value);
    }
    return value;
  };
}

const node = (
  tag: string,
  attrs: Record<string, string>,
  children?: readonly SvgNode[],
): SvgNode => (children ? { tag, attrs, children } : { tag, attrs });

const stops = (list: readonly Stop[]): SvgNode[] =>
  list.map(([offset, colour, opacity]) =>
    node(
      "stop",
      opacity === undefined
        ? { offset: num(offset, 3), "stop-color": colour }
        : { offset: num(offset, 3), "stop-color": colour, "stop-opacity": num(opacity, 3) },
    ),
  );

/** The body's own lean, the top lagging the base by `lag` degrees: a point at height h bends lag·h². */
const bendAt = (lag: number, y: number): number => {
  const h = (FOOT[1] - y) / BODY_HEIGHT;
  return lag * h * h;
};
const bend = (lag: number, point: Vec): Vec => rotate(point, FOOT, bendAt(lag, point[1]));

/**
 * A curl point moved by the chain: each joint turns what lies beyond it (the tip's first, then
 * the middle's, then the root's, each about its own joint), weighted by how far along its segment
 * the point is so the bend is smooth. Then the curl turns with the face: its far end slides
 * `shift` units across, its root stays on the head.
 */
function curlBend(curl: readonly number[], chain: number, shift: number, point: Vec): Vec {
  const d = curlReach(point[0]);
  let moved = point;
  for (let index = 2; index >= 0; index--) {
    const weight = clamp((d - CURL_SEGMENTS[index]!) / 0.33);
    if (weight > 0) moved = rotate(moved, CURL_JOINTS[index]!, curl[index]! * weight * chain);
  }
  return [moved[0] + shift * d, moved[1]];
}

/** The squash's scale, about the foot. */
const squashScale = (squash: number): Vec => [1 + 0.9 * squash, 1 - squash];

/**
 * An eye's outline as four anchors, L, T, R and B: R mirrors L across the eye's centre line, and
 * each anchor has its two handles (L's as vectors, T's and B's running across).
 */
interface Shape {
  readonly L: Vec;
  readonly T: Vec;
  readonly B: Vec;
  /** L's handle toward T, and toward B. */
  readonly up: Vec;
  readonly down: Vec;
  readonly hT: number;
  readonly hB: number;
  readonly sw: number;
}

const mixShape = (from: Shape, to: Shape, t: number): Shape => {
  if (t <= 0) return from;
  return {
    L: mixVec(from.L, to.L, t),
    T: mixVec(from.T, to.T, t),
    B: mixVec(from.B, to.B, t),
    up: mixVec(from.up, to.up, t),
    down: mixVec(from.down, to.down, t),
    hT: lerp(from.hT, to.hT, t),
    hB: lerp(from.hB, to.hB, t),
    sw: lerp(from.sw, to.sw, t),
  };
};

/** Where the upper lid's line is when the eye is half shut: just above the centre. */
const HALF_TOP = -0.06;

/**
 * The eye `close` of the way shut (the motion bible, 1.4). The first half is the upper lid alone:
 * it comes down over the open eye and its edge flattens as it comes, while the bottom and its
 * handles stay where the open eye has them, so a part-open eye is a flat-topped D, never a
 * smaller dot. The second half brings the lower lid up to meet it, into the shut line.
 */
function lidded(open: Shape, shut: Shape, close: number, a: number, b: number): Shape {
  const half = (u: number): Shape => {
    const top = lerp(-b, HALF_TOP * b, u);
    const flat = outQuad(u);
    return {
      ...open,
      T: [0, top],
      up: [0, top * lerp(K, 0.9, flat)],
      hT: a * lerp(K, 0.75, flat),
    };
  };
  if (close <= 0.5) return close <= 0 ? open : half(close / 0.5);
  return mixShape(half(1), shut, (close - 0.5) / 0.5);
}

interface EyeDrawing {
  readonly d: string;
  readonly stroke: number;
}

/**
 * One eye, one path: open, lidded, shut and happy are the same four anchors in different places,
 * so an eye morphs between them and never swaps (the motion bible, 1.4). Filled and stroked in
 * ink, a shape with no area still draws as a rounded line.
 */
function eyePath(
  rest: EyeRest,
  eye: EyePose,
  detail: Detail,
  minLine: number,
  size: { readonly a: number; readonly b: number },
  centre: Vec,
  side: -1 | 1,
): EyeDrawing {
  const scale = detail.eyeScale;
  const lidStroke = Math.max(detail.lid, minLine);
  const arcStroke = Math.max(detail.arc, minLine);
  const ao = Math.max(0.5, size.a - lidStroke / 2);
  const bo = Math.max(0.5, size.b - lidStroke / 2);
  // The cheeks come up under the eye: its bottom rises and flattens (further at small sizes).
  const sq = clamp(eye.squint) * detail.squintReach;
  const bottom = bo * (1 - 0.6 * sq);
  const open: Shape = {
    L: [-ao, 0],
    T: [0, -bo],
    B: [0, bottom],
    up: [0, -K * bo],
    down: [0, K * bottom],
    hT: K * ao,
    hB: K * ao * (1 + 0.4 * sq),
    sw: lidStroke,
  };
  const { low, sag: sagKept, wide } = detail.shut;
  const line = low * rest.b * scale;
  const sag = eye.sag * scale * sagKept;
  const shut: Shape = {
    L: [-wide * ao, line],
    T: [0, line + sag],
    B: [0, line + sag],
    up: [0, 0],
    down: [0, 0],
    hT: 0.62 * wide * ao,
    hB: 0.62 * wide * ao,
    sw: lidStroke,
  };
  const [across, up] = detail.arcScale;
  const happy: Shape = {
    L: [-25 * across, 14 * up],
    T: [0, -15 * up],
    B: [0, -15 * up],
    up: [0, -17 * up],
    down: [0, -17 * up],
    hT: 13.8 * across,
    hB: 13.8 * across,
    sw: arcStroke,
  };
  const smile = Math.max(0, eye.smile);
  const s = mixShape(lidded(open, shut, clamp(eye.close), ao, bo), happy, smile);
  // The smallest arcs move apart as they form, so a pixel stays between them.
  const spread = side * detail.arcSpread * clamp(smile);
  const place = (x: number, y: number): string => {
    const [rx, ry] = rotate([x + spread, y], [0, 0], EYE_TILT);
    return pt([rx + centre[0], ry + centre[1]]);
  };
  const { L, T, B, up: u, down: dn, hT, hB } = s;
  const R: Vec = [-L[0], L[1]];
  const d =
    `M${place(L[0], L[1])}` +
    `C${place(L[0] + u[0], L[1] + u[1])} ${place(T[0] - hT, T[1])} ${place(T[0], T[1])}` +
    `C${place(T[0] + hT, T[1])} ${place(R[0] - u[0], R[1] + u[1])} ${place(R[0], R[1])}` +
    `C${place(R[0] - dn[0], R[1] + dn[1])} ${place(B[0] + hB, B[1])} ${place(B[0], B[1])}` +
    `C${place(B[0] - hB, B[1])} ${place(L[0] + dn[0], L[1] + dn[1])} ${place(L[0], L[1])}Z`;
  return { d, stroke: s.sw };
}

const quad = (p0: Vec, c: Vec, p2: Vec, u: number): Vec => {
  const v = 1 - u;
  return [
    v * v * p0[0] + 2 * u * v * c[0] + u * u * p2[0],
    v * v * p0[1] + 2 * u * v * c[1] + u * u * p2[1],
  ];
};

/** The part of a quadratic curve between u0 and u1, as its own quadratic. */
function subQuad(p0: Vec, c: Vec, p2: Vec, u0: number, u1: number): [Vec, Vec, Vec] {
  const a = quad(p0, c, p2, u0);
  const b = quad(p0, c, p2, u1);
  // The control point: where the tangents at u0 and u1 meet, from the derivative.
  const tangent = (u: number): Vec => [
    2 * (1 - u) * (c[0] - p0[0]) + 2 * u * (p2[0] - c[0]),
    2 * (1 - u) * (c[1] - p0[1]) + 2 * u * (p2[1] - c[1]),
  ];
  const t0 = tangent(u0);
  const span = (u1 - u0) / 2;
  return [a, [a[0] + t0[0] * span, a[1] + t0[1] * span], b];
}

/**
 * A brow as the art draws it: a tapered stroke, thickest at `peak`, with round ends. `range` is
 * the part of it drawn (0..1 along it), and `thin` scales its thickness.
 */
function taperedBrow(
  brow: BrowPose,
  points: [Vec, Vec, Vec],
  range: [number, number],
  thin: number,
  tip: number,
  minLine: number,
): string {
  const [p0, c, p2] = points;
  const [u0, u1] = range;
  if (u1 - u0 < 1e-4 || thin <= 0) return `M${pt(quad(p0, c, p2, (u0 + u1) / 2))}Z`;
  const peak = clamp(brow.peak, 0.02, 0.98);
  const w = Math.max(brow.w * brow.thick, minLine);
  const width = (u: number) => {
    const s =
      u < peak
        ? Math.sin((Math.PI / 2) * (u / peak))
        : Math.sin((Math.PI / 2) * ((1 - u) / (1 - peak)));
    return (tip + (w - tip) * Math.max(0, s) ** 0.7) * thin;
  };
  const left: Vec[] = [];
  const right: Vec[] = [];
  const ends: { centre: Vec; normal: Vec; forward: Vec; r: number }[] = [];
  const samples = 16;
  for (let k = 0; k <= samples; k++) {
    const u = lerp(u0, u1, k / samples);
    const p = quad(p0, c, p2, u);
    const tx = 2 * (1 - u) * (c[0] - p0[0]) + 2 * u * (p2[0] - c[0]);
    const ty = 2 * (1 - u) * (c[1] - p0[1]) + 2 * u * (p2[1] - c[1]);
    const length = Math.hypot(tx, ty) || 1;
    const n: Vec = [-ty / length, tx / length];
    const r = width(u) / 2;
    left.push([p[0] + n[0] * r, p[1] + n[1] * r]);
    right.push([p[0] - n[0] * r, p[1] - n[1] * r]);
    if (k === 0) ends.push({ centre: p, normal: n, forward: [-tx / length, -ty / length], r });
    if (k === samples) ends.push({ centre: p, normal: n, forward: [tx / length, ty / length], r });
  }
  // A round end: two quarter circles from one side round the end to the other.
  const cap = (end: (typeof ends)[number], from: Vec, to: Vec) => {
    const { centre, forward, r } = end;
    const apex: Vec = [centre[0] + forward[0] * r, centre[1] + forward[1] * r];
    const out = (p: Vec, toward: Vec, k: number): Vec => [
      p[0] + toward[0] * k,
      p[1] + toward[1] * k,
    ];
    const inward: Vec = [(to[0] - from[0]) / 2, (to[1] - from[1]) / 2];
    return (
      `C${pt(out(from, forward, K * r))} ${pt(out(apex, [-inward[0], -inward[1]], K))} ${pt(apex)}` +
      `C${pt(out(apex, inward, K))} ${pt(out(to, forward, K * r))} ${pt(to)}`
    );
  };
  let d = `M${pt(left[0]!)}`;
  for (const p of left.slice(1)) d += `L${pt(p)}`;
  d += cap(ends[1]!, left[samples]!, right[samples]!);
  for (const p of right.slice(0, -1).reverse()) d += `L${pt(p)}`;
  d += cap(ends[0]!, right[0]!, left[0]!);
  return `${d}Z`;
}

/** The brow's points with the face's counter-squash about its middle, and raised `raise`. */
function browPoints(brow: BrowPose, counter: Vec, raise: number): [Vec, Vec, Vec] {
  const mid: Vec = [(brow.p0[0] + brow.p2[0]) / 2, (brow.p0[1] + brow.p2[1]) / 2];
  const place = (p: Vec): Vec => [
    mid[0] + (p[0] - mid[0]) * counter[0],
    mid[1] + (p[1] - mid[1]) * counter[1] - raise,
  ];
  return [place(brow.p0), place(brow.c), place(brow.p2)];
}

/** Which part of a brow is drawn: L leaves into its thickest point, R draws on from its inner end. */
function browRange(brow: BrowPose, side: "L" | "R"): { range: [number, number]; thin: number } {
  const draw = clamp(brow.draw);
  // Brow L leaves into its thickest point; thinning with it (not its square root) so no dot lingers.
  if (side === "L")
    return {
      range: [brow.peak * (1 - draw), brow.peak + (1 - brow.peak) * draw],
      thin: draw ** 0.8,
    };
  // Brow R draws on from its inner end, and thins in as it starts (an even stroke would be a dot).
  return { range: [0, draw], thin: Math.min(1, draw / 0.4) };
}

/** The eye under a brow, as drawn: its centre in the face, and its half width and height. */
interface EyeBox {
  readonly centre: Vec;
  readonly a: number;
  readonly b: number;
}

/**
 * How much higher a brow must sit to clear its eye by `gap`, its stroke `half` thick: small
 * Aunis draw big eyes and thick brows, and they must never touch.
 */
function clearance(points: [Vec, Vec, Vec], eye: EyeBox, half: number, gap: number): number {
  let lift = 0;
  for (let k = 0; k <= 12; k++) {
    const [x, y] = quad(...points, k / 12);
    const across = (x - eye.centre[0]) / eye.a;
    if (Math.abs(across) >= 1) continue;
    const top = eye.centre[1] - eye.b * Math.sqrt(1 - across * across);
    lift = Math.max(lift, y + half + gap - top);
  }
  return lift;
}

/** A brow placed to be drawn: its curve, the part of it drawn, and how thick. */
interface PlacedBrow {
  readonly points: [Vec, Vec, Vec];
  range: [number, number];
  readonly thin: number;
  readonly width: number;
}

/** A brow with its slant (how much higher one end is than the other) made `k` times as steep. */
function slanted(brow: BrowPose, k: number): BrowPose {
  if (k === 1) return brow;
  const mid = (brow.p0[1] + brow.p2[1]) / 2;
  const p0: Vec = [brow.p0[0], mid + (brow.p0[1] - mid) * k];
  const p2: Vec = [brow.p2[0], mid + (brow.p2[1] - mid) * k];
  // The middle keeps its height over the line between the ends.
  const t = clamp((brow.c[0] - brow.p0[0]) / (brow.p2[0] - brow.p0[0] || 1));
  const shift = lerp(p0[1] - brow.p0[1], p2[1] - brow.p2[1], t);
  return { ...brow, p0, p2, c: [brow.c[0], brow.c[1] + shift] };
}

function placeBrow(
  pose: BrowPose,
  side: "L" | "R",
  detail: Detail,
  minLine: number,
  counter: Vec,
  eye: EyeBox,
  gap: number,
): PlacedBrow {
  const brow = slanted(pose, detail.browSlant);
  const { range, thin } = browRange(brow, side);
  const width =
    detail.browTip !== null
      ? brow.w * brow.thick
      : Math.max(detail.browStroke, minLine) * brow.thick;
  const raise = detail.browTip !== null ? 0 : detail.browRaise;
  const lift = clearance(browPoints(brow, counter, raise), eye, width / 2, gap);
  return { points: browPoints(brow, counter, raise + lift), range, thin, width };
}

/**
 * Sorry's two brows keep `gap` between their inner ends (L's end, R's start): where they would
 * come closer, each gives up a little of its inner end, so two strokes never read as one.
 */
function apart(left: PlacedBrow, right: PlacedBrow, gap: number): void {
  if (right.range[1] - right.range[0] < 0.01 || left.range[1] - left.range[0] < 0.01) return;
  for (let step = 0; step < 24; step++) {
    const a = quad(...left.points, left.range[1]);
    const b = quad(...right.points, right.range[0]);
    const clear = Math.hypot(a[0] - b[0], a[1] - b[1]) - (left.width + right.width) / 2;
    if (clear >= gap) return;
    if (left.range[1] - left.range[0] < 0.4 || right.range[1] - right.range[0] < 0.4) return;
    left.range = [left.range[0], left.range[1] - 0.02];
    right.range = [right.range[0] + 0.02, right.range[1]];
  }
}

function browNode(
  brow: BrowPose,
  placed: PlacedBrow,
  detail: Detail,
  minLine: number,
  ink: string,
  pixel: number,
): SvgNode {
  const { points, range, thin, width } = placed;
  // A brow fades over the last part of its draw, so nothing of it is left behind (at 1x the last
  // few frames of a stroke shrinking into its point were a dark dot), and shows only once there
  // is a stroke to see (sorry's second brow began as a dot at its inner end).
  const opacity = num(smoothstep(0.2, detail.browFade, clamp(brow.draw)), 3);
  if (detail.browTip !== null)
    return node("path", {
      d: taperedBrow(brow, points, range, thin, detail.browTip, minLine),
      fill: ink,
      opacity,
    });
  if (detail.pixelBrows) {
    // Three pixels long and a pixel thick, square-ended, along the brow's own slant.
    const [p0, , p2] = points;
    const mid = mixVec(p0, p2, 0.5);
    const length = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) || 1;
    const along = (u: number): Vec => [
      mid[0] + ((p2[0] - p0[0]) / length) * (u - 0.5) * 3 * pixel,
      mid[1] + ((p2[1] - p0[1]) / length) * (u - 0.5) * 3 * pixel,
    ];
    return node("path", {
      d: `M${pt(along(range[0]))}L${pt(along(Math.max(range[0], range[1])))}`,
      fill: "none",
      stroke: ink,
      "stroke-width": num(1.3 * pixel * thin, 2),
      "stroke-linecap": "butt",
      opacity,
    });
  }
  const [a, q, b] = subQuad(...points, range[0], Math.max(range[0], range[1]));
  return node("path", {
    d: `M${pt(a)}Q${pt(q)} ${pt(b)}`,
    fill: "none",
    stroke: ink,
    "stroke-width": num(width * thin, 2),
    "stroke-linecap": "round",
    opacity,
  });
}

/** The shortest distance from `p` to the closed outline `points`. */
function distanceTo(points: readonly Vec[], p: Vec): number {
  let best = Infinity;
  for (let index = 0; index < points.length; index++) {
    const a = points[index]!;
    const b = points[(index + 1) % points.length]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}

/** How far a mark moves out along itself: its drift as it leaves, less how far in it sits. */
function markShift(
  line: readonly [Vec, Vec],
  mark: MarkPose,
  detail: Detail,
  marksIn: number,
  outline: readonly Vec[],
  clear: number,
): { inner: Vec; outer: Vec; along: Vec } {
  const [inner, outer] = line;
  const length = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]);
  const along: Vec = [(outer[0] - inner[0]) / length, (outer[1] - inner[1]) / length];
  let shift = mark.drift - detail.markIn - marksIn;
  // It keeps clear of Auni as drawn: where the curl or the body comes close, it moves out.
  const near: Vec = [inner[0] + along[0] * shift, inner[1] + along[1] * shift];
  const room = distanceTo(outline, near) - clear;
  if (room < 0) shift -= room;
  return {
    inner: [inner[0] + along[0] * shift, inner[1] + along[1] * shift],
    outer: [outer[0] + along[0] * shift, outer[1] + along[1] * shift],
    along,
  };
}

/**
 * A mark's visible part, as a line, and its stroke (it grows from nothing as it starts). It
 * keeps a pixel clear of Auni (`outline`, in the marks' space). It fades with how much of it is
 * drawn, so a mark drawing on or leaving is never a lone dot.
 */
function markNode(
  line: readonly [Vec, Vec],
  mark: MarkPose,
  detail: Detail,
  minLine: number,
  marksIn: number,
  outline: readonly Vec[],
  units: number,
): SvgNode {
  const stroke = Math.max(detail.markStroke, minLine);
  const { inner, outer } = markShift(line, mark, detail, marksIn, outline, stroke / 2 + units);
  const dx = outer[0] - inner[0];
  const dy = outer[1] - inner[1];
  const at = (t: number): Vec => [inner[0] + dx * t, inner[1] + dy * t];
  const a = at(clamp(mark.from));
  const b = at(clamp(mark.to));
  const drawn = Math.max(0, mark.to - mark.from);
  const visible = drawn * Math.hypot(dx, dy);
  const width = visible <= 0.01 ? 0 : stroke * Math.min(1, visible / stroke);
  return node("line", {
    x1: num(a[0]),
    y1: num(a[1]),
    x2: num(b[0]),
    y2: num(b[1]),
    "stroke-width": num(width, 2),
    opacity: num(smoothstep(0.15, 0.45, drawn), 3),
  });
}

/**
 * Under 32 px a set's marks are two short ticks, parallel and a clear pixel apart, each three
 * whole pixels on the diagonal that points out from the head (up and left for attention, up and
 * right for joy), a clear pixel off Auni. At 1x a slanted line of a pixel and a bit draws as a
 * cluster of dust, and two whole-pixel lines at right angles as a crop mark: these read as marks.
 * Each draws on from its inner pixel, a pixel at a time, and leaves the same way, seen only
 * while two of its pixels or more are.
 */
function pixelTicks(
  set: MarkSet,
  marks: readonly MarkPose[],
  detail: Detail,
  marksIn: number,
  outline: readonly Vec[],
  units: number,
  grid: Vec,
): SvgNode[] {
  const out: Vec = set === "attention" ? [-1, -1] : [1, -1];
  const cell = (value: number, origin: number) =>
    origin + (Math.floor((value - origin) / units) + 0.5) * units;
  const clearOf = (point: Vec) => distanceTo(outline, point) >= 2 * units;
  const centres = detail.marks.map((index) => {
    const { inner, outer } = markShift(
      MARKS[set].lines[index]!,
      marks[index]!,
      detail,
      marksIn,
      outline,
      2 * units,
    );
    const mid = mixVec(inner, outer, 0.5);
    let centre: Vec = [cell(mid[0], grid[0]), cell(mid[1], grid[1])];
    // A clear pixel and more between every pixel of it and Auni: out along itself until there is.
    for (
      let step = 0;
      step < 4 && !tickPixels(centre, out, detail.tickWidth, units).every(clearOf);
      step++
    )
      centre = [centre[0] + out[0] * units, centre[1] + out[1] * units];
    return centre;
  });
  // A clear pixel between two: across the diagonal they stand four steps apart or more.
  const across: Vec = [-out[1], out[0]];
  const first = centres[0]!;
  const gap = () =>
    ((centres[1]![0] - first[0]) * across[0] + (centres[1]![1] - first[1]) * across[1]) / units;
  const side = centres.length > 1 && gap() >= 0 ? 1 : -1;
  for (let step = 0; centres.length > 1 && Math.abs(gap()) < 4 && step < 8; step++) {
    const [x, y] = centres[1]!;
    centres[1] =
      step % 2 === 0 ? [x + side * across[0] * units, y] : [x, y + side * across[1] * units];
  }
  return centres.map((centre, n) => {
    const mark = marks[detail.marks[n]!]!;
    // Seen only once two of its pixels are: a lone pixel of a tick is a speck of dust.
    const whole = smoothstep(0.3, 0.7, mark.to - mark.from);
    const pixels = tickPixels(centre, out, detail.tickWidth, units).map(([x, y], index) => {
      const k = Math.floor(index / detail.tickWidth);
      const shown = clamp(3 * mark.to - k) - clamp(3 * mark.from - k);
      return node("rect", {
        x: num(x - units / 2),
        y: num(y - units / 2),
        width: num(units),
        height: num(units),
        opacity: num(clamp(shown) * whole, 3),
      });
    });
    return node("g", {}, pixels);
  });
}

/**
 * A tick's pixels' centres, inner end first, a step of the diagonal at a time: one pixel a step,
 * or two side by side (the second toward the head), so a tick at 16 px is one unbroken stroke and
 * never a row of pixels touching only at their corners, which reads as dots.
 */
function tickPixels(centre: Vec, out: Vec, width: number, units: number): Vec[] {
  return [-1, 0, 1].flatMap((k) =>
    Array.from({ length: width }, (_, side): Vec => [
      centre[0] + (out[0] * k - out[0] * side) * units,
      centre[1] + out[1] * k * units,
    ]),
  );
}

/** A linear gradient in the drawing's own units, from the first point to the second. */
const linear = (id: string, [from, to]: readonly Vec[], list: SvgNode[]): SvgNode =>
  node(
    "linearGradient",
    {
      id,
      gradientUnits: "userSpaceOnUse",
      x1: num(from![0]),
      y1: num(from![1]),
      x2: num(to![0]),
      y2: num(to![1]),
    },
    list,
  );

/** A radial gradient in the drawing's own units, about `centre`, `r` across. */
const radial = (id: string, centre: Vec, r: number, list: SvgNode[]): SvgNode =>
  node(
    "radialGradient",
    { id, gradientUnits: "userSpaceOnUse", cx: num(centre[0]), cy: num(centre[1]), r: String(r) },
    list,
  );

/** The body's outline points, its top lagging the lean by `lag` degrees. */
const outlinePoints = memo((lag) => BODY_POINTS.map((point) => bend(Number(lag), point)));
const outlineFor = memo((lag) => smoothPath(outlinePoints(lag), true));

/** The whole numbers from `from` down to `to`, both in. */
const range = (from: number, to: number): number[] =>
  Array.from({ length: from - to + 1 }, (_, index) => from - index);

/**
 * The fold's line: one smooth curve (Catmull-Rom, as `smoothPath` draws) from its start on the
 * head, through the curl's underside points from its root to the notch, sampled three to a
 * segment, with how far along it each sample is (0..1). Its own curve, not the curl's closed one,
 * whose tangent at the root turns up toward the crown and would kink the fold where it starts.
 */
const UNDERSIDE = (() => {
  const line: Vec[] = [FOLD.from, ...range(21, 13).map((index) => CURL_POINTS[index]!)];
  const at = (index: number) => line[Math.max(0, Math.min(line.length - 1, index))]!;
  const points: Vec[] = [];
  for (let index = 0; index < line.length - 1; index++) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const c1: Vec = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Vec = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      const u = 1 - t;
      points.push([
        u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0],
        u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1],
      ]);
    }
  }
  points.push(line.at(-1)!);
  const run = points.map((_, index) =>
    points
      .slice(1, index + 1)
      .reduce((sum, p, k) => sum + Math.hypot(p[0] - points[k]![0], p[1] - points[k]![1]), 0),
  );
  return points.map((point, index) => ({ point, along: run[index]! / run.at(-1)! }));
})();

/** The fold's thickness `along` the underside (0 at the root, 1 at the notch): a brush stroke. */
function foldWidth(along: number): number {
  const { width, peak, end } = FOLD;
  const rise = (t: number) => Math.sin((Math.PI / 2) * clamp(t)) ** 0.8;
  return along < peak
    ? width * rise(along / peak)
    : width * (end + (1 - end) * rise((1 - along) / (1 - peak)));
}

/**
 * The fold as one closed shape along the bent underside: its lower edge the fold's tapered
 * thickness into the head, its upper edge a little up inside the curl, which covers it.
 */
function foldPath(under: readonly Vec[]): string {
  const lower: Vec[] = [];
  const upper: Vec[] = [];
  under.forEach((point, index) => {
    const a = under[Math.max(0, index - 1)]!;
    const b = under[Math.min(under.length - 1, index + 1)]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    // Into the head: the underside runs root to notch, so the head is on its left-hand side.
    const n: Vec = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
    const w = foldWidth(UNDERSIDE[index]!.along);
    lower.push([point[0] + n[0] * w, point[1] + n[1] * w]);
    // Hidden under the curl, except at its root, where the curl's paint comes in over it.
    const hidden = 4 * clamp(UNDERSIDE[index]!.along / 0.25);
    upper.push([point[0] - n[0] * hidden, point[1] - n[1] * hidden]);
  });
  return `${smoothPath(lower, false)}${smoothPath(upper.reverse(), false).replace(/^M/, "L")}Z`;
}

/**
 * The curl, for its bends and its turn: its outline, the line its colour runs along, the fold
 * under it, and the points its light and its volume are drawn from.
 */
const curlFor = memo((key) => {
  const [lag = 0, chain = 1, shift = 0, ...angles] = key.split("|").map(Number);
  const on = (point: Vec) => bend(lag, curlBend(angles, chain, shift, point));
  const points = CURL_POINTS.map(on);
  const under = UNDERSIDE.map(({ point }) => on(point));
  return {
    points,
    curl: smoothPath(points, true),
    curlFade: CURL_FADE.map(on),
    grows: on(CURL_GROWS.centre),
    depth: on(CURL_DEPTH.centre),
    shine: on(CURL_SHINE.centre),
    fold: foldPath(under),
    foldEnds: [under[0]!, under.at(-1)!],
    shadow: on(FOLD.shadow.centre),
    silhouette: silhouetteFor(outlinePoints(String(lag)), points),
  };
});


/** Twice the signed area of a closed outline: its sign says which way round it runs. */
const winding = (points: readonly Vec[]): number =>
  points.reduce((sum, [x, y], index) => {
    const [x2, y2] = points[(index + 1) % points.length]!;
    return sum + x * y2 - x2 * y;
  }, 0);
/** The curl runs round the other way from the body; turned, the two fill as one (nonzero). */
const CURL_TURNED = Math.sign(winding(CURL_POINTS)) !== Math.sign(winding(BODY_POINTS));

/** Auni's whole silhouette, body and curl as one shape: what the glow is drawn from. */
const silhouetteFor = (body: readonly Vec[], curl: readonly Vec[]): string =>
  smoothPath(body, true) + smoothPath(CURL_TURNED ? [...curl].reverse() : curl, true);

/** The glow's peak, at the silhouette, at full glow. */
const HALO_PEAK = 0.6;
/** The hold's light from within, at its brightest (× the light channel). */
const INNER_PEAK = 0.75;

/**
 * The glow's copies of the outline, smallest first: how far out each reaches (0 at the
 * silhouette, 1 at the edge) and the light's level (× its peak) just inside and just outside its
 * edge. The light falls as (1 − u)², soft and fastest near Auni, in equal steps, so no step
 * stands out as a band.
 */
const haloRings = memo((key) => {
  const count = Number(key);
  return Array.from({ length: count }, (_, index) => {
    const inside = (count - index) / count;
    const outside = (count - index - 1) / count;
    // Where the fall crosses halfway between the two levels: (1 − u)² = level.
    return { u: 1 - Math.sqrt((inside + outside) / 2), inside, outside };
  });
});

/** A mask's luminance from black to white, black up to `from` and smooth from there on. */
const ramp = (from: number): Stop[] =>
  [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const level = Math.round(255 * smoothstep(0, 1, t));
    const hex = level.toString(16).padStart(2, "0");
    return [from + (1 - from) * t, `#${hex}${hex}${hex}`];
  });

/** A palette's gradient stops, built once. */
const stopsFor = memo((name) => {
  const palette = PALETTES[name as keyof typeof PALETTES];
  return {
    shade: stops(palette.shade),
    blush: stops(palette.blush),
    curl: stops(palette.curl),
    // Round the notch's mouth: no light within its core, then rising smoothly to all of it (a
    // mask's luminance), as the light falls off Auni's edge.
    notch: stops(ramp(NOTCH.core)),
    // The curl's paint comes in round its root (a mask's luminance).
    grows: stops(ramp(0.2)),
    // The fold: in from nothing at the root, dark along the curl, lighter by the notch.
    fold: stops([
      [0, palette.crease, 0],
      [0.06, palette.crease, 0.95],
      [0.6, palette.crease, 0.95],
      [1, palette.crease, 0.75],
    ]),
    shadow: stops([
      [0, palette.crease, FOLD.shadow.dark],
      [0.35, palette.crease, 0.6 * FOLD.shadow.dark],
      [0.7, palette.crease, 0.18 * FOLD.shadow.dark],
      [1, palette.crease, 0],
    ]),
    depth: stops([
      [CURL_DEPTH.from, palette.curlDepth, 0],
      [1, palette.curlDepth, 0.45],
    ]),
    shine: stops([
      [0, palette.curlShine, 0.3],
      [1, palette.curlShine, 0],
    ]),
    inner: stops([
      [0, palette.inner, 1],
      [0.45, palette.inner, 0.6],
      [0.8, palette.inner, 0.15],
      [1, palette.inner, 0],
    ]),
    floor: stops(palette.floor),
  };
});

/**
 * The body's core light, its centre lifted toward white by a tiny Auni's glow and the hold's
 * light (bigger ones draw that light inside the body instead), its rim kept so it still reads.
 */
const coreStopsFor = memo((key) => {
  const [name, level, light, glowLift] = key.split("|") as [
    keyof typeof PALETTES,
    string,
    string,
    string,
  ];
  const palette = PALETTES[name];
  return stops(
    (level === "3" ? palette.smallCore : palette.core).map(([offset, colour, opacity], index) => [
      offset,
      index === 0 ? toWhite(colour, Number(light) + Number(glowLift)) : colour,
      opacity,
    ]),
  );
});

/** Where the body's outline crosses the line at height `y`: its left and right edges. */
function edgesAt(outline: readonly Vec[], y: number): [number, number] {
  let left = Infinity;
  let right = -Infinity;
  for (let index = 0; index < outline.length; index++) {
    const a = outline[index]!;
    const b = outline[(index + 1) % outline.length]!;
    if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
    const x = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  return [left, right];
}

/**
 * Where a pose puts things: the body's transform (squash and lean about the foot, its offset),
 * the face's on the body (its slide, roll, and the top's lag), and each eye's centre and size in
 * the face.
 */
function placed(pose: Pose, detail: Detail, units: number) {
  const [sx, sy] = squashScale(pose.squash);
  const lag = pose.leanTop - pose.lean;
  const body = compose(
    translation(pose.bodyX, pose.bodyY),
    compose(rotation(pose.lean, FOOT), scaling(sx, sy, FOOT)),
  );
  const [gx, gy] = pose.gaze;
  const reach = detail.gazeTravel;
  // A small Auni's face goes further with its eyes (its springs carry the first share).
  const slide = translation((reach - 1) * GAZE.head[0] * gx, (reach - 1) * GAZE.head[1] * gy);
  let face = compose(
    rotation(bendAt(lag, FACE_CENTRE[1]), FOOT),
    compose(translation(pose.faceX, pose.faceY), compose(rotation(pose.roll, FACE_CENTRE), slide)),
  );
  const counter: Vec = [sx ** -0.6, sy ** -0.6];
  // The eyes move inside the face; the far eye moves a little more and narrows (a round head).
  const eyes = EYES.map((rest, index) => {
    const eye = pose.eyes[index]!;
    const far = (index === 0 && gx > 0) || (index === 1 && gx < 0);
    const ax = Math.abs(gx);
    const narrow = (1 - 0.16 * ax) * (far ? 1 - 0.1 * ax : 1);
    return {
      centre: [
        rest.centre[0] + eye.dx + (GAZE.eyes[0] + (far ? GAZE.far : 0)) * gx * reach,
        rest.centre[1] + eye.dy + GAZE.eyes[1] * gy * reach,
      ] as Vec,
      // An open eye stays at least 2 px wide and 3 px tall.
      a: Math.max(rest.a * eye.size * eye.width * narrow * detail.eyeScale * counter[0], units),
      b: Math.max(rest.b * eye.size * detail.eyeScale * counter[1], 1.5 * units),
    };
  });
  // Where the face is not clipped by the head (under 32 px), it keeps a pixel of body beyond
  // each eye: a face turned to the rim must never bite the silhouette.
  if (detail.level >= 2) {
    const outline = outlinePoints(String(Math.round(lag * 200) / 200));
    let push = 0;
    for (const [index, eye] of eyes.entries()) {
      const side = index === 0 ? -1 : 1;
      const [x, y] = apply(face, [eye.centre[0] + side * eye.a, eye.centre[1]]);
      const [left, right] = edgesAt(outline, y);
      if (side > 0) push = Math.min(push, right - units - x);
      else push = Math.max(push, left + units - x);
    }
    if (push !== 0) face = compose(translation(push, 0), face);
  }
  return { sx, lag, body, face, eyes, counter };
}

/** The pose as an SVG tree, for `size` px in `palette`. */
export function scene(
  lit: Pose,
  { size, palette, id, dpr = 2, snap = false, unlit = false }: SceneOptions,
): SvgNode {
  const sized = detailFor(size);
  const detail: Detail = unlit
    ? { ...sized, halo: null, marks: sized.marks.length > 0 ? sized.marks : UNLIT_MARKS }
    : sized;
  const pose: Pose = unlit ? { ...lit, glow: 0 } : lit;
  const units = unitsPerPx(size);
  const minLine = 1.25 * units;
  const { sx, lag, body, face, eyes, counter } = placed(pose, detail, units);

  // The body's outline and the curl, cached by their angles.
  const turn = String(Math.round(lag * 200) / 200);
  const outline = outlineFor(turn);
  const bends = pose.curl.map(
    (angle, index) => Math.round((angle + (index === 2 ? detail.hook : 0)) * 100) / 100,
  );
  const shift = Math.round(CURL_TURN * pose.faceX * 10) / 10;
  const curl = curlFor(`${turn}|${detail.chain}|${shift}|${bends.join("|")}`);

  // A tiny Auni at rest puts its eyes on the pixel grid (half a device pixel), so they stay
  // crisp; shut, it puts the lids' line through the middle of a row of device pixels, so a line
  // a pixel and a bit thick is one dark row and not two grey ones.
  let onGrid: Matrix = face;
  if ((detail.level === 3 || snap) && pose.still) {
    const eye = pose.eyes[0]!;
    const shut = eye.close >= 0.9 && eye.smile < 0.1;
    const rest = EYES[0]!;
    const lid = shut
      ? (detail.shut.low * rest.b + 0.4 * eye.sag * detail.shut.sag) * detail.eyeScale
      : 0;
    const [x, y] = apply(compose(body, face), [eyes[0]!.centre[0], eyes[0]!.centre[1] + lid]);
    const step = units / dpr / 2;
    const [vx, vy] = detail.view;
    if (snap) {
      // Whole pixels, by the eye's own size: an odd count's middle is a pixel's middle.
      const pixel = units / dpr;
      const middle = (across: number) => (Math.floor(across / pixel) % 2 === 1 ? 0.5 : 0);
      const onto = (at: number, from: number, offset: number) =>
        (Math.round((at - from) / pixel - offset) + offset) * pixel + from - at;
      const [fx, fy] = [middle(2 * eyes[0]!.a), shut ? 0.5 : middle(2 * eyes[0]!.b)];
      onGrid = compose(translation(onto(x, vx, fx), onto(y, vy, fy)), face);
    } else {
      const row = shut
        ? (Math.floor((y - vy) / (2 * step)) + 0.5) * 2 * step + vy - y
        : Math.round((y - vy) / step) * step + vy - y;
      onGrid = compose(translation(Math.round((x - vx) / step) * step + vx - x, row), face);
    }
  }
  const eyeNodes = EYES.map((rest, index) => {
    const { d, stroke } = eyePath(
      rest,
      pose.eyes[index]!,
      detail,
      minLine,
      eyes[index]!,
      eyes[index]!.centre,
      index === 0 ? -1 : 1,
    );
    return node("path", {
      d,
      fill: palette.ink,
      stroke: palette.ink,
      "stroke-width": num(stroke, 2),
      "stroke-linejoin": "round",
    });
  });
  const gap = detail.browGap * units;
  const browL = placeBrow(pose.browL, "L", detail, minLine, counter, eyes[0]!, gap);
  const browR = placeBrow(pose.browR, "R", detail, minLine, counter, eyes[1]!, gap);
  apart(browL, browR, detail.browsApart * units);
  const faceGroup = node("g", { transform: matrixAttr(onGrid) }, [
    ...eyeNodes,
    browNode(pose.browL, browL, detail, minLine, palette.ink, units),
    browNode(pose.browR, browR, detail, minLine, palette.ink, units),
  ]);

  const ref = (name: string) => `url(#${id}-${name})`;
  const light = clamp(pose.light);
  // The hold's light is drawn inside the body where it is clipped (inBody); a tiny Auni's body,
  // which isn't, lifts its core instead, as it does for its glow.
  const clipped = detail.level <= 1 || detail.blush;
  const glowLift = detail.halo === null ? 0.4 * clamp(pose.glow) : 0;
  const coreLift = clipped ? 0 : 0.55 * light;
  const coreStops = coreStopsFor(
    `${palette.name}|${detail.level}|${Math.round(coreLift * 100) / 100}|${Math.round(glowLift * 100) / 100}`,
  );

  const defs: SvgNode[] = [
    node(
      "radialGradient",
      { id: `${id}-core`, gradientUnits: "userSpaceOnUse", cx: "350", cy: "335", r: "275" },
      coreStops,
    ),
    // The curl's outline, drawn once and used for the curl and for its shadow on the head.
    node("path", { id: `${id}-lock`, d: curl.curl }),
  ];
  const shared = stopsFor(palette.name);
  if (detail.shading) defs.push(node("radialGradient", { id: `${id}-shade` }, shared.shade));
  if (detail.blush) defs.push(node("radialGradient", { id: `${id}-blush` }, shared.blush));
  if (detail.curlGradient) defs.push(linear(`${id}-curl`, curl.curlFade, shared.curl));
  const halo = detail.halo;
  const glowNodes: SvgNode[] = [];
  if (halo) {
    // The glow is Auni's own silhouette drawn a little bigger again and again about the glow's
    // centre, each copy faint, so the light hugs the real outline and reaches less beneath it.
    // It is masked out of the notch under the curl, a crevice the light doesn't reach, taken
    // from the curl and the rim as they are now (a lifted curl opens it wider).
    const rim = outlinePoints(turn);
    const lobe = curl.points[NOTCH.lobe]!;
    const foot = rim[NOTCH.rim]!;
    const along: Vec = [foot[0] - lobe[0], foot[1] - lobe[1]];
    const length = Math.hypot(...along) || 1;
    // The mouth's normal, pointing out of the notch (away from the crown).
    const out: Vec = [along[1] / length, -along[0] / length];
    const mid = mixVec(lobe, foot, 0.5);
    const outward = (point: Vec, by: number): Vec => [
      point[0] + out[0] * by,
      point[1] + out[1] * by,
    ];
    const deep = [
      ...curl.points.slice(NOTCH.lobe),
      ...[0, ...range(rim.length - 1, NOTCH.rim)].map((index) => rim[index]!),
    ];
    // Round the mouth the light dims smoothly into the crevice, from the rim below it and from
    // the lobe above it, so it never stops at a line.
    const centre = outward(mid, -NOTCH.inset);
    defs.push(
      node("path", { id: `${id}-whole`, d: curl.silhouette }),
      radial(`${id}-dim`, centre, NOTCH.reach, shared.notch),
      node(
        "mask",
        {
          id: `${id}-notch`,
          maskUnits: "userSpaceOnUse",
          x: "-200",
          y: "-200",
          width: "1000",
          height: "1000",
        },
        [
          node("rect", { x: "-200", y: "-200", width: "1000", height: "1000", fill: "#FFFFFF" }),
          node("circle", {
            cx: num(centre[0]),
            cy: num(centre[1]),
            r: String(NOTCH.reach),
            fill: ref("dim"),
          }),
          node("path", { d: `M${deep.map(pt).join("L")}Z`, fill: "#000000" }),
        ],
      ),
    );
    // How bright: the glow sets the peak. (The hold's light is inside Auni, not on its edge.)
    const peak = HALO_PEAK * Math.min(1, palette.glowGain * clamp(pose.glow, 0, 1.2));
    const rings = haloRings(String(halo.rings));
    const copies: SvgNode[] = [];
    const level = (index: number) => {
      const ring = rings[index];
      return ring ? Math.min(0.96, peak * ring.inside) : 0;
    };
    // The hold's light spreads it at small sizes, gathering late (the fill squared): half reaches
    // a little further than waiting's, full furthest.
    const spread = halo.spread * (1 + detail.hold.bloom * light * light);
    rings.forEach((ring, index) => {
      const scale = 1 + spread * ring.u;
      const opacity = 1 - (1 - level(index)) / (1 - level(index + 1));
      copies.push(
        node("use", {
          href: `#${id}-whole`,
          transform: matrixAttr(scaling(scale, scale, GLOW_CENTRE)),
          opacity: num(Math.max(0, opacity), 3),
        }),
      );
    });
    glowNodes.push(node("g", { fill: palette.glow, mask: ref("notch") }, copies));
  }
  if (detail.floor) defs.push(node("radialGradient", { id: `${id}-floor` }, shared.floor));
  if (clipped) {
    defs.push(
      node("clipPath", { id: `${id}-clip` }, [node("path", { d: outline })]),
      node("radialGradient", { id: `${id}-inner` }, shared.inner),
    );
  }
  if (detail.shading) {
    defs.push(
      linear(`${id}-fold`, curl.foldEnds, shared.fold),
      // Across the ellipse in its own box: the fall runs to its edge every way.
      node("radialGradient", { id: `${id}-shadow` }, shared.shadow),
      radial(`${id}-depth`, curl.depth, CURL_DEPTH.r, shared.depth),
      radial(`${id}-shine`, curl.shine, CURL_SHINE.r, shared.shine),
      node(
        "mask",
        {
          id: `${id}-grows`,
          maskUnits: "userSpaceOnUse",
          x: "-200",
          y: "-200",
          width: "1000",
          height: "1000",
        },
        [
          radial(`${id}-root`, curl.grows, CURL_GROWS.r, shared.grows),
          node("rect", { x: "-200", y: "-200", width: "1000", height: "1000", fill: ref("root") }),
        ],
      ),
    );
  }

  const children: SvgNode[] = [node("defs", {}, defs)];
  if (detail.floor) {
    // The shadow keeps to the floor: smaller and fainter the higher Auni is off it. It is a soft
    // pool tucked under the foot, its top half behind the body, so only a faint fall of it shows
    // below: a thin band clear of the body read as a seam on the paper.
    const height = clamp(pose.air / 45);
    children.push(
      node("ellipse", {
        cx: num(300 + pose.bodyX),
        cy: "498",
        rx: num(175 * sx * palette.floorWidth * (1 - 0.45 * height)),
        ry: num(26 * (1 - 0.3 * height)),
        fill: ref("floor"),
        opacity: num(1 - 0.6 * height, 3),
      }),
    );
  }

  const inBody: SvgNode[] = [];
  if (detail.shading) {
    inBody.push(node("circle", { cx: "160", cy: "495", r: "225", fill: ref("shade") }));
  }
  if (clipped) {
    // The hold's light, from within: Auni brightens behind its face as the pill fills.
    const [cx, cy] = INNER_LIGHT.centre;
    inBody.push(
      node("circle", {
        cx: String(cx),
        cy: String(cy),
        r: String(INNER_LIGHT.r),
        fill: ref("inner"),
        opacity: num(INNER_PEAK * light, 3),
      }),
    );
  }
  if (detail.blush) {
    const blush = Math.max(0, pose.blush);
    inBody.push(
      node("circle", {
        cx: "462",
        cy: "405",
        r: num(165 * (1 + 0.25 * Math.max(0, blush - 1))),
        fill: ref("blush"),
        opacity: num(Math.min(1, blush), 3),
      }),
    );
  }
  if (detail.shading) {
    // The fold under the curl: its soft shadow by the notch, then the one crisp tapered stroke.
    const [sx0, sy0] = curl.shadow;
    const { r, squeeze, angle } = FOLD.shadow;
    inBody.push(
      node("ellipse", {
        cx: num(sx0),
        cy: num(sy0),
        rx: String(r),
        ry: num(r * squeeze),
        transform: `rotate(${angle} ${num(sx0)} ${num(sy0)})`,
        fill: ref("shadow"),
      }),
      node("path", { d: curl.fold, fill: ref("fold") }),
    );
  }
  // The face goes behind the head's rim when it slides there (32 px and up).
  if (detail.level <= 1) inBody.push(faceGroup);

  // The glow, behind the body: it leans and squashes with it.
  const bodyChildren: SvgNode[] = [...glowNodes, node("path", { d: outline, fill: ref("core") })];
  if (clipped) bodyChildren.push(node("g", { "clip-path": ref("clip") }, inBody));
  if (detail.level > 1) bodyChildren.push(faceGroup);
  const lock = node("use", {
    href: `#${id}-lock`,
    fill: detail.curlGradient ? ref("curl") : palette.smallCurl,
  });
  if (detail.shading) {
    // The curl grows out of the crown, deepens toward its underside and catches the light on its
    // lobe, as the art's does.
    bodyChildren.push(
      node("g", { mask: ref("grows") }, [
        lock,
        node("use", { href: `#${id}-lock`, fill: ref("depth") }),
        node("use", { href: `#${id}-lock`, fill: ref("shine") }),
      ]),
    );
  } else bodyChildren.push(lock);
  children.push(node("g", { transform: matrixAttr(body) }, bodyChildren));

  // The marks keep clear of the curl and the body, as drawn (in the marks' space). On the pixel
  // grid they move with the body in whole pixels.
  const [markX, markY] = detail.pixelMarks
    ? [Math.round(pose.bodyX / units) * units, Math.round(pose.bodyY / units) * units]
    : [pose.bodyX, pose.bodyY];
  const toMarks = compose(translation(-markX, -markY), body);
  const around = [...curl.points, ...outlinePoints(turn)].map((p) => apply(toMarks, p));
  const grid: Vec = [detail.view[0], detail.view[1]];
  const markGroup = (set: MarkSet) =>
    detail.pixelMarks
      ? pixelTicks(set, pose.marks[set], detail, pose.marksIn, around, units, grid)
      : detail.marks.map((index) =>
          markNode(
            MARKS[set].lines[index]!,
            pose.marks[set][index]!,
            detail,
            minLine,
            pose.marksIn,
            around,
            units,
          ),
        );
  children.push(
    node(
      "g",
      {
        transform: `translate(${num(markX)} ${num(markY)})`,
        stroke: detail.level >= 2 ? palette.marksSmall : palette.marks,
        fill: palette.marksSmall,
        "stroke-linecap": "round",
      },
      [...markGroup("attention"), ...markGroup("joy")],
    ),
  );

  const [vx, vy, vw, vh] = detail.view;
  return node("svg", { viewBox: `${vx} ${vy} ${vw} ${vh}`, overflow: "visible" }, children);
}

/** Where Auni's landmarks are drawn, in the drawing's art units: what tests measure motion by. */
export function landmarks(pose: Pose, size: number) {
  const detail = detailFor(size);
  const units = unitsPerPx(size);
  const { lag, body, face, eyes } = placed(pose, detail, units);
  const onFace = compose(body, face);
  const turn = String(Math.round(lag * 200) / 200);
  const outline = outlinePoints(turn);
  const curl = [pose.curl[0], pose.curl[1], pose.curl[2] + detail.hook];
  const onCurl = (point: Vec) =>
    bend(lag, curlBend(curl, detail.chain, CURL_TURN * pose.faceX, point));
  // The room each eye leaves at the rim: left of the left eye, right of the right (body units).
  const room = eyes.map((eye, index) => {
    const side = index === 0 ? -1 : 1;
    const [x, y] = apply(face, [eye.centre[0] + side * eye.a, eye.centre[1]]);
    const [left, right] = edgesAt(outline, y);
    return side > 0 ? right - x : x - left;
  });
  return {
    eyes: eyes.map(({ centre }) => apply(onFace, centre)),
    brows: [pose.browL.p0, pose.browL.p2, pose.browR.p0, pose.browR.p2].map((point) =>
      apply(onFace, point),
    ),
    top: apply(body, bend(lag, BODY_POINTS[0]!)),
    side: apply(body, bend(lag, BODY_POINTS[12]!)),
    bottom: apply(body, bend(lag, BODY_POINTS[23]!)),
    curlTip: apply(body, onCurl(CURL_POINTS[8]!)),
    room: room as [number, number],
    // How far the curl's lobe stays from the head below it: the notch, open (body units).
    notch: Math.min(
      ...CURL_POINTS.slice(10, 13).map((point) => distanceTo(outline, onCurl(point))),
    ),
    // The notch's open wedge, as drawn: where the lobe meets the head, the lobe's lowest point,
    // and the rim below it.
    wedge: [
      apply(body, onCurl(CURL_POINTS[14]!)),
      apply(body, onCurl(CURL_POINTS[NOTCH.lobe]!)),
      apply(body, outline[37]!),
    ] as [Vec, Vec, Vec],
    // The silhouette round the notch, as drawn: down the lobe's outer side into the notch, then
    // from the rim below it down to the blush. Where the light is measured as it dims (record.ts).
    rim: [
      ...[7, 8, 9, 10, NOTCH.lobe].map((index) => apply(body, onCurl(CURL_POINTS[index]!))),
      ...[NOTCH.rim, 35, 34, 33, 32, 31].map((index) => apply(body, outline[index]!)),
    ],
  };
}
