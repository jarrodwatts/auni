/** A point or a direction, in art units (x right, y down) unless said otherwise. */
export type Vec = readonly [number, number];

export const clamp = (value: number, low = 0, high = 1): number =>
  Math.min(high, Math.max(low, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

export const mixVec = (from: Vec, to: Vec, t: number): Vec => [
  lerp(from[0], to[0], t),
  lerp(from[1], to[1], t),
];

export const distance = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** 0 below `edge0`, 1 above `edge1`, and an S between. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** A curve over t in 0..1, from 0 to 1 (an overshooting one passes 1 on the way). */
export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;
export const inQuad: Easing = (t) => t * t;
export const outQuad: Easing = (t) => 1 - (1 - t) ** 2;
export const outCubic: Easing = (t) => 1 - (1 - t) ** 3;
export const outQuart: Easing = (t) => 1 - (1 - t) ** 4;
export const inOutSine: Easing = (t) => (1 - Math.cos(Math.PI * t)) / 2;
/** Arrives past 1 and comes back; `s` is how far past (1.3 overshoots about 10%). */
export const outBack =
  (s: number): Easing =>
  (t) =>
    1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;

/** One key of a curve: at `at` ms the value is `value`, reached from the key before by `easing`. */
export type Key = readonly [at: number, value: number, easing?: Easing];

/**
 * The value at `t` of a curve through `keys` (in time order): the first key's value before it,
 * the last's after it, and between two keys the later one's easing from the earlier's value.
 */
export function curve(keys: readonly Key[], t: number): number {
  let previous = keys[0]!;
  if (t <= previous[0]) return previous[1];
  for (let index = 1; index < keys.length; index++) {
    const key = keys[index]!;
    if (t < key[0]) {
      const span = key[0] - previous[0];
      const u = span > 0 ? (t - previous[0]) / span : 1;
      return lerp(previous[1], key[1], (key[2] ?? linear)(u));
    }
    previous = key;
  }
  return previous[1];
}

/** `point` turned `degrees` clockwise (on screen) about `pivot`. */
export function rotate(point: Vec, pivot: Vec, degrees: number): Vec {
  if (degrees === 0) return point;
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point[0] - pivot[0];
  const dy = point[1] - pivot[1];
  return [pivot[0] + dx * cos - dy * sin, pivot[1] + dx * sin + dy * cos];
}

/** A number as SVG writes it: at most `places` decimals, no trailing zeros, never "-0". */
export function num(value: number, places = 1): string {
  const scale = 10 ** places;
  const rounded = Math.round(value * scale) / scale;
  return rounded === 0 ? "0" : String(rounded);
}

export const pt = (point: Vec): string => `${num(point[0])} ${num(point[1])}`;

/**
 * One smooth path through `points` (Catmull-Rom, as cubic Béziers): closed round the loop, or
 * open from the first point to the last.
 */
export function smoothPath(points: readonly Vec[], closed: boolean): string {
  const count = points.length;
  const at = (index: number): Vec =>
    points[closed ? (index + count) % count : Math.max(0, Math.min(count - 1, index))]!;
  let d = `M${pt(at(0))}`;
  const last = closed ? count : count - 1;
  for (let index = 0; index < last; index++) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    const c1: Vec = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Vec = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return closed ? `${d}Z` : d;
}

/** A 2-D affine transform [a, b, c, d, e, f], as SVG's matrix(). */
export type Matrix = readonly [number, number, number, number, number, number];

/** `outer` after `inner`: a point goes through `inner` first. */
export function compose(outer: Matrix, inner: Matrix): Matrix {
  const [a, b, c, d, e, f] = outer;
  const [a2, b2, c2, d2, e2, f2] = inner;
  return [
    a * a2 + c * b2,
    b * a2 + d * b2,
    a * c2 + c * d2,
    b * c2 + d * d2,
    a * e2 + c * f2 + e,
    b * e2 + d * f2 + f,
  ];
}

export const translation = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

export function rotation(degrees: number, pivot: Vec): Matrix {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const [x, y] = pivot;
  return [cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos];
}

export const scaling = (sx: number, sy: number, pivot: Vec): Matrix => [
  sx,
  0,
  0,
  sy,
  pivot[0] * (1 - sx),
  pivot[1] * (1 - sy),
];

export const apply = (m: Matrix, p: Vec): Vec => [
  m[0] * p[0] + m[2] * p[1] + m[4],
  m[1] * p[0] + m[3] * p[1] + m[5],
];

export const matrixAttr = (m: Matrix): string =>
  `matrix(${num(m[0], 4)} ${num(m[1], 4)} ${num(m[2], 4)} ${num(m[3], 4)} ${num(m[4], 2)} ${num(m[5], 2)})`;
