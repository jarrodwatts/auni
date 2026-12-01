import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { ArrivalCardWire, CardWire, VenueEventCardWire } from "@auni/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ArrivalCard } from "./arrival-card";
import { FeedbackCard } from "./feedback-card";
import { VenueEventCard } from "./venue-event-card";

vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({ openSettings: () => undefined }),
}));
vi.mock("./dock/dock-board", () => ({ useDockRow: () => ({}) }));

const arrival = (direction: "in" | "out"): ArrivalCardWire =>
  ({
    id: "arrival-1",
    kind: "arrival",
    title: direction === "in" ? "$750 arrived" : "$40 left your wallet",
    updatedAt: "2026-11-11T12:00:00.000Z",
    direction,
    network: "Base",
    moved: [{ amount: "750", symbol: "USDC", to: direction === "out" ? "0x1a2b…9f8e" : null }],
  }) as ArrivalCardWire;

const stop = {
  id: "event-1",
  kind: "venue_event",
  title: "Your stop-loss closed your ETH short",
  updatedAt: "2026-11-11T12:00:00.000Z",
  actionReference: "7d0c0000-0000-4000-8000-000000000001",
  outside: false,
  detail: "It filled at $3,431.20.",
  pnlUsd: "-76.51",
  logoUrl: null,
} as unknown as VenueEventCardWire;

const feedback = {
  id: "feedback-1",
  kind: "feedback",
  title: "Ask for a Kintsu app",
  updatedAt: "2026-11-11T12:00:00.000Z",
  feedback: {
    kind: "app",
    heading: "Ask for a Kintsu app",
    why: "An app would make this read better, for you and everyone else.",
    title: "App request: Kintsu",
    always: [{ field: "site", label: "Its site", value: "kintsu.xyz" }],
    optional: [],
    search: "Kintsu",
  },
} as unknown as Extract<CardWire, { readonly kind: "feedback" }>;

const text = (html: string) =>
  html
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

// Money in, a venue's own act and Auni's offer to pass something on sat in the old card frame,
// headed and bordered like a move to allow (2026-12-01 review). They only report, so each is a
// quiet row in the thread, its details one tap away.
describe("what only reports is a quiet row", () => {
  it("says money in by its coin and core's words, what moved one tap away", () => {
    const html = renderToStaticMarkup(<ArrivalCard card={arrival("in")} />);
    expect(text(html)).toBe("$750 arrived");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<section");
  });

  it("offers the wallet when money left without Auni", () => {
    const html = renderToStaticMarkup(<ArrivalCard card={arrival("out")} />);
    expect(text(html)).toBe("$40 left your wallet Wallet");
  });

  // Halo sets a loss in ink with its sign: red is only for something that failed.
  it("says what a venue locked in as a loss, by its sign, and why one tap away", () => {
    const html = renderToStaticMarkup(<VenueEventCard card={stop} />);
    expect(text(html)).toBe("Your stop-loss closed your ETH short −$76.51 realized loss");
    expect(html).not.toContain("text-danger");
    expect(html).not.toContain("It filled at");
  });

  it("folds what an offer would post under its heading", () => {
    const html = renderToStaticMarkup(<FeedbackCard card={feedback} />);
    expect(text(html)).toBe("Ask for a Kintsu app");
    expect(html).not.toContain("App request: Kintsu");
  });
});

// No card in the thread peeks over its edge any more: Auni is the one speaking above it. On a
// card it shows only as its 16px working mark beside words that say it's at work ("Waiting",
// "Arriving"), never by a money figure and never as a reaction to one (Halo's mascot rules).
it("draws Auni on a card only as its working mark", () => {
  const files = readdirSync(import.meta.dirname, { recursive: true, encoding: "utf8" }).filter(
    (name) => /\.tsx?$/u.test(name) && !name.includes(".test."),
  );
  for (const name of files) {
    const source = readFileSync(join(import.meta.dirname, name), "utf8");
    expect(source, name).not.toMatch(/brand\/(?:mascot|edge-mascot)/u);
    for (const use of source.match(/<Auni\b[^>]*>/gu) ?? [])
      expect(use, name).toBe('<Auni state="working" size={16} />');
  }
});
