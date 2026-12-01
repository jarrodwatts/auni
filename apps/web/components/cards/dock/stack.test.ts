import { describe, expect, it } from "vitest";

import { bringForward, dockHeight, EDGE_PX, placeOf, stackOrder, STEP_SCALE } from "./stack";

describe("several cards in one chat", () => {
  it("puts the oldest in front, in core's order, and new ones behind", () => {
    expect(stackOrder([], ["a", "b", "c"])).toEqual(["a", "b", "c"]);
  });

  it("brings the next made forward when the front is decided", () => {
    expect(stackOrder([], ["b", "c"])).toEqual(["b", "c"]);
  });

  it("keeps a card the owner brought forward in front while it waits", () => {
    const forward = bringForward([], "c");
    // It comes to the front; the old front drops back one slot.
    expect(stackOrder(forward, ["a", "b", "c"])).toEqual(["c", "a", "b"]);
    expect(stackOrder(forward, ["a", "b", "c", "d"])).toEqual(["c", "a", "b", "d"]);
    expect(stackOrder(bringForward(forward, "b"), ["a", "b", "c"])).toEqual(["b", "c", "a"]);
    // Once it is decided, the rest stand in core's order.
    expect(stackOrder(forward, ["a", "b"])).toEqual(["a", "b"]);
  });

  it("shows two behind the front, each a 20px edge and 4% smaller, and the rest not at all", () => {
    expect(placeOf(0, 300, 300)).toEqual({ y: 0, scale: 1, shown: true });
    // A taller card behind still shows only its top edge above the front's.
    expect(placeOf(1, 340, 300)).toEqual({
      y: 340 - 300 - EDGE_PX,
      scale: 1 - STEP_SCALE,
      shown: true,
    });
    expect(placeOf(2, 300, 300)).toEqual({
      y: -2 * EDGE_PX,
      scale: 1 - 2 * STEP_SCALE,
      shown: true,
    });
    expect(placeOf(3, 300, 300).shown).toBe(false);
  });

  it("takes the front's height and an edge for each shown behind it", () => {
    expect(dockHeight(300, 0)).toBe(300);
    expect(dockHeight(300, 1)).toBe(320);
    expect(dockHeight(300, 5)).toBe(340);
  });
});
