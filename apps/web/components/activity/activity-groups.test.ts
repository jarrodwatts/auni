import type { ActivityItemWire } from "@auni/shared";
import { describe, expect, it } from "vitest";

import { amountText, isResult } from "./activity-groups";

describe("amountText", () => {
  it("signs only money in or out, and a buy reads plain", () => {
    expect(amountText({ usd: "50.00", direction: "in", tone: "gain" })).toBe("+$50");
    expect(amountText({ usd: "5.26", direction: "out", tone: "loss" })).toBe("−$5.26");
    expect(amountText({ usd: "16.50", direction: null, tone: "neutral" })).toBe("$16.50");
  });
});

describe("isResult", () => {
  const item = (fields: Record<string, unknown>) => fields as unknown as ActivityItemWire;
  const amount = (usd: string, direction: "in" | "out" | null, tone: string) => ({
    usd,
    direction,
    tone,
  });

  it("knows what a close locked in from money a move moved", () => {
    expect(isResult(item({ kind: "move", amount: amount("76.51", "out", "loss") }))).toBe(true);
    expect(isResult(item({ kind: "move", amount: amount("29.53", "in", "gain") }))).toBe(true);
    // A close that made nothing; no move moves $0.00.
    expect(isResult(item({ kind: "move", amount: amount("0.00", null, "neutral") }))).toBe(true);
    expect(isResult(item({ kind: "move", amount: amount("30.00", null, "neutral") }))).toBe(false);
    expect(isResult(item({ kind: "move", amount: amount("40.00", "out", "neutral") }))).toBe(false);
    expect(isResult(item({ kind: "move", amount: null }))).toBe(false);
  });

  it("reads a venue's own trade as its result, and a payout or an arrival as money in", () => {
    const fill = { kind: "outside", decision: true, amount: amount("4.10", "out", "loss") };
    const payout = { kind: "outside", decision: false, amount: amount("12.00", "in", "gain") };
    const arrival = { kind: "arrival", amount: amount("50.00", "in", "gain") };
    expect(isResult(item(fill))).toBe(true);
    expect(isResult(item(payout))).toBe(false);
    expect(isResult(item(arrival))).toBe(false);
  });
});
