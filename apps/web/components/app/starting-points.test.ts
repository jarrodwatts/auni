import { LINE_WIDTH_PX, lineFits, lineWidth, PHONE_TEXT_PX } from "@auni/shared";
import { afterEach, describe, expect, it, vi } from "vitest";

import { requestComposerFocus } from "./composer";
import { BESIDE_WORDS, pickStartingPoint, saysItAll, seenOn, taken } from "./starting-points";
import { clockTime } from "@/lib/dates";

vi.mock("./composer", () => ({ requestComposerFocus: vi.fn() }));

// Core shows a starting point only when `lineFits` measures its line within LINE_WIDTH_PX on a
// phone 360 wide (@auni/shared). Here the rows' layout is held to leave that room, and the
// measure to the lines it must take and refuse.

/**
 * The narrowest phone, a new take's gutters there (16px, TakeHero), and room left over so a line
 * never touches the row's end.
 */
const PHONE = 360;
const GUTTERS = 2 * 16;
const MARGIN = 6;
/** The rows' words are drawn at 14px (`text-ui`); core measures them at PHONE_TEXT_PX. */
const DRAWN_TEXT_PX = 14;

describe("a starting point's line on a 360 wide phone", () => {
  it("has the room core measures lines against", () => {
    const widest = (LINE_WIDTH_PX * DRAWN_TEXT_PX) / PHONE_TEXT_PX;
    expect(PHONE - GUTTERS - BESIDE_WORDS - MARGIN).toBeGreaterThanOrEqual(widest);
  });

  it("takes the widest lines core and the demo write", () => {
    for (const [statement, action] of [
      ["MSTR fell 12.4% today.", "What's next?"],
      ["NVDA fell 12.4% now.", "What's behind?"],
      // Where core's fullest wording of a held coin is too wide, it says the next one.
      ["MSTR is down 12.4%.", "What next?"],
      ["$9,839 sits in cash.", "Put it to work"],
      ["Your wallet is empty.", "Get started"],
      ["You have $19,150.03.", "Look it over"],
      ["Bitcoin above $150K?", "14%, really?"],
    ] as const)
      expect(lineFits({ statement, action })).toBe(true);
  });

  it("refuses a line too wide for the row, however few its characters", () => {
    // 33 and 34 characters, no more than the widest it takes, but four capitals wide: about 275
    // and 279px on an iPhone.
    for (const wide of [
      { statement: "Your MSTR is down 12.4%.", action: "What next?" },
      { statement: "MSTR is down 12.4% today.", action: "What now?" },
    ]) {
      expect(lineWidth(wide)).toBeGreaterThan(LINE_WIDTH_PX);
      expect(lineFits(wide)).toBe(false);
    }
  });

  it("refuses a line with a blank in it, cut short or left to be filled in", () => {
    for (const statement of ["AI bubble burst by...?", "Anthropic IPO by __?", "Fed decision in…"])
      expect(lineFits({ statement, action: "Weigh it up" })).toBe(false);
  });
});

// A click sent a point's words at once while a tap put them in the box, so a desktop owner sent
// words they never read (2026-11-25 council). Every device now puts them in the box.
describe("picking a starting point", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(requestComposerFocus).mockClear();
  });

  it("puts its words in the new chat's box, to read and send, by mouse, key or touch alike", () => {
    const prompt = "Test a December cut at 66%: what would you do?";
    for (const coarse of [false, true]) {
      const fetch = vi.fn();
      vi.stubGlobal("fetch", fetch);
      vi.stubGlobal("matchMedia", () => ({ matches: coarse }));
      pickStartingPoint({ prompt });
      expect(requestComposerFocus).toHaveBeenLastCalledWith("new", prompt, true);
      expect(fetch).not.toHaveBeenCalled();
    }
    expect(requestComposerFocus).toHaveBeenCalledTimes(2);
  });
});

describe("where a starting point's claim came from", () => {
  const at = "2026-11-26T02:05:00.000Z";
  // As every time of day is written, in the zone the test runs in, whatever its locale: "2:05 am"
  // (a US runner's own format, "2:05 AM", failed CI on #34).
  const clock = clockTime(at);

  it("names the outside source and when it was read, before the owner sends it", () => {
    const market = { app: "polymarket", label: "Will the Fed cut in December?", link: null };
    expect(seenOn([market], at)).toBe(`Polymarket at ${clock}`);
    const prices = { app: "prices", label: "BTC on Hyperliquid", link: null };
    const money = { app: "auni", label: "Your money", link: "/app" };
    expect(seenOn([prices, money, market], at)).toBe(
      `BTC on Hyperliquid and Polymarket at ${clock}`,
    );
  });

  it("says nothing for a point about the owner's own money", () => {
    expect(seenOn([{ app: "auni", label: "Your cash", link: "/app" }], at)).toBeNull();
  });
});

// "New to Auni?" before a way in that says it all was one more thing to read before the owner's
// own take, and the way in was offered again once taken (2026-12-02 shell council).
describe("a starting point's words", () => {
  it("are its action alone when its message is just that action", () => {
    expect(saysItAll({ action: "Show me around", prompt: "Show me around" })).toBe(true);
    expect(
      saysItAll({ action: "Why?", prompt: "BTC is down 1.7% today. What's behind the move?" }),
    ).toBe(false);
    expect(
      saysItAll({
        action: "Start here",
        prompt:
          "I'm new to Auni. What can you do with my money, and what would a first take look like?",
      }),
    ).toBe(false);
  });
});

describe("a starting point already taken", () => {
  const around = { prompt: "Show me around" };
  const cash = { prompt: "I have $9,869 sitting in cash. What would you do with it?" };

  it("is one a chat began with, named by its words", () => {
    expect(taken(around, [{ title: "Show me around" }])).toBe(true);
    // Core cuts a long first message near 48 characters at a word, and ends it "...".
    expect(taken(cash, [{ title: "I have $9,869 sitting in cash. What would you..." }])).toBe(true);
  });

  it("is not one the owner changed before sending, or never sent", () => {
    expect(taken(around, [{ title: "Show me around, then sell" }])).toBe(false);
    expect(taken(cash, [{ title: "I have $9,869 sitting in savings..." }])).toBe(false);
    expect(taken(around, [{ title: "..." }])).toBe(false);
    expect(taken(around, [])).toBe(false);
  });
});
