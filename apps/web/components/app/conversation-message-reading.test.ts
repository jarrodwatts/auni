import { describe, expect, it } from "vitest";

import { labelPlaces } from "./conversation-message-reading";

const spans = (...edges: readonly (readonly [number, number])[]) =>
  edges.map(([start, end]) => ({ start, end }));

describe("the money split's labels", () => {
  it("stand over their own segments' starts when there is room", () => {
    // $4,000 / $2,932 / $573 of $19,150 on a computer: the rest is the faint end of the bar.
    expect(labelPlaces(spans([0, 147], [149, 257], [259, 280]), [84, 100, 70], 704, 12)).toEqual([
      { x: 0, below: false },
      { x: 149, below: false },
      // Moved on 2px to clear the one before it, its start still over its own segment.
      { x: 261, below: false },
    ]);
  });

  it("puts a label that can't stand over its thin segment under it instead", () => {
    // The same on a phone: BTC's 10px segment is taken by AI's label over the bar.
    const at = labelPlaces(spans([0, 69], [71, 121], [123, 133]), [84, 100, 70], 334, 12)!;
    expect(at[0]).toEqual({ x: 0, below: false });
    // AI's moves on only as far as its start still stands over its own segment.
    expect(at[1]).toEqual({ x: 96, below: false });
    expect(at[2]).toEqual({ x: 123, below: true });
  });

  it("keeps a label inside the row, ending where the bar does", () => {
    const at = labelPlaces(spans([0, 300], [302, 334]), [80, 70], 334, 12)!;
    expect(at[1]).toEqual({ x: 264, below: false });
  });

  it("gives up standing by their segments when a label can do neither", () => {
    expect(labelPlaces(spans([0, 10], [12, 22], [24, 34]), [120, 120, 120], 300, 12)).toBeNull();
  });
});
