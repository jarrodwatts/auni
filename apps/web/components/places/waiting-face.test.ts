import { describe, expect, it } from "vitest";

import {
  AUTONOMY,
  BUY,
  CLOSE,
  PLAN,
  SECRET,
  SELL,
  STAKE,
} from "@/components/cards/dock/fixtures.test-data";
import { sheetOf } from "@/components/cards/dock/sheet-model";

import { waitingFace, waitingRow } from "./waiting-face";

const SAYS = "Sell up to 310 shares, at least $191.68 back if all 310 sell";

// The rows said core's whole sentence under a plain speech glyph ("Sell up to 310 shares, at
// least $191.68 back if all 310 sell"), where the sheet says one number under the card's logo.
describe("a waiting card as its chat's row says it", () => {
  it("is the sheet's own big number and logos, the sentence kept for the tooltip", () => {
    const face = waitingFace({ says: SAYS, card: SELL });
    expect(face).toEqual({
      marks: sheetOf(SELL).marks,
      caption: sheetOf(SELL).caption,
      bet: "Sell 310 Yes shares",
      qualifier: "about",
      figure: "$191.68",
      says: SAYS,
      money: true,
      secret: false,
    });
    expect(face.marks).toEqual([
      expect.objectContaining({ kind: "image", src: "/logos/bets.svg" }),
    ]);
  });

  it("says each kind's one figure, as its sheet does", () => {
    const figure = (card: Parameters<typeof waitingFace>[0]["card"]) => {
      const { qualifier, figure: value } = waitingFace({ says: "", card });
      return qualifier ? `${qualifier} ${value}` : value;
    };
    expect(figure(BUY)).toBe("$250");
    expect(figure(STAKE)).toBe("$24.30");
    expect(figure(CLOSE)).toBe("about $573.34");
    expect(figure(PLAN)).toBe("$2,700");
    expect(figure(AUTONOMY)).toBe("$4,000");
    // A secret's one thing is the key it asks for, under its app's mark.
    expect(figure(SECRET)).toBe("Elfa key");
    expect(waitingFace({ says: "", card: SECRET }).marks).toEqual([
      { kind: "app", app: "elfa", name: "Elfa" },
    ]);
    // A key's name is words, not money.
    expect(waitingFace({ says: "", card: SECRET })).toMatchObject({ money: false, secret: true });
    expect(waitingFace({ says: "", card: CLOSE }).money).toBe(true);
  });

  it("wears every leg's logo for a plan", () => {
    expect(waitingFace({ says: "", card: PLAN }).marks).toHaveLength(2);
  });

  it("falls back to the sentence when core has no card to send", () => {
    expect(waitingFace({ says: "Buy $250", card: null })).toEqual({
      marks: [],
      caption: "Buy $250",
      bet: null,
      qualifier: null,
      figure: "Buy $250",
      says: "Buy $250",
      money: false,
      secret: false,
    });
  });
});

// "Buy $250 of Nvidia" was the one move with no figure in its column, its sum in its title
// instead, and "Add Elfa key" took the column and squeezed its question onto two lines on a
// phone (2026-12-02 council).
describe("waitingRow", () => {
  // "Buy $250 of Nvidia" stood beside $500, while the card in front bought Coinbase and Nvidia
  // (2026-12-02 consistency council): a row names the card it opens, not the chat's first words.
  it("names a chat waiting on a move by what that move does, as its sheet says it", () => {
    expect(sheetOf(BUY).caption).not.toMatch(/\$/u);
    expect(waitingRow({ title: "Buy $250 of Nvidia", waiting: { says: "", card: BUY } })).toEqual({
      title: sheetOf(BUY).caption,
      line: null,
    });
    expect(
      waitingRow({ title: "Sell half of my Fed bet", waiting: { says: "", card: SELL } }).title,
    ).toBe(sheetOf(SELL).caption);
  });

  it("keeps the chat's own title for a card that moves no money, or none", () => {
    expect(waitingRow({ title: "Pearl?", waiting: null })).toEqual({ title: "Pearl?", line: null });
    expect(
      waitingRow({ title: "What's the story with SOL?", waiting: { says: "", card: SECRET } })
        .title,
    ).toBe("What's the story with SOL?");
  });

  // Two chats selling one bet both read "Fed cut rates in December?", the bet's sheet named by its
  // market: each says what it does under it, as its sheet does under its money.
  it("says what a bet does under its market", () => {
    expect(
      waitingRow({ title: "Sell half of my Fed bet", waiting: { says: "", card: SELL } }),
    ).toEqual({ title: "Fed cut rates in December?", line: "Sell 310 Yes shares" });
  });

  it("says the key a chat asks for under its title", () => {
    const row = waitingRow({
      title: "What's the story with SOL?",
      waiting: { says: "", card: SECRET },
    });
    expect(row).toEqual({ title: "What's the story with SOL?", line: "Add Elfa key" });
  });
});
