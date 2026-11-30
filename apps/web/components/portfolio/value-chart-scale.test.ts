import { describe, expect, it } from "vitest";

import {
  axisTimes,
  chartTicks,
  clockTime,
  nearestWithin,
  stampAt,
  tickLabel,
} from "./value-chart-scale";

describe("chartTicks", () => {
  it("draws a week of a $19k account against $50 steps, from under the low to over the high", () => {
    const { lo, hi, step, ticks } = chartTicks(19_061.32, 19_178.9);
    expect(step).toBe(50);
    expect([lo, hi]).toEqual([19_050, 19_200]);
    expect(ticks).toEqual([19_050, 19_100, 19_150, 19_200]);
  });

  it("never stretches a sliver of change into drama: a flat line rests mid-chart", () => {
    const { lo, hi, ticks } = chartTicks(5_000, 5_000.4);
    // At least 0.5% of the value, around its middle.
    expect(hi - lo).toBeGreaterThanOrEqual(25);
    expect(lo).toBeLessThan(5_000);
    expect(hi).toBeGreaterThan(5_000.4);
    expect(ticks.length).toBeLessThanOrEqual(5);
  });

  // A flat $1.001 got a scale with no height (1 to 1), and its line sat at the chart's foot.
  it("gives a small flat balance a scale with height, the line inside it", () => {
    for (const value of [1.001, 0.3, 1, 12.345]) {
      const { lo, hi, step } = chartTicks(value, value);
      expect(hi - lo, String(value)).toBeGreaterThanOrEqual(step);
      expect(lo, String(value)).toBeLessThan(value);
      expect(hi, String(value)).toBeGreaterThan(value);
    }
  });

  it("counts small steps in cents, so a step of 0.1 doesn't drift", () => {
    const { ticks, step } = chartTicks(4.81, 5.13);
    expect(step).toBe(0.1);
    expect(ticks).toEqual([4.8, 4.9, 5, 5.1, 5.2]);
  });
});

// Today's chart said "12am" at its left edge when the day's first reading was at noon, and put
// the middle reading's time at the middle, however unevenly the readings fell.
describe("axisTimes", () => {
  it("names the axis by its own start, middle and end", () => {
    const noon = new Date(2026, 11, 1, 12).getTime();
    const hour = 3_600_000;
    expect(axisTimes([noon, noon + hour, noon + 1.5 * hour, noon + 4 * hour])).toEqual([
      noon,
      noon + 2 * hour,
      noon + 4 * hour,
    ]);
  });
});

describe("tickLabel", () => {
  it("says thousands as k once the steps are, dollars before, cents under a dollar", () => {
    expect(tickLabel(19_150, 50)).toBe("$19,150");
    expect(tickLabel(19_200, 1_000)).toBe("$19.2k");
    expect(tickLabel(4.9, 0.1)).toBe("$4.90");
  });
});

describe("stampAt", () => {
  // The browser's own time zone: what the owner reads is their clock.
  const at = new Date(2026, 10, 6, 14, 35).getTime();

  it("says a moment as a chart does, by its period", () => {
    expect(stampAt(at, "day")).toBe("Nov 6");
    expect(stampAt(at, "time")).toBe("2:35pm");
    expect(stampAt(at, "day-time")).toBe("Nov 6, 2:35pm");
  });

  it("writes a time Auni's way, minutes only when there are some", () => {
    expect(clockTime(new Date(2026, 10, 6, 9, 0).getTime())).toBe("9am");
    expect(clockTime(new Date(2026, 10, 6, 0, 5).getTime())).toBe("12:05am");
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
