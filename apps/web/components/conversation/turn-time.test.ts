import { describe, expect, it } from "vitest";

import { formatDuration, formatWorking, turnLineWords } from "./turn-time";

describe("formatDuration", () => {
  it("says how long something took as T3 Code does", () => {
    expect(formatDuration(340)).toBe("340ms");
    expect(formatDuration(0)).toBe("1ms");
    expect(formatDuration(4_240)).toBe("4.2s");
    expect(formatDuration(41_000)).toBe("41s");
    expect(formatDuration(63_000)).toBe("1m 3s");
    expect(formatDuration(3_723_000)).toBe("1h 2m 3s");
    expect(formatDuration(3_603_000)).toBe("1h 3s");
    expect(formatDuration(7_200_000)).toBe("2h");
  });

  it("chooses the unit after rounding, so a minute never reads 60s", () => {
    expect(formatDuration(59_600)).toBe("1m 0s");
  });

  it("reads anything it can't count as nothing", () => {
    expect(formatDuration(-5)).toBe("0ms");
    expect(formatDuration(Number.NaN)).toBe("0ms");
  });
});

describe("formatWorking", () => {
  it("counts whole seconds, then minutes", () => {
    expect(formatWorking(0)).toBe("0s");
    expect(formatWorking(12_900)).toBe("12s");
    expect(formatWorking(63_400)).toBe("1m 3s");
    // A clock a hair behind core's never counts below nothing.
    expect(formatWorking(-800)).toBe("0s");
  });
});

describe("turnLineWords", () => {
  it("counts a live turn, then says how long it worked", () => {
    expect(turnLineWords({ live: true, ms: 12_000 })).toBe("Working for 12s");
    expect(turnLineWords({ live: true, ms: null })).toBe("Working");
    expect(turnLineWords({ live: false, ms: 41_000 })).toBe("Worked for 41s");
    expect(turnLineWords({ live: false, ms: null })).toBe("Worked");
  });

  it("says who stopped a turn that ended short", () => {
    expect(turnLineWords({ live: false, ms: 9_000, stopped: true })).toBe("You stopped after 9s");
    expect(turnLineWords({ live: false, ms: null, stopped: true })).toBe("You stopped this answer");
    expect(turnLineWords({ live: false, ms: 9_400, failed: true })).toBe("Stopped after 9.4s");
  });
});
