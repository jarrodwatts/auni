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

import { titleSays, waitingFace } from "./waiting-face";

const SAYS = "Sell up to 310 shares, at least $191.68 back if all 310 sell";

// The rows said core's whole sentence under a plain speech glyph ("Sell up to 310 shares, at
// least $191.68 back if all 310 sell"), where the sheet says one number under the card's logo.
describe("a waiting card as its chat's row says it", () => {
  it("is the sheet's own big number and logos, the sentence kept for the tooltip", () => {
    const face = waitingFace({ says: SAYS, card: SELL });
    expect(face).toEqual({
      marks: sheetOf(SELL).marks,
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
      qualifier: null,
      figure: "Buy $250",
      says: "Buy $250",
      money: false,
      secret: false,
    });
  });
});

// "Buy $250 of Nvidia" then "$250.00" said one number twice in one row (2026-12-02 council).
describe("titleSays", () => {
  it("finds the figure's sum in the title, however its cents and commas are written", () => {
    expect(titleSays("Buy $250 of Nvidia", "$250.00")).toBe(true);
    expect(titleSays("Put $1,200.50 into gold", "$1,200.50")).toBe(true);
    expect(titleSays("Move $2700 to cash", "$2,700.00")).toBe(true);
  });

  it("leaves a different sum, or none, to the figure", () => {
    expect(titleSays("Buy $30 of gold", "$30.12")).toBe(false);
    expect(titleSays("Double down on AI", "$2,700.00")).toBe(false);
    expect(titleSays("Buy $250 of Nvidia", "Elfa key")).toBe(false);
  });
});
