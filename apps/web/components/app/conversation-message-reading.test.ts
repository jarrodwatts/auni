import { describe, expect, it } from "vitest";

import { labelStarts } from "./conversation-message-reading";

describe("the takes split's labels", () => {
  it("stand over their own segments' starts when there is room", () => {
    expect(labelStarts([0, 400, 700], [80, 110, 70], 736, 12)).toEqual([0, 400, 666]);
  });

  it("keep a thin last segment's label inside the column, ending where the bar does", () => {
    // $4,000 / $2,932 / $573 on a phone: 53 / 39 / 8 %; the last label ends at the row's end.
    const at = labelStarts([0, 179, 309], [80, 110, 70], 334, 12)!;
    expect(at[2]! + 70).toBe(334);
    // ...and the one before it moves back only as far as it must to keep 12px clear.
    expect(at[1]! + 110 + 12).toBeLessThanOrEqual(at[2]!);
    expect(at[1]).toBe(334 - 70 - 12 - 110);
    expect(at[0]).toBe(0);
  });

  it("never lets a label run into the one before it", () => {
    const at = labelStarts([0, 20, 40], [60, 60, 60], 400, 12)!;
    expect(at).toEqual([0, 72, 144]);
  });

  it("gives up standing side by side when they can't all fit", () => {
    expect(labelStarts([0, 100, 200], [120, 120, 120], 300, 12)).toBeNull();
  });
});
