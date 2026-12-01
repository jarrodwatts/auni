import { describe, expect, it } from "vitest";

import {
  calmLine,
  nearestWithin,
  smoothPath,
  stampAt,
  valueAlong,
  valueBounds,
} from "./value-chart-scale";

describe("valueBounds", () => {
  it("fills the height with the line, a little air above and below it", () => {
    const { lo, hi } = valueBounds(19_061.32, 19_178.9);
    expect(lo).toBeLessThan(19_061.32);
    expect(hi).toBeGreaterThan(19_178.9);
    // The air is a small share of the span, so the line's shape fills the chart.
    expect((19_178.9 - 19_061.32) / (hi - lo)).toBeGreaterThan(0.8);
  });

  it("never stretches a sliver of change into drama: a flat line rests mid-chart", () => {
    const { lo, hi } = valueBounds(5_000, 5_000.4);
    // At least 0.5% of the value, around its middle.
    expect(hi - lo).toBeGreaterThanOrEqual(25);
    expect((lo + hi) / 2).toBeCloseTo(5_000.2);
  });

  // A flat $1.001 got a scale with no height, and its line sat at the chart's foot.
  it("gives a small flat balance a scale with height, the line inside it", () => {
    for (const value of [1.001, 0.3, 1, 12.345, 0]) {
      const { lo, hi } = valueBounds(value, value);
      expect(lo, String(value)).toBeLessThan(value);
      expect(hi, String(value)).toBeGreaterThan(value);
    }
  });
});

/** The space Intl puts before AM or PM: a narrow no-break one in newer engines. */
const TIME_GAP = /\d(\s)PM/u.exec(
  new Intl.DateTimeFormat("en-US", { hour: "numeric" }).format(new Date(2026, 0, 1, 13)),
)![1]!;

describe("stampAt", () => {
  // The browser's own time zone: what the owner reads is their clock.
  const at = new Date(2026, 10, 6, 14, 35).getTime();

  it("says a moment as a chart does, by its period", () => {
    expect(stampAt(at, "day")).toBe("Nov 6");
    expect(stampAt(at, "time")).toBe(`2:35${TIME_GAP}PM`);
    expect(stampAt(at, "day-time")).toBe(`Nov 6, 2:35${TIME_GAP}PM`);
  });

  it("writes a time as the rest of the app does", () => {
    expect(stampAt(new Date(2026, 10, 6, 9, 0).getTime(), "time")).toBe(`9:00${TIME_GAP}AM`);
    expect(stampAt(new Date(2026, 10, 6, 0, 5).getTime(), "time")).toBe(`12:05${TIME_GAP}AM`);
  });
});

// Two moves close together on the chart: the hover snapped to the first within reach, so the
// note described one move while a tap on the bead under the pointer opened the other (codex on
// #31, 2026-12-01).
describe("nearestWithin", () => {
  const beads = [
    { id: "first", at: 1_000 },
    { id: "second", at: 1_040 },
  ];

  it("snaps to the move nearest the pointer, not the first one close enough", () => {
    expect(nearestWithin(beads, 1_038, 50)?.id).toBe("second");
    expect(nearestWithin(beads, 1_005, 50)?.id).toBe("first");
  });

  it("snaps to none out of reach", () => {
    expect(nearestWithin(beads, 1_200, 50)).toBeNull();
  });
});

describe("smoothPath", () => {
  /** Every figure a path's commands name, as [x, y] pairs. */
  const pairs = (path: string) =>
    [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/gu)].map(([, x, y]) => [Number(x), Number(y)]);

  it("passes through every reading", () => {
    const points = [
      [0, 10],
      [10, 30],
      [20, 20],
      [30, 25],
    ] as const;
    const path = smoothPath(points);
    expect(path.startsWith("M0.0 10.0")).toBe(true);
    for (const [x, y] of points) expect(path).toContain(`${x.toFixed(1)} ${y.toFixed(1)}`);
  });

  // A smoothed line that swings past a reading draws a peak the money never reached.
  it("never draws past the readings either side of a segment", () => {
    const points = [
      [0, 0],
      [1, 100],
      [2, 100],
      [3, 0],
    ] as const;
    for (const [, y] of pairs(smoothPath(points))) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });

  it("joins two readings straight", () => {
    expect(
      smoothPath([
        [0, 1],
        [5, 2],
      ]),
    ).toBe("M0.0 1.0L5.0 2.0");
  });
});

// The week's line drew every hourly reading, so a market's hour-to-hour jitter read as a run of
// even, nervous ripples (council, 2026-12-02): it is drawn calm, ending on the figure shown.
describe("calmLine", () => {
  const hour = 3_600_000;
  // A week of hourly readings: a slow rise with a 9-hour ripple on it, as the demo's market has.
  const week = Array.from({ length: 169 }, (_, index) => {
    const value = 19_000 + index * 0.8 + 30 * Math.sin((index / 9) * 2 * Math.PI);
    return [index * hour, value] as const;
  });

  it("draws a long history through a few dozen points, ending on its last reading", () => {
    const line = calmLine(week);
    expect(line.length).toBeLessThanOrEqual(49);
    expect(line.at(-1)).toEqual(week.at(-1));
    expect(line[0]![0]).toBe(0);
  });

  it("averages the ripple away and keeps the rise", () => {
    const line = calmLine(week).slice(0, -1);
    // Between neighbouring drawn points the line moves far less than the ripple's 60.
    const steps = line.slice(1).map(([, value], index) => Math.abs(value - line[index]![1]));
    expect(Math.max(...steps)).toBeLessThan(15);
    expect(line.at(-1)![1] - line[1]![1]).toBeGreaterThan(100);
  });

  it("leaves a short history as it is", () => {
    const few = week.slice(0, 12);
    expect(calmLine(few)).toBe(few);
  });
});

describe("valueAlong", () => {
  const line = [
    [0, 10],
    [10, 20],
    [20, 0],
  ] as const;

  it("reads the line straight between its points, and its ends past them", () => {
    expect(valueAlong(line, 5)).toBe(15);
    expect(valueAlong(line, 15)).toBe(10);
    expect(valueAlong(line, -4)).toBe(10);
    expect(valueAlong(line, 40)).toBe(0);
  });
});
