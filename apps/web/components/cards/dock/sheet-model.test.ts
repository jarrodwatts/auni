import { describe, expect, it } from "vitest";

import {
  AUTONOMY,
  BUY,
  CLOSE,
  LOSS,
  MIXED,
  NEW_ADDRESS,
  PLAN,
  ROUTINE,
  SECRET,
  SELL,
  SEND,
  STAKE,
  STOPS,
} from "./fixtures.test-data";
import {
  captionOf,
  docksIn,
  isSecret,
  sheetOf,
  shortQuantity,
  subOf,
  verbsOf,
  type SheetModel,
} from "./sheet-model";

/**
 * The words a sheet says at rest: caption, hero, sub line, and its one warning (7.7). The hero's
 * "about" is drawn as a small "~", no word.
 */
function wordsAtRest(model: SheetModel): { readonly rest: number; readonly warning: number } {
  const count = (text: string | null | undefined) =>
    text ? text.split(/\s+/u).filter(Boolean).length : 0;
  const legs = model.legs.slice(0, 3).length;
  return {
    rest:
      count(model.caption) +
      1 +
      (legs > 0
        ? legs
        : model.scene.length > 0
          ? model.scene.reduce((sum, part) => sum + count(part.text), 0)
          : count(model.sub)) +
      4 /* Decline, Hold to buy */,
    warning: count(model.warning?.text),
  };
}

describe("a sheet says one thing big, and the rest in a tap", () => {
  it("draws a buy as Buy Nvidia, $250, about 1.43 NVDA, Hold to buy", () => {
    const sheet = sheetOf(BUY);
    expect(sheet.caption).toBe("Buy Nvidia");
    expect(sheet.hero).toEqual({ value: "$250", qualifier: null, money: true });
    expect(sheet.sub).toBe("about 1.43 NVDA");
    expect([sheet.verb, sheet.doing, sheet.done]).toEqual(["buy", "Buying", "Bought"]);
    expect(sheet.warning).toBeNull();
    expect(sheet.receipt).toEqual({ title: "Bought Nvidia", amount: "$250" });
    expect(sheet.aria).toBe("Buy Nvidia, $250, about 1.43 NVDA");
  });

  // A close's details said "You give: your 3x BTC long (0.01627 BTC) ($1,573.10)" over "You get:
  // about $573.34", which reads as giving $1,573 to get $573 (council r1). Core's line for a side
  // the face's own figure says, or the sheet at rest says, is said once, by those.
  it("keeps every term the tap agrees to in its details, each said once", () => {
    const rows = sheetOf(BUY).details.map((row) => `${row.label}: ${row.value}`);
    // The floor its dry run holds it to stays, the estimate the sub line says doesn't.
    expect(rows.slice(0, 2)).toEqual(["At least: 1.4154 NVDAx", "Costs: $0.25 price impact"]);
    expect(rows).toContain("Price: $174.69");
    // The estimate the sub line cuts ("about 1.43 NVDA") is said whole here, once, so the quote
    // itself is one tap away (codex on #34).
    expect(rows).toContain("You get, about: 1.4297 NVDA");
    expect(rows.filter((row) => row.includes("1.4297"))).toHaveLength(1);
    expect(rows.some((row) => row.startsWith("You give") || row.startsWith("You get:"))).toBe(
      false,
    );
  });

  // "Sell Yes" didn't show it sold half (council r1): a bet sold says its shares, as core's own
  // line does, under the money, as every sheet reads title, figure, line (council r4). Its market
  // alone as the title left the verb in the grey line, the one sheet whose title didn't say what
  // it does (2026-12-03 council): the verb leads, the market set apart, as its receipt says it.
  it("says what comes back from a sale as about, and a bet sold by its verb and market", () => {
    const sheet = sheetOf(SELL);
    expect(sheet.hero).toEqual({ value: "$191.68", qualifier: "about", money: true });
    expect(sheet.caption).toBe("Sell \u201cFed cut rates in December\u201d");
    expect(sheet.captionMarks).toHaveLength(1);
    expect(sheet.sub).toBe("310 Yes shares");
    expect(sheet.verb).toBe("sell");
    // The whole question is one tap away, first.
    expect(sheet.details[0]).toEqual({
      label: "Market",
      value: "Will the Fed cut rates in December?",
      prose: true,
    });
    // Its receipt row says it the same while it settles.
    expect(sheet.asked).toBe("Sell \u201cFed cut rates in December\u201d");
  });

  // A bet's sale read "about $191.68" and "310 shares", and its details said neither that it sells
  // up to 310 shares nor that the least it brings holds only if all of them sell, though the card
  // says the tap agrees to both (codex on #29).
  it("keeps each side's bound and the amount's own condition in the details", () => {
    const sale = sheetOf(SELL).details;
    expect(sale).toContainEqual(
      expect.objectContaining({ label: "You sell, up to", value: "310 shares" }),
    );
    expect(sale).toContainEqual(
      expect.objectContaining({
        label: "You get, at least",
        value: "$191.68 (at least, if all 310 sell)",
      }),
    );
  });

  // A close read "0.01627 BTC, 3x" under its money, the least useful fact on a close (council r1),
  // then two lines of words, "back to your Hyperliquid cash" and "+$73.47 gain" (council r2), then
  // the venue's mark beside "+$73.47", which read as the gain being what lands there (r3): its
  // line is what it made, alone, and where the cash lands is the first row of its details.
  // Where the cash lands was one tap away, so the owner couldn't see where $573.34 goes without
  // opening the details (move-sheet-2 r2): it ends the line under the money, by its place's mark.
  it("shows a close as what it made and where the money lands", () => {
    const sheet = sheetOf(CLOSE);
    expect(sheet.caption).toBe("Close 3x BTC long");
    expect(sheet.hero).toEqual({ value: "$573.34", qualifier: "about", money: true });
    expect(sheet.scene).toEqual([
      { text: "+$73.47", strong: true, tail: "gain" },
      { text: "exchange cash" },
    ]);
    expect(sheet.sub).toBeNull();
    // Said whole to a screen reader.
    expect(sheet.aria).toBe(
      "Close 3x BTC long, about $573.34, back to your exchange cash, +$73.47 gain",
    );
    expect([sheet.verb, sheet.done]).toEqual(["close", "Closed"]);
    // Opened: short rows, the money and where it lands said nowhere again, and no position's
    // worth beside it.
    expect(sheet.details.map((row) => `${row.label}: ${row.value}`)).toEqual([
      "Size: 0.01627 BTC",
      "Worst price: $95,720",
      "Stop-loss, take-profit: Cancel on close",
      // A close can fill only part of its size: the estimate keeps what it holds on (codex #34).
      "Amount: $573.34 back, if it all closes",
    ]);
    expect(sheet.context).toBeNull();
    // Hyperliquid's own cash is drawn by its own mark.
    const venueCash = sheetOf({
      ...CLOSE,
      venue: "hyperliquid",
      lines: CLOSE.lines.map((line) =>
        line.label === "You get"
          ? { ...line, value: "about $573.34 in your Hyperliquid cash" }
          : line,
      ),
    });
    expect(venueCash.scene[1]).toEqual({
      mark: { kind: "integration", integration: "hyperliquid" },
      text: "cash",
    });
  });

  // The stake read "Stake 60 MON with Kintsu", "$24.30", "60 sMON in simulation": no mark, 60
  // three times, and an engine's word on its face (council r1); then a tick before "60 sMON",
  // which read as done on a move not yet made (council r2).
  it("draws a stake no app covers as what goes where, checked by running it", () => {
    const sheet = sheetOf(STAKE);
    const mon = {
      kind: "image",
      src: "/brand/tokens/mon.png",
      fallback: { kind: "initials", name: "MON" },
    } as const;
    const kintsu = { kind: "initials", name: "Kintsu" } as const;
    expect(sheet.marks).toEqual([mon, kintsu]);
    expect(sheet.caption).toBe("Stake with Kintsu");
    expect(sheet.scene).toEqual([
      { mark: mon, text: "60 MON" },
      { mark: kintsu, text: "60 sMON" },
    ]);
    // The scene draws both marks, so the caption wears neither.
    expect(sheet.captionMarks).toEqual([]);
    expect(sheet.seen).toBe(true);
    // Nothing vouches for it but its simulation: still flagged, for a screen reader too.
    expect(sheet.warning).toEqual({ icon: "shield", text: "Observed in simulation" });
    expect(sheet.aria).toContain("Observed in simulation");
    const rows = sheet.details.map((row) => `${row.label}: ${row.value}`);
    expect(rows).toContain("You send: 60 MON");
    expect(rows).toContain(
      "Observed in simulation: No app for Kintsu yet, so Auni simulated it to show what it does.",
    );
    expect(rows.filter((row) => row.includes("60 sMON"))).toEqual([]);
    expect(sheet.details.find((row) => row.label === "Contract")?.address).toBe(true);
  });

  it("makes a move with no money about its one figure", () => {
    const sheet = sheetOf(STOPS);
    expect(sheet.hero).toEqual({ value: "$3,050.00", qualifier: null, money: true });
    expect(sheet.sub).toBe("Take-profit");
    expect(sheet.receipt.amount).toBeNull();
    // A resting order it leaves is in its details, a lasting permission would be at rest.
    expect(sheet.warning).toBeNull();
    expect(sheet.details.some((row) => row.label === "Leaves an order")).toBe(true);
  });

  it("says a send's network at rest, and that a first one checks it's you", () => {
    const sheet = sheetOf(SEND, NEW_ADDRESS);
    expect(sheet.sub).toBe("USDC on Base");
    expect(sheet.details[0]).toEqual({ label: "To", value: NEW_ADDRESS.address, address: true });
    // Its one warning at rest is the network's question (below): that it's new is said here.
    expect(sheet.details).toContainEqual(expect.objectContaining({ label: "Proof" }));
    expect(sheet.takesProof).toBe(true);
    expect(sheet.verb).toBe("withdraw");
  });

  // Before the money sheet, a withdrawal from chat went through Withdraw's review, which asked
  // whether the exchange takes USDC on that network; the sheet only named the network, though
  // money sent on one the other side doesn't take is lost (codex on #29).
  it("asks at rest, as Withdraw does, whether the other side takes it on that network", () => {
    expect(sheetOf(SEND, NEW_ADDRESS).warning).toEqual({
      icon: "network",
      text: "Your exchange must take USDC on Base.",
    });
    expect(sheetOf(SEND, { ...NEW_ADDRESS, destination: "wallet" }).warning?.text).toBe(
      "That wallet must take USDC on Base.",
    );
    // A send to an address nothing names: whatever is there.
    const send = sheetOf({ ...LOSS, card: { ...LOSS.card, warning: null } });
    expect(send.warning).toEqual({
      icon: "network",
      text: "That address must take USDC on Monad.",
    });
    // An address planted to look like one used before, or money lost for good, says that instead.
    expect(sheetOf(SEND, { ...NEW_ADDRESS, lookalike: "0x7a3F00009c2E" }).warning?.icon).toBe(
      "alert",
    );
    expect(sheetOf(LOSS).warning?.text).toBe("Lost for good");
    // Money moving within the owner's own wallets asks nothing.
    expect(sheetOf(BUY).warning).toBeNull();
  });

  // A send showed only "Send to 0x97C5…0b91" at rest, the whole address a tap away: an address
  // planted to share its first and last characters passes that (2026-12-01 review, P1).
  it("shows the whole address money leaves to at rest, and none for the owner's own wallet", () => {
    expect(sheetOf(LOSS).to).toEqual(["0x000000000000000000000000000000000000dEaD"]);
    expect(sheetOf(SEND, NEW_ADDRESS).to).toEqual([NEW_ADDRESS.address]);
    const two = {
      ...LOSS,
      lines: [
        LOSS.lines[0]!,
        {
          label: "To",
          value:
            "0x000000000000000000000000000000000000dEaD and 0x7a3F9c2E41b8D05a6e17c3A982F4b1D6e3709c2E",
        },
      ],
    };
    expect(sheetOf(two).to).toEqual([
      "0x000000000000000000000000000000000000dEaD",
      "0x7a3F9c2E41b8D05a6e17c3A982F4b1D6e3709c2E",
    ]);
    for (const into of [BUY, SELL, CLOSE, STAKE, PLAN, AUTONOMY])
      expect(sheetOf(into).to, into.id).toEqual([]);
  });

  // Moved between networks, a withdrawal lands less the bridge's fee: the old review said what
  // arrives, and the sheet said only the fee (codex on #30, 2026-12-01).
  it("says what lands of a withdrawal moved between networks", () => {
    const bridged = { ...SEND, details: { fee: "$0.07", landsUsd: "499.93" } };
    expect(sheetOf(bridged, NEW_ADDRESS).details).toContainEqual({
      label: "Lands",
      value: "About $499.93",
    });
    expect(sheetOf(SEND, NEW_ADDRESS).details.some(({ label }) => label === "Lands")).toBe(false);
  });

  // A bridge's card drew both networks; its sheet named only where it lands, so the owner
  // couldn't check which network's money it spends (codex on #29, 2026-12-01).
  it("says both networks of a move between them", () => {
    const bridge = {
      ...BUY,
      card: {
        ...BUY.card,
        title: "Move $29 to Arbitrum",
        figures: [],
        scene: { kind: "route", from: "Monad", sends: "$29 of USDC", to: "Arbitrum" },
      },
    } as typeof BUY;
    expect(sheetOf(bridge).details).toContainEqual({ label: "Route", value: "Monad to Arbitrum" });
  });

  it("puts a lookalike address ahead of everything", () => {
    const sheet = sheetOf(SEND, { ...NEW_ADDRESS, lookalike: "0x7a3F…9c2F" });
    expect(sheet.warning?.icon).toBe("alert");
    expect(sheet.details[0]).toMatchObject({ label: "Careful", strong: true });
  });

  it("draws a plan as one sheet: the legs by name, one total, each leg's money", () => {
    const sheet = sheetOf(PLAN);
    expect(sheet.caption).toBe("Buy Nvidia and Tesla");
    expect(sheet.hero.value).toBe("$2,700");
    expect(sheet.legs.map((leg) => [leg.name, leg.amount])).toEqual([
      ["Nvidia", "$1,800"],
      ["Tesla", "$900"],
    ]);
    // Each pick's mark shows once, beside its money in the split, not again by the caption.
    expect(sheet.captionMarks).toEqual([]);
    expect(sheet.marks).toHaveLength(2);
    expect(sheet.receipt).toEqual({ title: "Bought Nvidia and Tesla", amount: "$2,700" });
    expect(sheet.details.map((row) => row.label)).toEqual(["Nvidia", "Tesla", "Price impact"]);
  });

  // A plan that sells Tesla and buys Nvidia once read "Sell Tesla and Nvidia", with Hold to sell,
  // and allowing it bought Nvidia (2026-12-01 review, P0).
  it("says one verb for a plan only when every leg does that", () => {
    const sheet = sheetOf(MIXED);
    expect(sheet.caption).toBe("Rotate Tesla into Nvidia");
    expect([sheet.verb, sheet.doing, sheet.done]).toEqual(["allow", "Working", "Done"]);
    expect(sheet.legs.map((leg) => [leg.verb, leg.name, leg.amount])).toEqual([
      ["Sell", "Tesla", "+$500"],
      ["Buy", "Nvidia", "$500"],
    ]);
    expect(sheet.details.filter((row) => row.mark).map((row) => [row.label, row.value])).toEqual([
      ["Sell Tesla", "+$500, 2 TSLA"],
      ["Buy Nvidia", "$500, about 2 shares"],
    ]);
    expect(sheet.aria).toContain("Sell Tesla +$500, Buy Nvidia $500");
    expect(sheet.receipt.title).toBe("Rotate Tesla into Nvidia");
    // Two sales are one verb again.
    const sales = sheetOf({
      ...MIXED,
      legs: [MIXED.legs[0]!, { ...MIXED.legs[0]!, actionReference: "leg-3", name: "Apple" }],
    } as typeof MIXED);
    expect([sales.caption, sales.verb]).toEqual(["Sell Tesla and Apple", "sell"]);
  });

  // A bet leg with no name of its own is called by its face, "Buy Yes", and core gives it no logo
  // name: two Yes bets on different markets read the same, details and all (codex on #29).
  it("names each bet's market in a plan's details", () => {
    const bet = (question: string, reference: string) => ({
      ...PLAN.legs[0]!,
      actionReference: reference,
      tool: "polymarket_order",
      venue: "polymarket",
      logoName: null,
      name: undefined,
      card: {
        ...PLAN.legs[0]!.card,
        title: "Buy Yes",
        pick: { name: question, tag: "Yes" },
      },
    });
    const sheet = sheetOf({
      ...PLAN,
      legs: [
        bet("Will the Fed cut rates in December?", "leg-1"),
        bet("Will Bitcoin reach $150k in 2026?", "leg-2"),
      ],
    } as typeof PLAN);
    const said = sheet.details.map((row) => row.value);
    expect(said).toContain("Will the Fed cut rates in December?");
    expect(said).toContain("Will Bitcoin reach $150k in 2026?");
  });

  it("keeps each plan leg's own terms in the details, the least a sale may bring back too", () => {
    const rows = sheetOf(MIXED).details.map((row) => `${row.label}: ${row.value}`);
    expect(rows).toContain("You get, at least: $352.80");
    expect(rows.indexOf("You get, at least: $352.80")).toBeGreaterThan(
      rows.indexOf("Sell Tesla: +$500, 2 TSLA"),
    );
  });

  // A plan that sold a fractional position said "12.3 TSLA" in its leg row and counted both sides
  // as said, so the exact quantity the owner was allowing showed nowhere (codex on #34).
  it("says exactly what a plan leg gives in the details, never cut", () => {
    const sell = MIXED.legs[0]!;
    const fractional = {
      ...MIXED,
      legs: [
        {
          ...sell,
          lines: [
            { label: "You give", value: "12.34567 TSLA" },
            { label: "You get", value: "at least $352.80" },
          ],
          card: {
            ...sell.card,
            figures: [
              { role: "pays", label: "You sell", value: "12.34567 TSLA" },
              { role: "gets", label: "You get, at least", value: "$352.80" },
            ],
          },
        },
        MIXED.legs[1]!,
      ],
    } as typeof MIXED;
    const said = sheetOf(fractional).details.map((row) => `${row.label}: ${row.value}`);
    expect(said.some((row) => row.includes("12.34567 TSLA"))).toBe(true);
  });

  // The same on a single sheet: what it gives, cut at rest, is said whole in the details.
  it("says exactly what a single move gives when the sheet at rest cuts it", () => {
    const fractional = {
      ...SELL,
      card: {
        ...SELL.card,
        pick: null,
        figures: [{ role: "pays", label: "You sell", value: "12.34567 TSLA" }],
      },
      lines: [{ label: "You give", value: "12.34567 TSLA" }],
    } as unknown as typeof SELL;
    const sheet = sheetOf(fractional);
    const said = [sheet.sub ?? "", ...sheet.details.map((row) => row.value)].join(" | ");
    expect(said).toContain("12.34567 TSLA");
  });

  // A bet leg's worst price per share, which its order is held to, was on its own card but not in
  // the plan's details: the owner held to allow without seeing it (codex on #29, 2026-12-01).
  it("keeps each plan leg's own limits in the details, a bet's worst price too", () => {
    const limited = {
      ...PLAN.legs[0]!,
      card: {
        ...PLAN.legs[0]!.card,
        figures: [
          ...PLAN.legs[0]!.card.figures,
          { label: "Price, at most", value: "64¢" },
          { label: "Price impact", value: "$1.05" },
        ],
      },
      lines: [{ label: "Costs", value: "$1.05 price impact" }],
    };
    const rows = sheetOf({ ...PLAN, legs: [limited, PLAN.legs[1]!] } as typeof PLAN).details.map(
      (row) => `${row.label}: ${row.value}`,
    );
    expect(rows).toContain("Price, at most: 64¢");
    // Said once: its line already says the impact.
    expect(rows.filter((row) => row.includes("$1.05"))).toEqual(["Costs: $1.05 price impact"]);
  });

  it("captions a send by where it goes, and says what leaves on which network", () => {
    const sheet = sheetOf(LOSS);
    expect(sheet.caption).toBe("Send to 0x0000…dEaD");
    expect(sheet.sub).toBe("USDC on Monad");
    const two = sheetOf({
      ...LOSS,
      lines: [{ label: "You send", value: "2.5 USDC ($2.50), 1 MON ($0.40)" }, LOSS.lines[1]!],
    });
    expect(two.sub).toBe("USDC, MON on Monad");
  });

  it("says a loss for good in three words at rest, and whole in the details", () => {
    const sheet = sheetOf(LOSS);
    expect(sheet.warning).toEqual({ icon: "alert", text: "Lost for good" });
    expect(sheet.details.find((row) => row.label === "Warning")?.value).toBe(LOSS.card.warning);
  });

  it("draws an address in core's lines to be checked, and says a figure once", () => {
    const sheet = sheetOf(LOSS);
    expect(sheet.details.find((row) => row.label === "To")).toMatchObject({ address: true });
    // "Costs: $0.25 price impact" already says it.
    expect(
      sheetOf(BUY).details.filter((row) => /price impact/iu.test(`${row.label} ${row.value}`)),
    ).toHaveLength(1);
  });

  it("holds an ask that lets money move unasked, and taps any other", () => {
    const auto = sheetOf(AUTONOMY);
    expect(auto.commit).toBe("hold");
    expect(auto.caption).toBe("Auto for this take");
    expect(auto.context).toBe("Let this take trade on its own up to $4,000");
    expect(auto.hero).toEqual({ value: "$4,000", qualifier: null, money: true });
    const routine = sheetOf(ROUTINE);
    expect(routine.commit).toBe("tap");
    expect(routine.caption).toBe("Save a routine");
    expect(routine.hero).toEqual({ value: "Friday check", qualifier: null, money: false });
    expect(routine.tapLabel).toBe("Save Friday check");
  });

  it("says at most 12 words at rest, plus 3 for its one warning (direction.md 7.7)", () => {
    // Two say more by what they are: a bet sold names its shares and its market, and money coming
    // back where it lands and what it made, as the Halo board's close does.
    for (const sheet of [sheetOf(SELL), sheetOf(CLOSE)])
      expect(wordsAtRest(sheet).rest, sheet.caption).toBeLessThanOrEqual(16);
    for (const sheet of [
      sheetOf(BUY),
      sheetOf(STAKE),
      sheetOf(LOSS),
      sheetOf(MIXED),
      sheetOf(STOPS),
      sheetOf(SEND, NEW_ADDRESS),
      sheetOf(PLAN),
      sheetOf(AUTONOMY),
    ]) {
      const { rest, warning } = wordsAtRest(sheet);
      expect(rest, sheet.caption).toBeLessThanOrEqual(12);
      // Withdraw's question is ten words, and no shorter on the sheet than in Withdraw.
      expect(warning, sheet.caption).toBeLessThanOrEqual(
        sheet.warning?.icon === "network" ? 10 : 3,
      );
    }
    expect(wordsAtRest(sheetOf(BUY)).rest).toBeLessThanOrEqual(10);
  });

  it("never writes a middle dot or an em dash into what a sheet says", () => {
    for (const sheet of [sheetOf(BUY), sheetOf(SELL), sheetOf(PLAN), sheetOf(SEND, NEW_ADDRESS)])
      expect(JSON.stringify(sheet)).not.toMatch(/[·—]/u);
  });
});

describe("the words a sheet is made of", () => {
  it("takes the amount out of a caption, wherever the face put it", () => {
    expect(captionOf("Buy Nvidia for {amount}")).toBe("Buy Nvidia");
    expect(captionOf("Save {amount} in savings")).toBe("Save in savings");
    expect(captionOf("Short ETH at 2x")).toBe("Short ETH at 2x");
  });

  it("knows each verb's two tenses, and says Working for one it doesn't", () => {
    expect(verbsOf("Stake 60 MON")).toEqual({ verb: "stake", doing: "Staking", done: "Staked" });
    expect(verbsOf("Short ETH")).toEqual({ verb: "short", doing: "Opening", done: "Opened" });
    expect(verbsOf("Frobnicate it")).toEqual({ verb: "allow", doing: "Working", done: "Done" });
  });

  it("says the other side, and nothing for a face with none", () => {
    expect(subOf([], "$5", "in")).toBeNull();
    expect(
      subOf(
        [
          { role: "pays", label: "You put in", value: "{amount}" },
          { role: "gets", label: "You open, about", value: "a $800 position" },
        ],
        "$400",
        "in",
      ),
    ).toBe("about a $800 position");
    // A swap of one coin for another: money going in names what it gets, coming back what it gives.
    const swap = [
      { role: "pays" as const, label: "You pay", value: "0.5 SOL" },
      { role: "gets" as const, label: "You get, about", value: "1,234,567.891 BONK" },
    ];
    expect(subOf(swap, "$80", "in")).toBe("about 1,234,568 BONK");
    expect(subOf(swap, "$80", "back")).toBe("0.5 SOL");
  });

  // direction.md 5: the sub line is the other side in its own unit, "about 8.28 NVDA", never
  // the card's whole "about 8.2763 shares"; the exact figure is in the details. One short enough
  // to read whole reads exactly, so the details never give it a second way (Halo audit #31).
  it("says a quantity whole up to four figures, past that to three, whole from 100 up", () => {
    expect(shortQuantity("8.2763 NVDA")).toBe("8.28 NVDA");
    expect(shortQuantity("10.2935 NVDA")).toBe("10.3 NVDA");
    expect(shortQuantity("0.01627 BTC, 3x")).toBe("0.01627 BTC, 3x");
    expect(shortQuantity("0.000012345 ETH")).toBe("0.0000123 ETH");
    expect(shortQuantity("310 shares")).toBe("310 shares");
    expect(shortQuantity("1,234.5678 USDC")).toBe("1,235 USDC");
    expect(shortQuantity("60 MON")).toBe("60 MON");
    expect(shortQuantity("a $800 position")).toBe("a $800 position");
  });

  // A secret waits on the owner as any ask does, so it docks on its own sheet: the private field
  // it is typed into (direction.md 5, "Asks use the same sheet").
  it("docks moves, plans, asks, and a secret that names its field", () => {
    expect(docksIn(BUY)).toBe(true);
    expect(docksIn(PLAN)).toBe(true);
    expect(docksIn(AUTONOMY)).toBe(true);
    expect(docksIn(SECRET)).toBe(true);
    expect(isSecret(SECRET)).toBe(true);
    expect(isSecret(AUTONOMY)).toBe(false);
    // One that names no field has nothing to type into.
    expect(docksIn({ ...SECRET, field: undefined } as typeof SECRET)).toBe(false);
  });

  it("captions a secret by Auni's ask, the app's mark, and the key as its one thing", () => {
    const sheet = sheetOf(SECRET);
    expect(sheet.caption).toBe("Paste your Elfa key");
    expect(sheet.marks).toEqual([{ kind: "app", app: "elfa", name: "Elfa" }]);
    expect(sheet.hero).toEqual({ value: "Elfa key", qualifier: null, money: false });
    expect(sheet.context).toBe("I could show you the week's stories pinned to the price.");
    expect(sheet.receipt).toEqual({ title: "Saved your Elfa key", amount: null });
  });
});
