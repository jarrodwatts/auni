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
  CREASE_SHADOW,
  CURL_FADE,
  CURL_JOINTS,
  CURL_POINTS,
  CURL_SEGMENTS,
  CURL_TURN,
  EYES,
  EYE_TILT,
  FACE_CENTRE,
  FOOT,
  GAZE,
  GLOW_CENTRE,
  KAPPA as K,
  MARKS,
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
}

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
  const sq = clamp(eye.squint);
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

function placeBrow(
  brow: BrowPose,
  side: "L" | "R",
  detail: Detail,
  minLine: number,
  counter: Vec,
  eye: EyeBox,
  gap: number,
): PlacedBrow {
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
): SvgNode {
  const { points, range, thin, width } = placed;
  // A brow fades over the last part of its draw, so nothing of it is left behind: at 1x the
  // last few frames of a stroke shrinking into its point were a dark dot.
  const opacity = num(smoothstep(0, detail.browFade, clamp(brow.draw)), 3);
  if (detail.browTip !== null)
    return node("path", {
      d: taperedBrow(brow, points, range, thin, detail.browTip, minLine),
      fill: ink,
      opacity,
    });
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

/**
 * A mark's visible part, as a line, and its stroke (it grows from nothing as it starts). It
 * keeps a pixel clear of Auni (`outline`, in the marks' space): where the curl or the body comes
 * close, it moves out along itself.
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
  const [inner, outer] = line;
  const dx = outer[0] - inner[0];
  const dy = outer[1] - inner[1];
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const stroke = Math.max(detail.markStroke, minLine);
  let shift = mark.drift - detail.markIn - marksIn;
  const near = inner[0] + ux * shift;
  const room = distanceTo(outline, [near, inner[1] + uy * shift]) - stroke / 2 - units;
  if (room < 0) shift -= room;
  const at = (t: number): Vec => [inner[0] + dx * t + ux * shift, inner[1] + dy * t + uy * shift];
  const a = at(clamp(mark.from));
  const b = at(clamp(mark.to));
  const visible = Math.max(0, mark.to - mark.from) * length;
  const width = visible <= 0.01 ? 0 : stroke * Math.min(1, visible / stroke);
  return node("line", {
    x1: num(a[0]),
    y1: num(a[1]),
    x2: num(b[0]),
    y2: num(b[1]),
    "stroke-width": num(width, 2),
  });
}

/** The body's outline points, its top lagging the lean by `lag` degrees. */
const outlinePoints = memo((lag) => BODY_POINTS.map((point) => bend(Number(lag), point)));
const outlineFor = memo((lag) => smoothPath(outlinePoints(lag), true));

/** The curl, for its bends and its turn, and the line its colour runs along. */
const curlFor = memo((key) => {
  const [lag = 0, chain = 1, shift = 0, ...angles] = key.split("|").map(Number);
  const on = (point: Vec) => bend(lag, curlBend(angles, chain, shift, point));
  const points = CURL_POINTS.map(on);
  return { points, curl: smoothPath(points, true), curlFade: CURL_FADE.map(on) };
});

/** A palette's gradient stops, built once. */
const stopsFor = memo((name) => {
  const palette = PALETTES[name as keyof typeof PALETTES];
  return {
    shade: stops(palette.shade),
    blush: stops(palette.blush),
    curl: stops(palette.curl),
    glow: stops(palette.glow),
    floor: stops(palette.floor),
  };
});

/** The body's core light, its centre lifted toward white by the hold's light (and a tiny Auni's glow). */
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
      index <= 1 ? toWhite(colour, Number(light) + (index === 0 ? Number(glowLift) : 0)) : colour,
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
export function scene(pose: Pose, { size, palette, id, dpr = 2 }: SceneOptions): SvgNode {
  const detail = detailFor(size);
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

  // A tiny Auni at rest puts its eyes on the pixel grid (half a device pixel), so they stay crisp.
  let onGrid: Matrix = face;
  if (detail.level === 3 && pose.still) {
    const [x, y] = apply(compose(body, face), eyes[0]!.centre);
    const step = units / dpr / 2;
    const [vx, vy] = detail.view;
    onGrid = compose(
      translation(
        Math.round((x - vx) / step) * step + vx - x,
        Math.round((y - vy) / step) * step + vy - y,
      ),
      face,
    );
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
    browNode(pose.browL, browL, detail, minLine, palette.ink),
    browNode(pose.browR, browR, detail, minLine, palette.ink),
  ]);

  const ref = (name: string) => `url(#${id}-${name})`;
  const light = clamp(pose.light);
  const glowLift = detail.halo === 0 ? 0.4 * clamp(pose.glow) : 0;
  const coreStops = coreStopsFor(
    `${palette.name}|${detail.level}|${Math.round(0.2 * light * 100) / 100}|${Math.round(glowLift * 100) / 100}`,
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
  if (detail.curlGradient) {
    const fade = curl.curlFade;
    defs.push(
      node(
        "linearGradient",
        {
          id: `${id}-curl`,
          gradientUnits: "userSpaceOnUse",
          x1: num(fade[0]![0]),
          y1: num(fade[0]![1]),
          x2: num(fade[1]![0]),
          y2: num(fade[1]![1]),
        },
        shared.curl,
      ),
    );
  }
  if (detail.halo > 0) defs.push(node("radialGradient", { id: `${id}-glow` }, shared.glow));
  if (detail.floor) defs.push(node("radialGradient", { id: `${id}-floor` }, shared.floor));
  const clipped = detail.level <= 1 || detail.blush;
  if (clipped) defs.push(node("clipPath", { id: `${id}-clip` }, [node("path", { d: outline })]));

  const children: SvgNode[] = [node("defs", {}, defs)];
  if (detail.halo > 0) {
    // The light hugs the silhouette: it brightens with the glow and the hold, and barely grows.
    const grow = (1 + 0.04 * clamp(pose.glow)) * (1 + 0.05 * light) * detail.halo;
    children.push(
      node("ellipse", {
        cx: num(GLOW_CENTRE[0] + pose.bodyX),
        cy: num(GLOW_CENTRE[1] + pose.bodyY),
        rx: num(235 * grow),
        ry: num(235 * grow),
        fill: ref("glow"),
        opacity: num(Math.min(1, palette.glowGain * clamp(pose.glow, 0, 1.2)), 3),
      }),
    );
  }
  if (detail.floor) {
    // The shadow keeps to the floor: smaller and fainter the higher Auni is off it.
    const height = clamp(pose.air / 45);
    children.push(
      node("ellipse", {
        cx: num(300 + pose.bodyX),
        cy: "506",
        rx: num(150 * sx * palette.floorWidth * (1 - 0.45 * height)),
        ry: num(13 * (1 - 0.3 * height)),
        fill: ref("floor"),
        opacity: num(1 - 0.6 * height, 3),
      }),
    );
  }

  const inBody: SvgNode[] = [];
  if (detail.shading) {
    inBody.push(node("circle", { cx: "160", cy: "495", r: "225", fill: ref("shade") }));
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
    // The crease: the curl's shadow on the head, its own outline turned down about its root.
    const [rx, ry] = bend(lag, CURL_JOINTS[0]);
    for (const [degrees, opacity] of CREASE_SHADOW)
      inBody.push(
        node("use", {
          href: `#${id}-lock`,
          transform: `rotate(${degrees} ${num(rx)} ${num(ry)})`,
          fill: palette.crease,
          opacity: num(opacity, 3),
        }),
      );
  }
  // The face goes behind the head's rim when it slides there (32 px and up).
  if (detail.level <= 1) inBody.push(faceGroup);

  const bodyChildren: SvgNode[] = [node("path", { d: outline, fill: ref("core") })];
  if (clipped) bodyChildren.push(node("g", { "clip-path": ref("clip") }, inBody));
  if (detail.level > 1) bodyChildren.push(faceGroup);
  bodyChildren.push(
    node("use", {
      href: `#${id}-lock`,
      fill: detail.curlGradient ? ref("curl") : palette.smallCurl,
    }),
  );
  children.push(node("g", { transform: matrixAttr(body) }, bodyChildren));

  // The marks keep clear of the curl and the body, as drawn (in the marks' space).
  const toMarks = compose(translation(-pose.bodyX, -pose.bodyY), body);
  const around = [...curl.points, ...outlinePoints(turn)].map((p) => apply(toMarks, p));
  const markGroup = (set: MarkSet) =>
    MARKS[set].lines
      .slice(0, detail.marks)
      .map((line, index) =>
        markNode(line, pose.marks[set][index]!, detail, minLine, pose.marksIn, around, units),
      );
  children.push(
    node(
      "g",
      {
        transform: `translate(${num(pose.bodyX)} ${num(pose.bodyY)})`,
        stroke: detail.level >= 2 ? palette.marksSmall : palette.marks,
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
  };
}
