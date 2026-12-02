import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { SECRET, SELL, STAKE } from "@/components/cards/dock/fixtures.test-data";
import { TooltipProvider } from "@/components/ui/tooltip";

import { NeedsYouPlace } from "./needs-you-place";

const SALE = "Sell up to 310 shares, at least $191.68 back if all 310 sell";
const KEY = "Auni needs your Elfa key to read this week";
const STAKING = "Stake 60 MON with Kintsu, $24.30";

vi.mock("./use-places", () => ({
  usePlaces: () => ({
    pinned: [],
    needsYou: [
      {
        thread: { id: "t1", title: "Sell half of my Fed bet", waiting: { says: SALE, card: SELL } },
        take: null,
      },
      { thread: { id: "t2", title: "Pearl?", waiting: null, asking: true }, take: null },
      {
        thread: { id: "t4", title: "Stake it", waiting: { says: STAKING, card: STAKE } },
        take: null,
      },
      {
        thread: {
          id: "t3",
          title: "What's the story with SOL?",
          waiting: { says: KEY, card: SECRET },
        },
        take: null,
      },
    ],
  }),
}));
vi.mock("./open-place", () => ({ PlaceLink: (props: object) => <a {...props} /> }));
vi.mock("./place-header", () => ({ PlaceHeader: () => null }));

const page = () =>
  renderToStaticMarkup(
    <TooltipProvider>
      <NeedsYouPlace />
    </TooltipProvider>,
  );

// Needs you said core's whole sentence under a plain speech glyph, two lines of words a row,
// where the card's own sheet says one number under its logo (2026-12-01 review). That a figure
// is an estimate is the sheet's to say: the row shows no "about" (Halo's audit).
it("shows a waiting card's logo and its one figure, the sentence only for its tooltip", () => {
  const html = page();
  const shown = [
    ...html.matchAll(
      /<span aria-hidden="true" data-figure=""[^>]*>(.*?)<\/span><span class="sr-only">/gu,
    ),
  ].map(([, figure]) => figure?.replace(/<[^>]+>/gu, ""));
  // Every figure in whole dollars, so the column is one form and the dollars end on one edge
  // (2026-12-02 shell council): an estimate keeps the sheet's tilde, and an exact sum's cents
  // are the sheet's.
  expect(shown).toEqual(["~$192", "$24"]);
  // The sentence is read aloud, never drawn.
  expect(html).toContain(`<span class="sr-only">${SALE}</span>`);
  expect(html.split(SALE)).toHaveLength(2);
  // The card's own logo, not the speech glyph.
  expect(html).toContain("bets.svg");
});

it("says a question with no card waits on the owner", () => {
  expect(page()).toContain("Asks you");
});

// The key was a second line under its question, the one two-line row, then a pill that looked
// like a button of its own, then a state ("Elfa key needed"), then "Add key" in the money's
// column, which pushed a phone's question onto two lines (2026-12-02 shell council): now its
// app's logo wears a key, the whole row the way to its field, and its end holds no words.
it("marks a chat that needs a key on its app's logo, with no words at the row's end", () => {
  const html = page();
  const row = html.split("<li>").find((item) => item.includes(KEY)) ?? "";
  expect(row).toContain("lucide-key-round");
  expect(row).not.toMatch(/Add key|needed/u);
  expect(row).not.toContain("<button");
  expect(row).toContain(`<span data-waiting-figure="" class="sr-only">${KEY}</span>`);
});
