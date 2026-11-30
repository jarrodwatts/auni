import { describe, expect, it } from "vitest";

import { chartTicks, clockTime, stampAt, tickLabel } from "./value-chart-scale";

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

  it("counts small steps in cents, so a step of 0.1 doesn't drift", () => {
    const { ticks, step } = chartTicks(4.81, 5.13);
    expect(step).toBe(0.1);
    expect(ticks).toEqual([4.8, 4.9, 5, 5.1, 5.2]);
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
