import { describe, expect, it } from "vitest";

import { amountText } from "./activity-groups";

describe("amountText", () => {
  it("signs only money in or out, and a buy reads plain", () => {
    expect(amountText({ usd: "50.00", direction: "in", tone: "gain" })).toBe("+$50");
    expect(amountText({ usd: "5.26", direction: "out", tone: "loss" })).toBe("−$5.26");
    expect(amountText({ usd: "16.50", direction: null, tone: "neutral" })).toBe("$16.50");
  });
});
