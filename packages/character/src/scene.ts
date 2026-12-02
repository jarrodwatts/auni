import { detailFor, unitsPerPx, type Detail } from "./lod.ts";
import {
  apply,
  clamp,
  compose,
  IDENTITY,
  lerp,
  matrixAttr,
  num,
  pt,
  rotate,
  rotation,
  scaling,
  smoothPath,
  translation,
  type Vec,
} from "./math.ts";
import { PALETTES, toWhite, type Palette, type Stop } from "./palette.ts";
import type { BrowPose, EyePose, MarkPose, Pose } from "./pose.ts";
import {
  BODY_HEIGHT,
  BODY_POINTS,
  CREASE,
  CURL_FADE,
  CURL_POINTS,
  CURL_ROOT,
  CURL_SEGMENTS,
  EYES,
  EYE_TILT,
  FACE_CENTRE,
  FOOT,
  GLOW_CENTRE,
  KAPPA as K,
  MARKS,
  OCCLUSION,
  OCCLUSION_FADE,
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

/** A curl point bent by the chain: each segment's angle, weighted by how far along it is. */
function curlBend(curl: readonly number[], chain: number, point: Vec): Vec {
  const d = curlReach(point[0]);
  let angle = 0;
  for (let index = 0; index < 3; index++)
    angle += curl[index]! * clamp((d - CURL_SEGMENTS[index]!) / 0.33);
  return rotate(point, CURL_ROOT, angle * chain);
}

/** A curve given as a start and cubic triples, as a path. */
function cubicPath(points: readonly Vec[]): string {
  let d = `M${pt(points[0]!)}`;
  for (let index = 1; index + 2 < points.length; index += 3)
    d += `C${pt(points[index]!)} ${pt(points[index + 1]!)} ${pt(points[index + 2]!)}`;
  return `${d}Z`;
}

/** The squash's scale, about the foot. */
const squashScale = (squash: number): Vec => [1 + 0.9 * squash, 1 - squash];

interface Shape {
  readonly L: Vec;
  readonly T: Vec;
  readonly R: Vec;
  readonly B: Vec;
  readonly hT: number;
  readonly hB: number;
  readonly hUp: number;
  readonly hDown: number;
  readonly sw: number;
}

const mixShape = (from: Shape, to: Shape, t: number): Shape => {
  if (t <= 0) return from;
  const v = (a: Vec, b: Vec): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  return {
    L: v(from.L, to.L),
    T: v(from.T, to.T),
    R: v(from.R, to.R),
    B: v(from.B, to.B),
    hT: lerp(from.hT, to.hT, t),
    hB: lerp(from.hB, to.hB, t),
    hUp: lerp(from.hUp, to.hUp, t),
    hDown: lerp(from.hDown, to.hDown, t),
    sw: lerp(from.sw, to.sw, t),
  };
};

/**
 * One eye, one path: open, shut and happy are the same four anchors in different places, so an
 * eye morphs between them and never swaps (the motion bible, 1.4). Filled and stroked in ink, a
 * shape with no area still draws as a rounded line.
 */
function eyePath(
  rest: EyeRest,
  eye: EyePose,
  detail: Detail,
  minLine: number,
  units: number,
  centre: Vec,
  counter: Vec,
  narrow: number,
): { d: string; stroke: number } {
  const scale = detail.eyeScale;
  const lidStroke = Math.max(detail.lid, minLine);
  const arcStroke = Math.max(detail.arc, minLine);
  // An open eye stays at least 2 px wide and 3 px tall.
  const a = Math.max(rest.a * eye.size * eye.width * narrow * scale * counter[0], units);
  const b = Math.max(rest.b * eye.size * scale * counter[1], 1.5 * units);
  const ao = Math.max(0.5, a - lidStroke / 2);
  const bo = Math.max(0.5, b - lidStroke / 2);
  const sq = clamp(eye.squint);
  const open: Shape = {
    L: [-ao, 0],
    T: [0, -bo],
    R: [ao, 0],
    B: [0, bo * (1 - 0.6 * sq)],
    hT: K * ao,
    hB: K * ao * (1 + 0.4 * sq),
    hUp: -K * bo,
    hDown: K * bo * (1 - 0.6 * sq),
    sw: lidStroke,
  };
  const lid = 0.28 * rest.b * scale;
  const sag = eye.sag * scale;
  const shut: Shape = {
    L: [-1.2 * ao, lid],
    T: [0, lid + sag],
    R: [1.2 * ao, lid],
    B: [0, lid + sag],
    hT: 0.744 * ao,
    hB: 0.744 * ao,
    hUp: 0,
    hDown: 0,
    sw: lidStroke,
  };
  const [across, up] = detail.arcScale;
  const happy: Shape = {
    L: [-25 * across, 14 * up],
    T: [0, -15 * up],
    R: [25 * across, 14 * up],
    B: [0, -15 * up],
    hT: 13.8 * across,
    hB: 13.8 * across,
    hUp: -17 * up,
    hDown: -17 * up,
    sw: arcStroke,
  };
  const s = mixShape(mixShape(open, shut, clamp(eye.close)), happy, eye.smile);
  const place = (x: number, y: number): string => {
    const [rx, ry] = rotate([x, y], [0, 0], EYE_TILT);
    return pt([rx + centre[0], ry + centre[1]]);
  };
  const { L, T, R, B, hT, hB, hUp, hDown } = s;
  const d =
    `M${place(L[0], L[1])}` +
    `C${place(L[0], L[1] + hUp)} ${place(T[0] - hT, T[1])} ${place(T[0], T[1])}` +
    `C${place(T[0] + hT, T[1])} ${place(R[0], R[1] + hUp)} ${place(R[0], R[1])}` +
    `C${place(R[0], R[1] + hDown)} ${place(B[0] + hB, B[1])} ${place(B[0], B[1])}` +
    `C${place(B[0] - hB, B[1])} ${place(L[0], L[1] + hDown)} ${place(L[0], L[1])}Z`;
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
 * How much higher a brow must sit to clear its eye by `gap` (a pixel), its stroke `half` thick:
 * small Aunis draw big eyes and thick brows, and they must never touch.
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

function browNode(
  brow: BrowPose,
  side: "L" | "R",
  detail: Detail,
  minLine: number,
  counter: Vec,
  ink: string,
  eye: EyeBox,
  gap: number,
): SvgNode {
  const { range, thin } = browRange(brow, side);
  if (detail.browTip !== null) {
    const rest = browPoints(brow, counter, 0);
    const points = browPoints(brow, counter, clearance(rest, eye, (brow.w * brow.thick) / 2, gap));
    return node("path", {
      d: taperedBrow(brow, points, range, thin, detail.browTip, minLine),
      fill: ink,
    });
  }
  const width = Math.max(detail.browStroke, minLine) * brow.thick;
  const lift = clearance(browPoints(brow, counter, detail.browRaise), eye, width / 2, gap);
  const [p0, c, p2] = browPoints(brow, counter, detail.browRaise + lift);
  const [a, q, b] = subQuad(p0, c, p2, range[0], Math.max(range[0], range[1]));
  return node("path", {
    d: `M${pt(a)}Q${pt(q)} ${pt(b)}`,
    fill: "none",
    stroke: ink,
    "stroke-width": num(width * thin, 2),
    "stroke-linecap": "round",
  });
}

/** A mark's visible part, as a line, and its stroke (it grows from nothing as it starts). */
function markNode(
  line: readonly [Vec, Vec],
  mark: MarkPose,
  detail: Detail,
  minLine: number,
  marksIn: number,
): SvgNode {
  const [inner, outer] = line;
  const dx = outer[0] - inner[0];
  const dy = outer[1] - inner[1];
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const shift = mark.drift - detail.markIn - marksIn;
  const at = (t: number): Vec => [inner[0] + dx * t + ux * shift, inner[1] + dy * t + uy * shift];
  const a = at(clamp(mark.from));
  const b = at(clamp(mark.to));
  const visible = Math.max(0, mark.to - mark.from) * length;
  const stroke = Math.max(detail.markStroke, minLine);
  const width = visible <= 0.01 ? 0 : stroke * Math.min(1, visible / stroke);
  return node("line", {
    x1: num(a[0]),
    y1: num(a[1]),
    x2: num(b[0]),
    y2: num(b[1]),
    "stroke-width": num(width, 2),
  });
}

/** The body's outline, its top lagging the lean by `lag` degrees. */
const outlineFor = memo((lag) =>
  smoothPath(
    BODY_POINTS.map((point) => bend(Number(lag), point)),
    true,
  ),
);

/** The curl and what rides it (its crease, the shadow it casts, its colour's line), for its bends. */
const curlFor = memo((key) => {
  const [lag = 0, chain = 1, ...angles] = key.split("|").map(Number);
  const on = (point: Vec) => bend(lag, curlBend(angles, chain, point));
  return {
    curl: smoothPath(CURL_POINTS.map(on), true),
    crease: cubicPath(CREASE.map(on)),
    occlusion: cubicPath(OCCLUSION.map(on)),
    occlusionFade: OCCLUSION_FADE.map(on),
    curlFade: CURL_FADE.map(on),
  };
});

/** A palette's gradient stops, built once. */
const stopsFor = memo((name) => {
  const palette = PALETTES[name as keyof typeof PALETTES];
  return {
    shade: stops(palette.shade),
    occlusion: stops(palette.occlusion),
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

/**
 * Where a pose puts things: the body's transform (squash and lean about the foot, its offset),
 * the face's on the body (its slide, roll, and the top's lag), and each eye's centre in the face.
 */
function placed(pose: Pose, detail: Detail) {
  const [sx, sy] = squashScale(pose.squash);
  const lag = pose.leanTop - pose.lean;
  const body = compose(
    translation(pose.bodyX, pose.bodyY),
    compose(rotation(pose.lean, FOOT), scaling(sx, sy, FOOT)),
  );
  const [gx, gy] = pose.gaze;
  // At L3 half the gaze's reach is the face sliding.
  const slide = detail.level === 3 ? translation(5 * gx, 3.5 * gy) : IDENTITY;
  const face = compose(
    rotation(bendAt(lag, FACE_CENTRE[1]), FOOT),
    compose(translation(pose.faceX, pose.faceY), compose(rotation(pose.roll, FACE_CENTRE), slide)),
  );
  // The eyes move inside the face; the far eye moves a little more and narrows (a round head).
  const eyes = EYES.map((rest, index) => {
    const eye = pose.eyes[index]!;
    const far = (index === 0 && gx > 0) || (index === 1 && gx < 0);
    const ax = Math.abs(gx);
    return {
      centre: [
        rest.centre[0] + eye.dx + (10 * gx + (far ? 4 * gx : 0)) * detail.gazeTravel,
        rest.centre[1] + eye.dy + 7 * gy * detail.gazeTravel,
      ] as Vec,
      narrow: (1 - 0.16 * ax) * (far ? 1 - 0.1 * ax : 1),
    };
  });
  // Face parts ride the squash at 40%: each is counter-scaled about its own centre.
  return { sx, lag, body, face, eyes, counter: [sx ** -0.6, sy ** -0.6] as Vec };
}

/** The pose as an SVG tree, for `size` px in `palette`. */
export function scene(pose: Pose, { size, palette, id, dpr = 2 }: SceneOptions): SvgNode {
  const detail = detailFor(size);
  const units = unitsPerPx(size);
  const minLine = 1.25 * units;
  const { sx, lag, body, face, eyes, counter } = placed(pose, detail);

  // The body's outline and the curl (with what rides it), cached by their angles.
  const turn = Math.round(lag * 200) / 200;
  const outline = outlineFor(String(turn));
  const curl = curlFor(
    `${turn}|${detail.chain}|${pose.curl.map((angle) => Math.round(angle * 100) / 100).join("|")}`,
  );

  const eyeNodes = EYES.map((rest, index) => {
    const { centre, narrow } = eyes[index]!;
    const { d, stroke } = eyePath(
      rest,
      pose.eyes[index]!,
      detail,
      minLine,
      units,
      centre,
      counter,
      narrow,
    );
    return node("path", {
      d,
      fill: palette.ink,
      stroke: palette.ink,
      "stroke-width": num(stroke, 2),
      "stroke-linejoin": "round",
    });
  });
  const box = (index: 0 | 1): EyeBox => {
    const rest = EYES[index];
    const eye = pose.eyes[index];
    return {
      centre: eyes[index]!.centre,
      a: Math.max(
        rest.a * eye.size * eye.width * eyes[index]!.narrow * detail.eyeScale * counter[0],
        units,
      ),
      b: Math.max(rest.b * eye.size * detail.eyeScale * counter[1], 1.5 * units),
    };
  };
  // A tiny Auni at rest puts its eyes on the pixel grid (half a device pixel), so they stay crisp.
  let onGrid = face;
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
  const faceGroup = node("g", { transform: matrixAttr(onGrid) }, [
    ...eyeNodes,
    browNode(pose.browL, "L", detail, minLine, counter, palette.ink, box(0), units),
    browNode(pose.browR, "R", detail, minLine, counter, palette.ink, box(1), units),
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
  ];
  const shared = stopsFor(palette.name);
  if (detail.shading) {
    defs.push(node("radialGradient", { id: `${id}-shade` }, shared.shade));
    const fade = curl.occlusionFade;
    defs.push(
      node(
        "linearGradient",
        {
          id: `${id}-occlusion`,
          gradientUnits: "userSpaceOnUse",
          x1: num(fade[0]![0]),
          y1: num(fade[0]![1]),
          x2: num(fade[1]![0]),
          y2: num(fade[1]![1]),
        },
        shared.occlusion,
      ),
    );
  }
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
    const grow = (1 + 0.12 * clamp(pose.glow)) * (1 + 0.15 * light) * detail.halo;
    children.push(
      node("ellipse", {
        cx: num(GLOW_CENTRE[0] + pose.bodyX),
        cy: num(GLOW_CENTRE[1] + pose.bodyY),
        rx: num(250 * grow),
        ry: num(235 * grow),
        fill: ref("glow"),
        opacity: num(Math.min(1, palette.glowGain * clamp(pose.glow, 0, 1.2)), 3),
      }),
    );
  }
  if (detail.floor) {
    const height = clamp(-pose.bodyY / 35, 0, 1);
    children.push(
      node("ellipse", {
        cx: num(300 + pose.bodyX),
        cy: "506",
        rx: num(150 * sx * palette.floorWidth * (1 - 0.3 * height)),
        ry: "13",
        fill: ref("floor"),
        opacity: num(1 - 0.5 * height, 3),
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
  if (detail.shading) inBody.push(node("path", { d: curl.occlusion, fill: ref("occlusion") }));
  // The face goes behind the head's rim when it slides there (32 px and up).
  if (detail.level <= 1) inBody.push(faceGroup);

  const bodyChildren: SvgNode[] = [node("path", { d: outline, fill: ref("core") })];
  if (clipped) bodyChildren.push(node("g", { "clip-path": ref("clip") }, inBody));
  if (detail.level > 1) bodyChildren.push(faceGroup);
  bodyChildren.push(
    node("path", { d: curl.curl, fill: detail.curlGradient ? ref("curl") : palette.smallCurl }),
  );
  if (detail.shading)
    bodyChildren.push(
      node("path", {
        d: curl.crease,
        fill: palette.crease,
        opacity: num(palette.creaseOpacity, 3),
      }),
    );
  children.push(node("g", { transform: matrixAttr(body) }, bodyChildren));

  const markGroup = (set: MarkSet) =>
    MARKS[set].lines
      .slice(0, detail.marks)
      .map((line, index) => markNode(line, pose.marks[set][index]!, detail, minLine, pose.marksIn));
  children.push(
    node(
      "g",
      {
        transform: `translate(${num(pose.bodyX)} ${num(pose.bodyY)})`,
        stroke: palette.marks,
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
  const { lag, body, face, eyes } = placed(pose, detail);
  const onFace = compose(body, face);
  return {
    eyes: eyes.map(({ centre }) => apply(onFace, centre)),
    brows: [pose.browL.p0, pose.browL.p2, pose.browR.p0, pose.browR.p2].map((point) =>
      apply(onFace, point),
    ),
    top: apply(body, bend(lag, BODY_POINTS[0]!)),
    side: apply(body, bend(lag, BODY_POINTS[12]!)),
    curlTip: apply(body, bend(lag, curlBend(pose.curl, detail.chain, CURL_POINTS[8]!))),
  };
}
