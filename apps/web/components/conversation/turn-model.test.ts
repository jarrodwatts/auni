import { describe, expect, it } from "vitest";

import { runShows, stepsSummary, thoughtPreview, turnBlocks, turnFolds } from "./turn-model";

describe("turnBlocks", () => {
  it("keeps each thought on its own and runs steps together, in order", () => {
    expect(
      turnBlocks([
        { thought: "a" },
        { step: 1 },
        { step: 2 },
        { thought: "b" },
        { thought: "c" },
        { step: 3 },
      ]),
    ).toEqual([
      { kind: "thought", thought: "a" },
      { kind: "steps", steps: [1, 2] },
      { kind: "thought", thought: "b" },
      { kind: "thought", thought: "c" },
      { kind: "steps", steps: [3] },
    ]);
  });
});

describe("stepsSummary", () => {
  it("says what was done in the steps' own words, never a count", () => {
    expect(stepsSummary(["Checked your money"])).toBe("Checked your money");
    expect(stepsSummary(["Checked your money", "Put your moves together"])).toBe(
      "Checked your money and put your moves together",
    );
    expect(
      stepsSummary(["Searched the web", "Read a page", "Read a page", "Checked live prices"]),
    ).toBe("Searched the web, read a page and checked live prices");
    expect(stepsSummary([])).toBe("");
  });
});

describe("runShows", () => {
  it("shows only the latest step of a run still under way", () => {
    expect(runShows({ statuses: ["done", "now"], live: true })).toBe("live");
    expect(runShows({ statuses: ["done"], live: true })).toBe("live");
  });

  it("folds a finished run of several to one line once something follows it", () => {
    expect(runShows({ statuses: ["done", "done"], live: false })).toBe("summary");
    expect(runShows({ statuses: ["done"], live: false })).toBe("single");
  });

  it("keeps every step in view when one failed or never finished", () => {
    expect(runShows({ statuses: ["done", "failed"], live: false })).toBe("rows");
    expect(runShows({ statuses: ["done", null], live: false })).toBe("rows");
  });
});

describe("turnFolds", () => {
  it("folds the work of a turn that ended as asked", () => {
    expect(turnFolds({ live: false, worked: true })).toBe(true);
  });

  it("keeps a live, stopped or failed turn open, and has nothing to fold without work", () => {
    expect(turnFolds({ live: true, worked: true })).toBe(false);
    expect(turnFolds({ live: false, worked: true, stopped: true })).toBe(false);
    expect(turnFolds({ live: false, worked: true, failed: true })).toBe(false);
    expect(turnFolds({ live: false, worked: false })).toBe(false);
  });
});

describe("thoughtPreview", () => {
  it("runs a thought's lines together without the marks that format them", () => {
    expect(
      thoughtPreview("## Plan\n\n- Read the **position** first\n- Then check `stop` and _size_"),
    ).toBe("Plan Read the position first Then check stop and size");
  });

  it("leaves words with underscores or stars inside them alone", () => {
    expect(thoughtPreview("snake_case_name and 2*3*4")).toBe("snake_case_name and 2*3*4");
  });
});
