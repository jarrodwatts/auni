import { describe, expect, it } from "vitest";

import { bringForward, dockHeight, EDGE_PX, placeOf, ROW_PX, stackOrder } from "./stack";

describe("several cards in one chat", () => {
  it("puts the newest in front, as the chat's last words are about it, and older ones behind", () => {
    expect(stackOrder([], ["a", "b", "c"])).toEqual(["c", "b", "a"]);
  });

  it("brings the one made before it forward when the front is decided", () => {
    expect(stackOrder([], ["a", "b"])).toEqual(["b", "a"]);
  });

  it("keeps a card the owner brought forward in front while it waits", () => {
    const forward = bringForward([], "a");
    // It comes to the front; the old front drops back one slot.
    expect(stackOrder(forward, ["a", "b", "c"])).toEqual(["a", "c", "b"]);
    expect(stackOrder(forward, ["a", "b", "c", "d"])).toEqual(["a", "d", "c", "b"]);
    expect(stackOrder(bringForward(forward, "b"), ["a", "b", "c"])).toEqual(["b", "a", "c"]);
    // Once it is decided, the rest stand newest first.
    expect(stackOrder(forward, ["b", "c"])).toEqual(["c", "b"]);
  });

  // Behind the front, a card showed as a 20px sliver 4% smaller, which read as a toast stack, or
  // as nothing (council r2): each now shows its whole line over the front. A second floating card
  // there fought the front (move-sheet-2 r1), and a line tucked under the front read as a tab of
  // it (r2): each is a whole row of its own, 8px clear of the card under it.
  it("shows two behind the front, each as its line over the one before, and the rest not at all", () => {
    expect(placeOf(0, 300, 300)).toEqual({ y: 0, shown: true });
    // A taller card behind still shows only its line above the front's top.
    expect(placeOf(1, 340, 300)).toEqual({ y: 340 - 300 - EDGE_PX, shown: true });
    expect(placeOf(2, 300, 300)).toEqual({ y: -2 * EDGE_PX, shown: true });
    expect(placeOf(3, 300, 300).shown).toBe(false);
  });

  it("keeps each row 8px clear of the card under it", () => {
    expect(EDGE_PX - ROW_PX).toBe(8);
  });

  it("takes the front's height and an edge for each shown behind it", () => {
    expect(dockHeight(300, 0)).toBe(300);
    expect(dockHeight(300, 1)).toBe(300 + EDGE_PX);
    expect(dockHeight(300, 5)).toBe(300 + 2 * EDGE_PX);
  });
});
