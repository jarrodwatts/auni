import { describe, expect, it } from "vitest";

import type { Holding } from "@/lib/data/views";

import { takeValue } from "./use-takes";

const holding = (value: bigint, change: bigint | null, name = "BTC 3x long"): Holding => ({
  id: `h${value}`,
  name,
  detail: "Hyperliquid",
  logoUrl: null,
  value: { baseUnits: value.toString() } as Holding["value"],
  todayChangeBaseUnits: change === null ? null : change.toString(),
});

describe("takeValue", () => {
  it("adds up what a take holds, and how it moved today", () => {
    expect(takeValue([holding(2_000_000n, 50_000n), holding(1_000_000n, -20_000n)])).toMatchObject({
      value: 3_000_000n,
      change: 30_000n,
    });
  });

  it("says no change at all when one holding's day isn't known, rather than part of it", () => {
    expect(takeValue([holding(2_000_000n, 50_000n), holding(1_000_000n, null)])).toMatchObject({
      value: 3_000_000n,
      change: null,
    });
  });

  it("is no take when it holds nothing, and a take worth $0 while it still holds something", () => {
    expect(takeValue([])).toBeNull();
    expect(takeValue([holding(0n, 0n)])).toMatchObject({ value: 0n, change: 0n });
  });

  it("names what it holds largest first, so a row's mark leads with the biggest part", () => {
    const take = takeValue([holding(1_000_000n, 0n, "Tesla"), holding(2_000_000n, 0n, "Nvidia")]);
    expect(take?.holds.map(({ name }) => name)).toEqual(["Nvidia", "Tesla"]);
  });
});
