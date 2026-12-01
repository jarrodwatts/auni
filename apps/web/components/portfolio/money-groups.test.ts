import type { ActivityItemWire } from "@auni/shared";
import { describe, expect, it } from "vitest";

import type { Take } from "@/lib/data/takes";
import { usdc } from "@/lib/data/usdc";
import type { Holding } from "@/lib/data/views";

import { moneyView, splitDust, takeNames } from "./money-groups";

const holding = (id: string, dollars: number): Holding => ({
  id,
  name: id,
  detail: "",
  logoUrl: null,
  value: usdc(BigInt(dollars * 1_000_000)),
  todayChangeBaseUnits: null,
});

const item = (fields: Partial<ActivityItemWire>) =>
  ({ id: "x", kind: "move", amount: null, threadId: null, ...fields }) as ActivityItemWire;

describe("splitDust", () => {
  it("folds what is under 1% of all the money into the crumbs", () => {
    const { shown, dust } = splitDust(
      [holding("sol", 1201), holding("eth", 190), holding("pol", 3)],
      BigInt(19_000 * 1_000_000),
    );
    expect(shown.map(({ id }) => id)).toEqual(["sol", "eth"]);
    expect(dust.map(({ id }) => id)).toEqual(["pol"]);
  });

  it("never folds real money on a large account: a crumb is also under $25", () => {
    const { shown, dust } = splitDust(
      [holding("eth", 950), holding("pol", 3)],
      BigInt(100_000 * 1_000_000),
    );
    expect(shown.map(({ id }) => id)).toEqual(["eth"]);
    expect(dust.map(({ id }) => id)).toEqual(["pol"]);
  });

  it("keeps everything when there is no money to measure against", () => {
    expect(splitDust([holding("pol", 3)], 0n).dust).toEqual([]);
  });
});

describe("takeNames", () => {
  const take = (threadId: string, title: string, ...names: string[]) => ({
    threadId: threadId as Take["threadId"],
    title,
    holdings: names.map((name) => ({ ...holding(name, 10), change: null, savings: false })),
  });

  it("names a take of one thing by it, when that says it in fewer letters than the title", () => {
    const names = takeNames([
      take("btc", "I want to go long bitcoin", "BTC 3x long"),
      take("gold", "Gold", "Tether Gold"),
    ]);
    expect(names.get("btc")).toEqual({ name: "BTC 3x long", sub: null });
    // A short title stays, and what it holds goes under it.
    expect(names.get("gold")).toEqual({ name: "Gold", sub: "Tether Gold" });
  });

  it("keeps the title of a take of several things, the idea that ties them", () => {
    expect(takeNames([take("ai", "Double down on AI", "Nvidia", "Tesla")]).get("ai")).toEqual({
      name: "Double down on AI",
      sub: null,
    });
  });

  it("keeps the titles of two takes that would read the same", () => {
    const names = takeNames([
      take("a", "I want to go long bitcoin", "BTC 3x long"),
      take("b", "Another bitcoin long, smaller", "BTC 3x long"),
    ]);
    expect(names.get("a")?.name).toBe("I want to go long bitcoin");
    expect(names.get("b")).toEqual({ name: "Another bitcoin long, smaller", sub: "BTC 3x long" });
  });
});

describe("moneyView", () => {
  it("shows the first-use prompt only with no money and no past", () => {
    expect(moneyView(true, [])).toBe("first-use");
    expect(moneyView(false, [])).toBe("overview");
  });

  it("keeps the receipts in reach after the owner withdraws it all", () => {
    expect(moneyView(true, [item({ kind: "move" })])).toBe("overview");
  });

  it("waits to tell while the moves are still loading, and shows the page when they can't be read", () => {
    expect(moneyView(true, undefined)).toBe("waiting");
    expect(moneyView(true, null)).toBe("overview");
  });
});
