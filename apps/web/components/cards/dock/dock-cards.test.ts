import { describe, expect, it } from "vitest";

import { allowCameTo, dockCardsKept } from "./dock-cards";
import { BUY, PLAN, SELL } from "./fixtures.test-data";

// In a chat that had cards before, Auni's answer to an allowed close streamed into the message
// that held it, and the chat stopped giving the dock that card: its sheet vanished 175ms after the
// release, with no check and no fold (2026-12-01 e2e, F2).
describe("the cards the dock works with", () => {
  it("keeps a card it holds while the chat stops giving it, and lets go of it once it has left", () => {
    const known = new Map([BUY, SELL].map((card) => [card.id, card] as const));
    const holding = new Set<string>([BUY.id]);
    expect(dockCardsKept(known, [SELL], (id) => holding.has(id))).toEqual([BUY, SELL]);
    holding.clear();
    expect(dockCardsKept(known, [SELL], (id) => holding.has(id))).toEqual([SELL]);
  });

  it("takes each new card in the order it first saw it", () => {
    const known = new Map([[BUY.id, BUY] as const]);
    expect(dockCardsKept(known, [PLAN, BUY], () => false)).toEqual([BUY, PLAN]);
  });
});

// A card declined on another device mid-press still sent an allow, which core refused; the sheet
// then said "Buying" before it sank to a Declined row (2026-12-01 e2e, F3).
describe("an allow whose answer was lost, read again", () => {
  it("was sent once the move went forward, and never was once it ended elsewhere", () => {
    expect(allowCameTo(["running"])).toBe("sent");
    expect(allowCameTo(["done", "awaiting_permission"])).toBe("sent");
    for (const status of ["cancelled", "replaced", "retracted"])
      expect(allowCameTo([status])).toBe("gone");
    expect(allowCameTo(["awaiting_permission"])).toBeNull();
  });
});
