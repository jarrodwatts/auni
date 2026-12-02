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
  // Its name says it was only tried ("Tried to buy Nvidia", core's), so the line under it is its
  // day and "not confirmed", in ink-2 like every row's day (council, 2026-12-02).
  it("reads on Recent as not confirmed, after its day, with no amount", () => {
    const row = recent([move({ title: "Tried to buy Nvidia" })]);
    expect(row).toContain("Tried to buy Nvidia");
    expect(row).toContain("Nov 20, not confirmed");
    expect(row).not.toContain("$250");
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
  // end and pushed the move's name and date out on a phone (codex on #31); in the amount's column
  // it wrapped to lines of its own (council, 2026-12-02). It stands under the name, where the day
  // would, and the amount keeps the end whole. jsdom has no layout, so the markup is what this
  // can see.
  it("says what isn't confirmed under the move's name, the amount kept whole at its end", () => {
    document.body.innerHTML = recent([
      move({
        title: "Bought Nvidia",
        amount: { usd: "1800.00", direction: null, tone: "neutral" },
        unconfirmed: "Tesla, Apple and Microsoft not confirmed",
      }),
    ]);
    const spans = [...document.querySelectorAll("span")];
    const words = spans.find(
      (span) => span.textContent === "Nov 20, Tesla, Apple and Microsoft not confirmed",
    )!;
    const name = spans.find((span) => span.textContent === "Bought Nvidia")!;
    expect(words.parentElement).toBe(name.parentElement);
    const amount = spans.find(
      (span) => span.className.includes("whitespace-nowrap") && span.textContent === "$1,800",
    )!;
    expect(amount).toBeDefined();
    expect(amount.closest("button")).not.toBeNull();
    expect(name.parentElement!.contains(amount)).toBe(false);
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

// Recent's figures meant three things: "$30" spent, "−$76.51" a close's result, "$500" moved, some
// with cents and some without (council, 2026-12-02); then a close's result went under its day and
// left its figure's place empty (council, 2026-12-02). The column is money moved, set as every
// list's is: a close's is what came back, where its record says, and what it locked in follows its
// day.
describe("Recent's figures", () => {
  const close = (amountUsd: string | null) =>
    move({
      id: "close",
      title: "Closed part of BTC long",
      amount: { usd: "29.53", direction: "in", tone: "gain" },
      unconfirmed: null,
      receipt: {
        steps: [{ text: "Closed part of BTC, 3x long", amountUsd, logoUrl: null }],
        story: null,
      },
    });

  // "$30.00" in Recent was "$30" on the same move's receipt in its chat (2026-12-03 council): a
  // sum moved is written one way, its cents only when it has some.
  it("are money moved, as its receipt says it, and a close's result follows its day", () => {
    document.body.innerHTML = recent([
      move({
        id: "buy",
        title: "Bought Tether Gold",
        amount: { usd: "30.00", direction: null, tone: "neutral" },
        unconfirmed: null,
      }),
      close("529.40"),
    ]);
    const [buy, closed] = [...document.querySelectorAll("button")];
    expect(buy!.querySelector('[data-slot="money"]')?.textContent).toBe("$30");
    expect(closed!.querySelector('[data-slot="money"]')?.textContent).toBe("$529.40");
    expect(closed!.textContent).toContain("Nov 20, +$29.53");
  });

  it("leave a close's place empty when nothing records what came back", () => {
    document.body.innerHTML = recent([close(null)]);
    const [closed] = [...document.querySelectorAll("button")];
    expect(closed!.querySelector('[data-slot="money"]')).toBeNull();
    expect(closed!.textContent).toContain("Nov 20, +$29.53");
  });

  // Cut to one line, a market lost the words that name it ("Will the Fed cut rates in De…": all
  // three judges, 2026-12-02).
  it("let a long name take two lines, the figure whole", () => {
    const title = "Tried to sell “Will the Fed cut rates in December?”";
    document.body.innerHTML = recent([move({ title })]);
    const name = [...document.querySelectorAll("span")].find((span) => span.textContent === title)!;
    expect(name.className).toContain("line-clamp-2");
    expect(name.className).not.toContain("truncate");
  });

  it("lead a close's receipt with what came back, what it locked in under it", () => {
    const sheet = renderToStaticMarkup(
      <ActivityReceipt item={close("529.40")} thread={undefined} />,
    ).replace(/<[^>]+>/g, " ");
    expect(sheet).toMatch(/\$529 \s*\.40/u);
    expect(sheet).toContain("+$29.53");
  });
});

// A receipt drew its one thing as a big lettered disc, a placeholder (council, 2026-12-02): a buy
// with cash is a tiny scene instead, cash, an arrow, then what it bought.
describe("a receipt's head", () => {
  const story = (gave: string, got: string) => ({
    gave: { label: "You paid", value: gave, place: "Monad", tone: "neutral" as const },
    got: { label: "You got", value: got, place: "Monad", tone: "neutral" as const },
    levels: [],
    facts: [],
    links: [],
  });
  const bought = (gave: string) =>
    move({
      title: "Bought Tether Gold",
      amount: { usd: "30.00", direction: null, tone: "neutral" },
      logo: { src: null, name: "Tether Gold" },
      unconfirmed: null,
      receipt: { steps: [], story: story(gave, "0.007738 XAUt0") },
    });

  it("shows cash going to what it bought", () => {
    const sheet = renderToStaticMarkup(<ActivityReceipt item={bought("$30")} thread={undefined} />);
    expect(sheet).toContain("usdc.svg");
    expect(sheet).toContain("lucide-arrow-right");
  });

  // A cobalt time with an arrow said there was somewhere to go, not where (council, 2026-12-02):
  // the time is words, and the record is a link of its own, named as the explorer it opens.
  it("says the time in words and names where its record is", () => {
    const item = bought("$30");
    if (item.kind !== "move" || !item.receipt.story) throw new Error("a move");
    const links = [{ label: "View on Monadscan", url: "https://monadscan.com/tx/0x1" }];
    const sheet = renderToStaticMarkup(
      <ActivityReceipt
        item={{ ...item, receipt: { ...item.receipt, story: { ...item.receipt.story, links } } }}
        thread={undefined}
      />,
    );
    expect(sheet).toMatch(/<a[^>]*href="https:\/\/monadscan.com\/tx\/0x1"[^>]*>View on Monadscan/u);
    expect(sheet).not.toMatch(/<a[^>]*>Nov 20/u);
  });

  it("keeps one mark for a move that wasn't cash for a thing", () => {
    const sheet = renderToStaticMarkup(
      <ActivityReceipt item={bought("0.5 SOL")} thread={undefined} />,
    );
    expect(sheet).not.toContain("lucide-arrow-right");
  });
});
