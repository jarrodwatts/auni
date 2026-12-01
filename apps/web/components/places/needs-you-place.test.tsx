import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { SELL } from "@/components/cards/dock/fixtures.test-data";
import { TooltipProvider } from "@/components/ui/tooltip";

import { NeedsYouPlace } from "./needs-you-place";

const SALE = "Sell up to 310 shares, at least $191.68 back if all 310 sell";

vi.mock("./use-places", () => ({
  usePlaces: () => ({
    pinned: [],
    needsYou: [
      {
        thread: { id: "t1", title: "Sell half of my Fed bet", waiting: { says: SALE, card: SELL } },
        take: null,
      },
      { thread: { id: "t2", title: "Pearl?", waiting: null, asking: true }, take: null },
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
  const shown = html
    .match(/<span aria-hidden="true" data-figure=""[^>]*>(.*?)<\/span><span class="sr-only">/u)?.[1]
    ?.replace(/<[^>]+>/gu, "");
  // An estimate keeps the sheet's tilde.
  expect(shown).toBe("~$191.68");
  // The sentence is read aloud, never drawn.
  expect(html).toContain(`<span class="sr-only">${SALE}</span>`);
  expect(html.split(SALE)).toHaveLength(2);
  // The card's own logo, not the speech glyph.
  expect(html).toContain("bets.svg");
});

it("says a question with no card waits on the owner", () => {
  expect(page()).toContain("Asks you");
});
