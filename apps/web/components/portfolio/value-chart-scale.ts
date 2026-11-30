/** The steps a chart's dollar ticks may be apart, smallest first. */
const STEPS = [
  0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1_000, 2_000,
  2_500, 5_000, 10_000, 20_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000,
];

/** The least a chart's height stands for, as a share of the value: cents never fill it. */
const MIN_SPAN = 0.005;

/**
 * The dollar ticks a chart of values between `min` and `max` is drawn against: the smallest step
 * that needs no more than four gaps, from the step at or under `min` to the one at or over `max`.
 * A sliver of change is never stretched into drama: the span is at least 0.5% of the value, around
 * its middle, so a flat line rests mid-chart.
 */
export function chartTicks(
  min: number,
  max: number,
): { readonly lo: number; readonly hi: number; readonly step: number; readonly ticks: number[] } {
  const least = Math.abs(max) * MIN_SPAN || 1;
  const middle = (min + max) / 2;
  const low = max - min < least ? middle - least / 2 : min;
  const high = max - min < least ? middle + least / 2 : max;
  const step = STEPS.find((each) => (high - low) / each <= 4) ?? STEPS.at(-1)!;
  // Whole steps, counted in cents so a step of 0.1 doesn't drift. The bounds are floored and
  // ceiled as they are, never rounded to a cent first: a flat $1.001 rounded to 1 at both ends,
  // and its scale had no height. A hair of float slack keeps 0.3 from ceiling past itself.
  const cents = Math.round(step * 100);
  const lo = (Math.floor((low * 100) / cents + 1e-9) * cents) / 100;
  const hi = Math.max(lo + cents / 100, (Math.ceil((high * 100) / cents - 1e-9) * cents) / 100);
  const ticks: number[] = [];
  for (let at = Math.round(lo * 100); at <= Math.round(hi * 100); at += cents) ticks.push(at / 100);
  return { lo, hi, step, ticks };
}

/**
 * The moments under a chart's three axis labels, which sit at its left edge, its middle and its
 * right edge: its own start, the halfway point of its span, and its end. Never the readings by
 * their place in the list, which fall unevenly.
 */
export function axisTimes(times: readonly number[]): readonly [number, number, number] {
  const start = times[0] ?? 0;
  const end = times.at(-1) ?? start;
  return [start, start + (end - start) / 2, end];
}

const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const CENTS = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const THOUSANDS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** A tick's words: "$19,150", "$19.2k" once the steps are thousands, "$4.95" under a dollar. */
export function tickLabel(value: number, step: number): string {
  if (step >= 1_000) return `$${THOUSANDS.format(value / 1_000)}k`;
  return `$${step < 1 ? CENTS.format(value) : WHOLE.format(value)}`;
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
