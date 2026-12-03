import { apply, compose, smoothstep, translation, type Matrix, type Vec } from "./math.ts";
import { PALETTES, type PaletteName } from "./palette.ts";
import type { Pose } from "./pose.ts";
import { scene, type SvgNode } from "./scene.ts";

// A pose as pixels: the engine's one drawing (scene.ts) rasterised, for a renderer with no
// vector graphics of its own, such as the terminal `auni` starts in. It draws the same tree the
// SVG renderers draw, so a terminal Auni is the page's Auni, part for part, at that size's level
// of detail. Each pixel is sampled `samples` by `samples` times; each shape covers some of it,
// and the shapes are laid over each other by how much. The pixel keeps how much of it anything
// covers, so whoever shows it decides what an edge becomes over a background it can't see.
//
//   scene(pose) ──▶ layers (each shape flattened into pixel space, with its paint, clip, mask)
//               ──▶ each pixel: how much each layer covers, and its colour there
//               ──▶ the layers over each other, in order, each by how much it covers

/** A picture `width` by `height` pixels, rows top to bottom. */
export interface Raster {
  readonly width: number;
  readonly height: number;
  /**
   * Four numbers a pixel: red, green and blue (0..255) of what covers it, and how much of it is
   * covered (0..1). A pixel nothing covers is all zeros.
   */
  readonly data: Float64Array;
}

export interface PixelOptions {
  /** Pixels across Auni's box: picks the level of detail, as a page's CSS px do. */
  readonly size: number;
  readonly palette?: PaletteName;
  /**
   * Pixels kept round the box on each side, for what draws past it: the marks, a hop, the glow.
   * The raster is `size + 2 × bleed` square, the box at (bleed, bleed).
   */
  readonly bleed?: number;
  /** Samples a pixel, each way. */
  readonly samples?: number;
  /**
   * How crisp an edge inside Auni is, 0 to 1: 0 lays a shape over what is under it by exactly
   * how much of the pixel it covers; more pulls that toward all or nothing, so at a handful of
   * pixels an eye's or a brow's edge is ink or body and not a smudge of both. 1 is pixel art.
   */
  readonly sharpness?: number;
  /** Draw no light round Auni, for a background nobody can see (the scene's `unlit`). */
  readonly unlit?: boolean;
}

/** A pose drawn as pixels: one pixel a device pixel, as the page draws a 1x screen. */
export function posePixels(
  pose: Pose,
  { size, palette = "light", bleed = 0, samples = 4, sharpness = 0, unlit = false }: PixelOptions,
): Raster {
  // Drawn for whole pixels: one a device pixel, a still face on the grid.
  const tree = scene(pose, {
    size,
    palette: PALETTES[palette],
    id: "px",
    dpr: 1,
    snap: true,
    unlit,
  });
  const [vx, vy, vw] = (tree.attrs.viewBox ?? "0 0 1 1").split(" ").map(Number) as [
    number,
    number,
    number,
  ];
  const scale = size / vw;
  const view: Matrix = compose(translation(bleed, bleed), [
    scale,
    0,
    0,
    scale,
    -vx * scale,
    -vy * scale,
  ]);
  const layers = compile(tree, view);
  const side = size + 2 * bleed;
  const data = new Float64Array(side * side * 4);
  const count = layers.length;
  const each = samples * samples;
  const edge = (cover: number) =>
    sharpness <= 0
      ? cover
      : sharpness >= 1
        ? cover >= 0.5
          ? 1
          : 0
        : smoothstep(sharpness / 2, 1 - sharpness / 2, cover);
  const source: Rgba = [0, 0, 0, 0];
  for (let py = 0; py < side; py++) {
    // For each pixel of the row: how many samples each layer covers, its colour summed there
    // (premultiplied), and how much of it all the layers together cover. A row of samples at a
    // time, so each shape's edges are crossed once a row.
    const covered = new Float64Array(side * count);
    const paint = new Float64Array(side * count * 4);
    const any = new Float64Array(side);
    for (let sy = 0; sy < samples; sy++) {
      const y = py + (sy + 0.5) / samples;
      for (const layer of layers) layer.row(y);
      for (let px = 0; px < side; px++)
        for (let sx = 0; sx < samples; sx++) {
          const x = px + (sx + 0.5) / samples;
          // What shows through every layer at this sample: 1 where nothing covers it.
          let through = 1;
          for (let index = 0; index < count; index++) {
            if (!layers[index]!.at(x, y, source)) continue;
            const at = px * count + index;
            covered[at]! += 1;
            for (let channel = 0; channel < 4; channel++)
              paint[at * 4 + channel]! += source[channel]!;
            through *= 1 - source[3]!;
          }
          any[px]! += (1 - through) / each;
        }
    }
    for (let px = 0; px < side; px++) {
      if (any[px]! <= 0) continue;
      // Each layer over the ones before it, by how much of the pixel it covers (made crisper by
      // `sharpness`), in its mean colour there.
      const out = [0, 0, 0, 0];
      for (let index = 0; index < count; index++) {
        const at = px * count + index;
        const hits = covered[at]!;
        if (hits === 0) continue;
        const weight = edge(hits / each) / hits;
        const alpha = paint[at * 4 + 3]! * weight;
        for (let channel = 0; channel < 4; channel++)
          out[channel] = paint[at * 4 + channel]! * weight + out[channel]! * (1 - alpha);
      }
      if (out[3]! <= 0) continue;
      // Kept straight, not premultiplied: the colour of what covers the pixel, and how much.
      const at = (py * side + px) * 4;
      for (let channel = 0; channel < 3; channel++) data[at + channel] = out[channel]! / out[3]!;
      data[at + 3] = Math.min(1, any[px]!);
    }
  }
  return { width: side, height: side, data };
}

// ---------------------------------------------------------------------------------- compositing

/** A colour, premultiplied: red, green, blue (0..255, × alpha) and alpha. */
type Rgba = number[];

/** One thing drawn: where it covers, what colour it is there, and how much shows. */
interface Layer {
  /** Ready the layer for samples on the row at `y` (its edges crossed once). */
  row(y: number): void;
  /** Its colour at (x, y) on the row last readied, premultiplied, into `into`; false if none. */
  at(x: number, y: number, into: Rgba): boolean;
}

/**
 * What the layers draw at (x, y), each over the last, premultiplied, into `out`; `source` is room
 * for each layer's colour (a mask composites its own layers, so it brings its own).
 */
function composite(layers: readonly Layer[], x: number, y: number, out: Rgba, source: Rgba): void {
  out[0] = out[1] = out[2] = out[3] = 0;
  for (const layer of layers) {
    if (!layer.at(x, y, source)) continue;
    const keep = 1 - source[3]!;
    for (let channel = 0; channel < 4; channel++)
      out[channel] = source[channel]! + out[channel]! * keep;
  }
}

// ---------------------------------------------------------------------------------- the tree

/** What a child takes from the elements around it (SVG's inherited presentation attributes). */
interface Style {
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly linecap: string;
  readonly fillRule: string;
}

const START: Style = {
  fill: "#000000",
  stroke: "none",
  strokeWidth: 1,
  linecap: "butt",
  fillRule: "nonzero",
};

/** What a layer is limited by: the clips and masks of the groups it is in. */
interface Limits {
  readonly clips: readonly Coverage[];
  readonly masks: readonly ((x: number, y: number) => number)[];
}

/** The tree as layers in drawing order, `view` taking its units to pixels. */
function compile(tree: SvgNode, view: Matrix): Layer[] {
  const defs = new Map<string, SvgNode>();
  const index = (node: SvgNode) => {
    if (node.attrs.id) defs.set(node.attrs.id, node);
    node.children?.forEach(index);
  };
  index(tree);
  const ref = (value: string | undefined): SvgNode | null => {
    const id = /^url\(#(.+)\)$/u.exec(value ?? "")?.[1] ?? /^#(.+)$/u.exec(value ?? "")?.[1];
    return id ? (defs.get(id) ?? null) : null;
  };

  const layers: Layer[] = [];
  const walk = (
    node: SvgNode,
    matrix: Matrix,
    style: Style,
    opacity: number,
    limits: Limits,
    out: Layer[],
  ): void => {
    if (node.tag === "defs" || node.tag === "clipPath" || node.tag === "mask") return;
    if (/Gradient$|^stop$/u.test(node.tag)) return;
    const { attrs } = node;
    const here = attrs.transform ? compose(matrix, parseTransform(attrs.transform)) : matrix;
    const own: Style = {
      fill: attrs.fill ?? style.fill,
      stroke: attrs.stroke ?? style.stroke,
      strokeWidth: attrs["stroke-width"] ? Number(attrs["stroke-width"]) : style.strokeWidth,
      linecap: attrs["stroke-linecap"] ?? style.linecap,
      fillRule: attrs["fill-rule"] ?? style.fillRule,
    };
    const alpha = opacity * (attrs.opacity === undefined ? 1 : Number(attrs.opacity));
    if (alpha <= 0) return;
    let bounds = limits;
    const clip = ref(attrs["clip-path"]);
    if (clip) {
      const shapes = (clip.children ?? []).flatMap((child) => {
        const at = child.attrs.transform
          ? compose(here, parseTransform(child.attrs.transform))
          : here;
        const outline = outlineOf(child, at);
        return outline ? [fillCoverage(outline, child.attrs["clip-rule"] ?? "nonzero")] : [];
      });
      bounds = { ...bounds, clips: [...bounds.clips, anyOf(shapes)] };
    }
    const mask = ref(attrs.mask);
    if (mask) {
      const inside: Layer[] = [];
      for (const child of mask.children ?? []) walk(child, here, START, 1, NO_LIMITS, inside);
      bounds = { ...bounds, masks: [...bounds.masks, luminance(inside)] };
    }
    if (node.tag === "g" || node.tag === "svg") {
      for (const child of node.children ?? []) walk(child, here, own, alpha, bounds, out);
      return;
    }
    if (node.tag === "use") {
      const target = ref(attrs.href);
      if (target) walk(target, here, own, alpha, bounds, out);
      return;
    }
    const outline = outlineOf(node, here);
    if (!outline) return;
    if (own.fill !== "none") {
      const paint = paintOf(own.fill, here, outline, ref);
      if (paint) out.push(layer(fillCoverage(outline, own.fillRule), paint, alpha, bounds));
    }
    if (own.stroke !== "none" && own.strokeWidth > 0) {
      const paint = paintOf(own.stroke, here, outline, ref);
      const width = own.strokeWidth * Math.sqrt(Math.abs(here[0] * here[3] - here[1] * here[2]));
      if (paint) out.push(layer(strokeCoverage(outline, width, own.linecap), paint, alpha, bounds));
    }
  };
  walk(tree, view, START, 1, NO_LIMITS, layers);
  return layers;
}

const NO_LIMITS: Limits = { clips: [], masks: [] };

/** A layer: a shape's coverage, painted, faded by its opacity, cut by its clips and masks. */
function layer(shape: Coverage, paint: Paint, opacity: number, { clips, masks }: Limits): Layer {
  return {
    row(y) {
      shape.row(y);
      for (const clip of clips) clip.row(y);
    },
    at(x, y, into) {
      if (!shape.covers(x, y)) return false;
      for (const clip of clips) if (!clip.covers(x, y)) return false;
      let alpha = opacity;
      for (const mask of masks) alpha *= mask(x, y);
      if (alpha <= 0) return false;
      paint(x, y, into);
      for (let channel = 0; channel < 4; channel++) into[channel]! *= alpha;
      return into[3]! > 0;
    },
  };
}

/** A mask's luminance where its layers are drawn: white lets all through, black none. */
function luminance(layers: readonly Layer[]): (x: number, y: number) => number {
  const colour: Rgba = [0, 0, 0, 0];
  const source: Rgba = [0, 0, 0, 0];
  let readied = Number.NaN;
  return (x, y) => {
    if (y !== readied) {
      for (const layer of layers) layer.row(y);
      readied = y;
    }
    composite(layers, x, y, colour, source);
    // Premultiplied already: the luminance of the colour, times its alpha.
    return (0.2125 * colour[0]! + 0.7154 * colour[1]! + 0.0721 * colour[2]!) / 255;
  };
}

// ---------------------------------------------------------------------------------- shapes

/** A shape's outline in pixels: its subpaths as points, each closed or open. */
interface Outline {
  readonly paths: readonly { readonly points: readonly Vec[]; readonly closed: boolean }[];
}

/** Where a shape covers, for samples on the row last readied. */
interface Coverage {
  row(y: number): void;
  covers(x: number, y: number): boolean;
}

/** How finely a curve is cut into lines: a piece no longer than this, in pixels. */
const FLAT = 0.25;

/** A path, circle, ellipse, rect or line as its outline under `matrix`; null for anything else. */
function outlineOf(node: SvgNode, matrix: Matrix): Outline | null {
  const { attrs } = node;
  const n = (name: string) => Number(attrs[name] ?? 0);
  const placed = (paths: Outline["paths"]): Outline => ({
    paths: paths.map(({ points, closed }) => ({
      points: points.map((point) => apply(matrix, point)),
      closed,
    })),
  });
  const reach = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]));
  switch (node.tag) {
    case "path":
      return attrs.d ? placed(flatten(attrs.d, FLAT / (reach || 1))) : null;
    case "circle":
      return placed([{ points: ellipse(n("cx"), n("cy"), n("r"), n("r"), reach), closed: true }]);
    case "ellipse":
      return placed([{ points: ellipse(n("cx"), n("cy"), n("rx"), n("ry"), reach), closed: true }]);
    case "rect": {
      const [x, y, w, h] = [n("x"), n("y"), n("width"), n("height")];
      return placed([
        {
          points: [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
          ],
          closed: true,
        },
      ]);
    }
    case "line":
      return placed([
        {
          points: [
            [n("x1"), n("y1")],
            [n("x2"), n("y2")],
          ],
          closed: false,
        },
      ]);
    default:
      return null;
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, reach: number): Vec[] {
  const steps = Math.max(24, Math.ceil((2 * Math.PI * Math.max(rx, ry) * reach) / FLAT));
  return Array.from({ length: steps }, (_, step): Vec => {
    const angle = (2 * Math.PI * step) / steps;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
}

/** A path's `d` (absolute M, L, H, V, C, Q and Z) as lines, no piece longer than `flat` units. */
function flatten(d: string, flat: number): Outline["paths"] {
  const paths: { points: Vec[]; closed: boolean }[] = [];
  let current: { points: Vec[]; closed: boolean } | null = null;
  let at: Vec = [0, 0];
  const tokens = d.match(/[MLHVCQZmlhvcqz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gu) ?? [];
  let command = "";
  let index = 0;
  const next = () => Number(tokens[index++]);
  const to = (point: Vec) => {
    current?.points.push(point);
    at = point;
  };
  const pieces = (length: number) => Math.max(1, Math.min(64, Math.ceil(length / flat)));
  while (index < tokens.length) {
    const token = tokens[index]!;
    if (/^[A-Za-z]$/u.test(token)) {
      command = token;
      index++;
      if (command === "Z" || command === "z") {
        if (current) current.closed = true;
        const start = current?.points[0];
        if (start) at = start;
        current = null;
        continue;
      }
    }
    switch (command) {
      case "M":
        current = { points: [], closed: false };
        paths.push(current);
        to([next(), next()]);
        // Pairs after the first are lines.
        command = "L";
        break;
      case "L":
        to([next(), next()]);
        break;
      case "H":
        to([next(), at[1]]);
        break;
      case "V":
        to([at[0], next()]);
        break;
      case "C": {
        const [p0, c1, c2, p3]: [Vec, Vec, Vec, Vec] = [
          at,
          [next(), next()],
          [next(), next()],
          [next(), next()],
        ];
        const count = pieces(
          Math.hypot(c1[0] - p0[0], c1[1] - p0[1]) +
            Math.hypot(c2[0] - c1[0], c2[1] - c1[1]) +
            Math.hypot(p3[0] - c2[0], p3[1] - c2[1]),
        );
        for (let step = 1; step <= count; step++) {
          const t = step / count;
          const u = 1 - t;
          to([
            u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
            u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
          ]);
        }
        break;
      }
      case "Q": {
        const [p0, c, p2]: [Vec, Vec, Vec] = [at, [next(), next()], [next(), next()]];
        const count = pieces(
          Math.hypot(c[0] - p0[0], c[1] - p0[1]) + Math.hypot(p2[0] - c[0], p2[1] - c[1]),
        );
        for (let step = 1; step <= count; step++) {
          const t = step / count;
          const u = 1 - t;
          to([
            u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0],
            u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1],
          ]);
        }
        break;
      }
      default:
        // The drawing writes absolute commands only; anything else is a drawing this can't read.
        throw new Error(`posePixels can't draw the path command "${command}"`);
    }
  }
  return paths;
}

/** The outline filled, by its fill rule, from the edges each row of samples crosses. */
function fillCoverage(outline: Outline, rule: string): Coverage {
  const edges: [number, number, number, number][] = [];
  let [top, bottom, left, right] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { points } of outline.paths)
    points.forEach((point, index) => {
      const next = points[(index + 1) % points.length]!;
      if (point[1] !== next[1]) edges.push([point[0], point[1], next[0], next[1]]);
      top = Math.min(top, point[1]);
      bottom = Math.max(bottom, point[1]);
      left = Math.min(left, point[0]);
      right = Math.max(right, point[0]);
    });
  const evenOdd = rule === "evenodd";
  let crossings: { x: number; turn: number }[] = [];
  return {
    row(y) {
      crossings = [];
      if (y < top || y > bottom) return;
      for (const [x0, y0, x1, y1] of edges) {
        const down = y1 > y0;
        if (down ? y < y0 || y >= y1 : y < y1 || y >= y0) continue;
        crossings.push({ x: x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), turn: down ? 1 : -1 });
      }
      crossings.sort((a, b) => a.x - b.x);
    },
    covers(x) {
      if (x < left || x > right || crossings.length === 0) return false;
      // Winding to the sample's left: how many times the outline goes round it.
      let winding = 0;
      for (const crossing of crossings) {
        if (crossing.x > x) break;
        winding += evenOdd ? 1 : crossing.turn;
      }
      return evenOdd ? winding % 2 === 1 : winding !== 0;
    },
  };
}

/** The outline stroked `width` pixels wide: round where its pieces join, its ends as `cap`. */
function strokeCoverage(outline: Outline, width: number, cap: string): Coverage {
  const half = width / 2;
  const pieces: { a: Vec; b: Vec; capA: boolean; capB: boolean }[] = [];
  for (const { points, closed } of outline.paths) {
    const first = points[0];
    if (!first) continue;
    // An open path of no length is a dot with round caps (as SVG draws it), else nothing.
    if (!closed && points.every((p) => p[0] === first[0] && p[1] === first[1])) {
      if (cap === "round") pieces.push({ a: first, b: first, capA: false, capB: false });
      continue;
    }
    const count = closed ? points.length : points.length - 1;
    for (let index = 0; index < count; index++)
      pieces.push({
        a: points[index]!,
        b: points[(index + 1) % points.length]!,
        capA: !closed && index === 0,
        capB: !closed && index === count - 1,
      });
  }
  const ends = pieces.flatMap(({ a, b }) => [a, b]);
  // Half the width round every point, and a square cap's reach past the ends.
  const reach = cap === "square" ? half * Math.SQRT2 : half;
  const top = Math.min(...ends.map((p) => p[1])) - reach;
  const bottom = Math.max(...ends.map((p) => p[1])) + reach;
  const left = Math.min(...ends.map((p) => p[0])) - reach;
  const right = Math.max(...ends.map((p) => p[0])) + reach;
  let near: typeof pieces = [];
  return {
    row(y) {
      near =
        y < top || y > bottom
          ? []
          : pieces.filter(
              ({ a, b }) => Math.min(a[1], b[1]) - half <= y && Math.max(a[1], b[1]) + half >= y,
            );
    },
    covers(x, y) {
      if (x < left || x > right) return false;
      for (const { a, b, capA, capB } of near) {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const length = dx * dx + dy * dy;
        let t = length === 0 ? 0 : ((x - a[0]) * dx + (y - a[1]) * dy) / length;
        // A butt end stops square at its point; a square one runs on half the width past it.
        if (cap !== "round" && length > 0) {
          const past = cap === "square" ? half / Math.sqrt(length) : 0;
          if ((capA && t < -past) || (capB && t > 1 + past)) continue;
          if ((capA && t < 0) || (capB && t > 1)) {
            const along = Math.abs(((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(length));
            if (along <= half) return true;
            continue;
          }
        }
        t = Math.max(0, Math.min(1, t));
        const [px, py] = [a[0] + t * dx - x, a[1] + t * dy - y];
        if (px * px + py * py <= half * half) return true;
      }
      return false;
    },
  };
}

/** Covered where any of `shapes` covers (a clip path's children). */
function anyOf(shapes: readonly Coverage[]): Coverage {
  return {
    row: (y) => shapes.forEach((shape) => shape.row(y)),
    covers: (x, y) => shapes.some((shape) => shape.covers(x, y)),
  };
}

// ---------------------------------------------------------------------------------- paint

/** A paint's colour at a pixel, premultiplied, into `into`. */
type Paint = (x: number, y: number, into: Rgba) => void;

const rgb = (hex: string): [number, number, number] => {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? [...value].map((digit) => digit + digit).join("")
      : value.padEnd(6, "0").slice(0, 6);
  return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16)) as [
    number,
    number,
    number,
  ];
};

/**
 * A fill or stroke: a colour, or a gradient read in the shape's own units (a gradient without
 * `gradientUnits` spans the shape's box, as SVG's default does).
 */
function paintOf(
  value: string,
  matrix: Matrix,
  outline: Outline,
  ref: (value: string) => SvgNode | null,
): Paint | null {
  if (!value.startsWith("url(")) {
    const [r, g, b] = rgb(value);
    return (_x, _y, into) => {
      into[0] = r;
      into[1] = g;
      into[2] = b;
      into[3] = 1;
    };
  }
  const gradient = ref(value);
  if (!gradient) return null;
  const stops = (gradient.children ?? [])
    .filter((child) => child.tag === "stop")
    .map((stop) => ({
      at: Number(stop.attrs.offset ?? 0),
      colour: rgb(stop.attrs["stop-color"] ?? "#000000"),
      alpha: Number(stop.attrs["stop-opacity"] ?? 1),
    }));
  if (stops.length === 0) return null;
  const inverse = invert(matrix);
  // The shape's box in its own units, for a gradient over it.
  const own = outline.paths.flatMap(({ points }) => points.map((point) => apply(inverse, point)));
  const [bx, by] = [Math.min(...own.map((p) => p[0])), Math.min(...own.map((p) => p[1]))];
  const bw = Math.max(...own.map((p) => p[0])) - bx || 1;
  const bh = Math.max(...own.map((p) => p[1])) - by || 1;
  const boxed = gradient.attrs.gradientUnits !== "userSpaceOnUse";
  const g = (name: string, fallback: number) => {
    const raw = gradient.attrs[name];
    if (raw === undefined) return fallback;
    return raw.endsWith("%") ? Number(raw.slice(0, -1)) / 100 : Number(raw);
  };
  const position: (u: number, v: number) => number =
    gradient.tag === "linearGradient"
      ? (() => {
          const [x1, y1, x2, y2] = [g("x1", 0), g("y1", 0), g("x2", boxed ? 1 : 0), g("y2", 0)];
          const [dx, dy] = [x2 - x1, y2 - y1];
          const length = dx * dx + dy * dy || 1;
          return (u, v) => ((u - x1) * dx + (v - y1) * dy) / length;
        })()
      : (() => {
          const [cx, cy, r] = [g("cx", 0.5), g("cy", 0.5), g("r", 0.5)];
          return (u, v) => Math.hypot(u - cx, v - cy) / (r || 1);
        })();
  return (x, y, into) => {
    const [ux, uy] = apply(inverse, [x, y]);
    const t = boxed ? position((ux - bx) / bw, (uy - by) / bh) : position(ux, uy);
    stopAt(stops, Math.max(0, Math.min(1, t)), into);
  };
}

/** The colour `t` of the way along a gradient's stops, premultiplied. */
function stopAt(
  stops: readonly { at: number; colour: readonly number[]; alpha: number }[],
  t: number,
  into: Rgba,
): void {
  let index = stops.findIndex((stop) => stop.at >= t);
  if (index === -1) index = stops.length - 1;
  const after = stops[index]!;
  const before = stops[Math.max(0, index - 1)]!;
  const span = after.at - before.at;
  const mix = span > 0 ? (t - before.at) / span : 1;
  const alpha = before.alpha + (after.alpha - before.alpha) * mix;
  for (let channel = 0; channel < 3; channel++)
    into[channel] =
      (before.colour[channel]! + (after.colour[channel]! - before.colour[channel]!) * mix) * alpha;
  into[3] = alpha;
}

// ---------------------------------------------------------------------------------- transforms

/** An SVG `transform` (matrix, translate, scale, rotate) as one matrix. */
function parseTransform(value: string): Matrix {
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of value.matchAll(/(\w+)\(([^)]*)\)/gu)) {
    const n = args!
      .split(/[\s,]+/u)
      .filter(Boolean)
      .map(Number);
    let step: Matrix;
    switch (name) {
      case "matrix":
        step = n as unknown as Matrix;
        break;
      case "translate":
        step = [1, 0, 0, 1, n[0] ?? 0, n[1] ?? 0];
        break;
      case "scale":
        step = [n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0];
        break;
      case "rotate": {
        const angle = ((n[0] ?? 0) * Math.PI) / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const [x, y] = [n[1] ?? 0, n[2] ?? 0];
        step = [cos, sin, -sin, cos, x - x * cos + y * sin, y - x * sin - y * cos];
        break;
      }
      default:
        throw new Error(`posePixels can't read the transform "${name}"`);
    }
    matrix = compose(matrix, step);
  }
  return matrix;
}

function invert([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c || 1;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}
