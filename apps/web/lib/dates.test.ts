import { describe, expect, it } from "vitest";

import { clockTime, wallClock } from "./dates";

// "Nov 10, 4:30 PM" on a receipt, "5:00 pm" on a routine and "08:00" on the daily brief were three
// ways to write a time (2026-12-02 consistency council): there is one, and on the hour it drops
// ":00" as a routine's chip does ("8 am", 2026-12-03 council).
describe("a time of day", () => {
  it("is written one way everywhere, as core writes it", () => {
    expect(clockTime(new Date(2026, 10, 10, 16, 30))).toBe("4:30 pm");
    expect(clockTime(new Date(2026, 10, 10, 8, 0))).toBe("8 am");
    expect(clockTime(new Date(2026, 10, 10, 0, 5))).toBe("12:05 am");
  });

  it("reads a wall clock's HH:MM the same way", () => {
    expect(wallClock("08:00")).toBe("8 am");
    expect(wallClock("17:30")).toBe("5:30 pm");
    expect(wallClock("00:00")).toBe("12 am");
    expect(wallClock("12:00")).toBe("12 pm");
  });
});
