/** The least a chart's height stands for, as a share of the value: cents never fill it. */
const MIN_SPAN = 0.005;
/** Air above the highest value and under the lowest, as a share of the span between them. */
const AIR = 0.08;

/**
 * The values at a chart's foot and top, for a line of values between `min` and `max` with no
 * axis drawn: the line fills the height, with a little air above and below it. A sliver of change
 * is never stretched into drama: the span is at least 0.5% of the value, around its middle, so a
 * flat line rests mid-chart.
 */
export function valueBounds(
  min: number,
  max: number,
): { readonly lo: number; readonly hi: number } {
  const least = Math.abs(max) * MIN_SPAN || 1;
  const span = Math.max(max - min, least);
  const middle = (min + max) / 2;
  return { lo: middle - span / 2 - span * AIR, hi: middle + span / 2 + span * AIR };
}

const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

/** "4:30pm", "9am": a time as Auni writes one. */
export function clockTime(at: number): string {
  const date = new Date(at);
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const hour = hours % 12 || 12;
  return `${hour}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}${hours < 12 ? "am" : "pm"}`;
}

/** A moment as a chart says it: "Nov 6", "4:30pm", or "Nov 6, 2:35pm". */
export function stampAt(at: number, as: "day" | "time" | "day-time"): string {
  if (as === "time") return clockTime(at);
  const day = MONTH_DAY.format(new Date(at));
  return as === "day" ? day : `${day}, ${clockTime(at)}`;
}

/**
 * The move nearest a moment, if one is within `reach` of it: what the hover snaps to, so its note
 * and a tap on the bead under the pointer are the same move.
 */
export function nearestWithin<T extends { readonly at: number }>(
  beads: readonly T[],
  at: number,
  reach: number,
): T | null {
  let near: T | null = null;
  for (const bead of beads) {
    const off = Math.abs(bead.at - at);
    if (off <= reach && (near === null || off < Math.abs(near.at - at))) near = bead;
  }
  return near;
}

/** How many points a line is drawn through when it has more readings than that. */
const CALM_POINTS = 48;
/** How far either side of a drawn point its readings count, as a share of the line's length. */
const CALM_REACH = 1 / 50;

/**
 * The points a line is drawn through, as (time, value): at most `CALM_POINTS` + 1, evenly spaced,
 * each the readings around it averaged with weights that fall away with distance (a Gaussian, its
 * width a 50th of the period), so readings that jitter hour to hour draw as one calm line that
 * still turns where the money turned. The last point is the last reading exactly, so the line ends
 * at the figure the page shows. A line of few readings is drawn through each one.
 */
export function calmLine(
  readings: readonly (readonly [number, number])[],
): readonly (readonly [number, number])[] {
  const last = readings.at(-1);
  if (readings.length <= CALM_POINTS + 1 || !last) return readings;
  const start = readings[0]![0];
  const span = last[0] - start;
  if (span <= 0) return readings;
  const spread = 2 * (span * CALM_REACH) ** 2;
  const points = Array.from({ length: CALM_POINTS }, (_, index) => {
    const at = start + (span * index) / CALM_POINTS;
    let weights = 0;
    let sum = 0;
    for (const [time, value] of readings) {
      const weight = Math.exp(-((time - at) ** 2) / spread);
      weights += weight;
      sum += weight * value;
    }
    return [at, sum / weights] as const;
  });
  return [...points, last];
}

/** The value along a drawn line at `at`, straight between the points either side of it. */
export function valueAlong(points: readonly (readonly [number, number])[], at: number): number {
  const after = points.findIndex(([time]) => time >= at);
  if (after === 0) return points[0]![1];
  if (after === -1) return points.at(-1)![1];
  const [fromAt, from] = points[after - 1]!;
  const [toAt, to] = points[after]!;
  return from + ((to - from) * (at - fromAt)) / (toAt - fromAt || 1);
}

/**
 * A line through `points` (x, y), as an SVG path: smooth between them, yet through every one and
 * never past one (a monotone cubic, Fritsch and Carlson's), so no peak or dip is drawn that the
 * readings don't hold. Fewer than three points are joined straight.
 */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  const at = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  if (points.length < 3)
    return points.map(([x, y], index) => `${index ? "L" : "M"}${at(x, y)}`).join("");
  const last = points.length - 1;
  const slopes = points.slice(0, last).map(([x, y], index) => {
    const [nextX, nextY] = points[index + 1]!;
    return nextX === x ? 0 : (nextY - y) / (nextX - x);
  });
  // Each point's tangent: flat at a turn, else the mean of the slopes either side.
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0]!;
    if (index === last) return slopes[last - 1]!;
    const before = slopes[index - 1]!;
    const after = slopes[index]!;
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  // Tangents too steep for their segment would overshoot it: scaled back into the monotone region.
  slopes.forEach((slope, index) => {
    if (slope === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      return;
    }
    const a = tangents[index]! / slope;
    const b = tangents[index + 1]! / slope;
    const size = a * a + b * b;
    if (size <= 9) return;
    const scale = 3 / Math.sqrt(size);
    tangents[index] = scale * a * slope;
    tangents[index + 1] = scale * b * slope;
  });
  let path = `M${at(...points[0]!)}`;
  for (let index = 0; index < last; index += 1) {
    const [x, y] = points[index]!;
    const [nextX, nextY] = points[index + 1]!;
    const third = (nextX - x) / 3;
    path += `C${at(x + third, y + tangents[index]! * third)} ${at(nextX - third, nextY - tangents[index + 1]! * third)} ${at(nextX, nextY)}`;
  }
  return path;
}
