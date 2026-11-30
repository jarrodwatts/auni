// @vitest-environment happy-dom
import { NOT_CONFIRMED, type ActivityItemWire, type ActivityWire } from "@auni/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ActivityReceipt } from "@/components/activity/activity-receipt";

import { Recent } from "./recent";

vi.mock("@/components/activity/use-activity", () => ({ useSeeActivity: () => new Set() }));
vi.mock("@/components/places/use-places", () => ({
  useMinute: () => Date.parse("2026-11-21T00:00:00.000Z"),
}));
vi.mock("@/components/places/open-place", () => ({ PlaceLink: () => null }));
vi.mock("@/components/app/use-start-conversation", () => ({ useStartNew: () => undefined }));

/** A move as core lists it, closed by the owner while it was held unless `fields` say not. */
const move = (fields: Partial<Extract<ActivityItemWire, { kind: "move" }>>): ActivityItemWire => ({
  id: "move-1",
  kind: "move",
  category: "trade",
  title: "Buy about $250 of Nvidia",
  subtitle: "Auni, Nov 20 at 11:00am",
  amount: null,
  threadId: null,
  logo: null,
  at: "2026-11-20T00:00:00.000Z",
  unread: false,
  unconfirmed: NOT_CONFIRMED,
  receipt: {
    steps: [{ text: "Buy about $250 of Nvidia", amountUsd: null, logoUrl: null }],
    story: null,
  },
  ...fields,
});

const recent = (items: readonly ActivityItemWire[]) =>
  renderToStaticMarkup(
    <Recent
      activity={{ data: { items, unread: 0 } } as UseQueryResult<ActivityWire>}
      onOpen={() => undefined}
    />,
  );

// A move the owner closed while it was held is recorded done when its money moved: Recent read
// it as one that went, "Bought Nvidia" at what it cost, where its receipt in the thread says
// "Closed, not confirmed" (2026-12-01 review). Core now names it as asked with no amount, and
// says what isn't confirmed; every place that shows a move says it too.
describe("a move the owner closed while it was held", () => {
  it("reads on Recent as closed, not confirmed, with no amount", () => {
    const row = recent([move({})]);
    expect(row).toContain("Buy about $250 of Nvidia");
    expect(row).toContain("Closed, not confirmed");
    expect(row).not.toContain("$250.00");
  });

  it("says which of a card's moves isn't confirmed beside what the rest moved", () => {
    const row = recent([
      move({
        title: "Bought Nvidia",
        amount: { usd: "1800.00", direction: null, tone: "neutral" },
        unconfirmed: "Tesla not confirmed",
      }),
    ]);
    expect(row).toContain("Tesla not confirmed");
    expect(row).toContain("$1,800");
  });

  // A card whose several closed legs are each named made a long label, which sat in the row's
  // unshrinking, unwrapping end and pushed the move's name and date out on a phone (codex on #31).
  // jsdom has no layout, so the classes are what this can see.
  it("wraps a long label within its end of the row, the amount kept whole", () => {
    document.body.innerHTML = recent([
      move({
        title: "Bought Nvidia",
        amount: { usd: "1800.00", direction: null, tone: "neutral" },
        unconfirmed: "Tesla, Apple and Microsoft not confirmed",
      }),
    ]);
    const words = [...document.querySelectorAll("span")].find(
      (span) => span.textContent === "Tesla, Apple and Microsoft not confirmed",
    )!;
    expect(words.className).toContain("whitespace-normal");
    expect(words.parentElement!.className).toMatch(/max-w-/u);
    expect(words.parentElement!.className).not.toContain("whitespace-nowrap");
    const amount = [...document.querySelectorAll("span")].find(
      (span) => span.textContent === "$1,800",
    )!;
    expect(amount.className).toContain("whitespace-nowrap");
  });

  it("says so on its receipt", () => {
    const sheet = renderToStaticMarkup(<ActivityReceipt item={move({})} thread={undefined} />);
    expect(sheet).toContain("Closed, not confirmed");
  });

  it("says nothing of a move that wasn't closed", () => {
    const row = recent([move({ title: "Bought Nvidia", unconfirmed: null })]);
    expect(row).not.toContain("not confirmed");
  });
});
