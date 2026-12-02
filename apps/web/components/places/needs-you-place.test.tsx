import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { SECRET, SELL } from "@/components/cards/dock/fixtures.test-data";
import { TooltipProvider } from "@/components/ui/tooltip";

import { NeedsYouPlace } from "./needs-you-place";

const SALE = "Sell up to 310 shares, at least $191.68 back if all 310 sell";
const KEY = "Auni needs your Elfa key to read this week";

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
  const shown = html
    .match(/<span aria-hidden="true" data-figure=""[^>]*>(.*?)<\/span><span class="sr-only">/u)?.[1]
    ?.replace(/<[^>]+>/gu, "");
  // An estimate keeps the sheet's tilde, to the dollar: cents would be a precision it hasn't.
  expect(shown).toBe("~$192");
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
// like a button of its own, then a state ("Elfa key needed") that took a third of a phone's row
// (2026-12-02 shell council): it ends in what to do, short, the whole row the way to its field,
// and its app's logo says whose.
it("ends a chat that needs a key in what to do, as words, not a button", () => {
  const html = page();
  expect(html).toContain("Add key");
  expect(html).not.toContain("needed");
  expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>)[^])*Add key/u);
  expect(html).toContain(`<span class="sr-only">${KEY}</span>`);
});
