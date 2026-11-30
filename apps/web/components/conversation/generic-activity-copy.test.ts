import { describe, expect, it } from "vitest";

import { toolAppId, toolInputDetail, toolStepStatus } from "./generic-activity-copy";

describe("toolStepStatus", () => {
  it("marks a step done once its output is in, and failed when it was turned down", () => {
    expect(toolStepStatus("output-available", true)).toBe("done");
    expect(toolStepStatus("output-available", false)).toBe("done");
    expect(toolStepStatus("output-denied", true)).toBe("failed");
  });

  it("marks a step under way only while its turn still runs", () => {
    expect(toolStepStatus("input-streaming", true)).toBe("now");
    expect(toolStepStatus("input-available", true)).toBe("now");
    // Stopped before it finished: no mark, rather than one that turns forever.
    expect(toolStepStatus("input-available", false)).toBeNull();
  });
});

describe("toolAppId", () => {
  it("resolves app-owned tools to their app id and returns null for core tools", () => {
    expect(toolAppId("aave_supply")).toBe("aave");
    expect(toolAppId("hyperliquid_markets")).toBe("hyperliquid");
    expect(toolAppId("get_portfolio")).toBeNull();
    expect(toolAppId("WebSearch")).toBeNull();
  });
});

describe("toolInputDetail", () => {
  it("reads what a step worked on from its input", () => {
    expect(toolInputDetail("WebSearch", { query: "  solana news " })).toBe("solana news");
    expect(toolInputDetail("WebFetch", { url: "https://oanda.com/rates" })).toBe(
      "https://oanda.com/rates",
    );
  });

  it("says nothing for a tool it doesn't read, or an input it can't", () => {
    expect(toolInputDetail("get_portfolio", { query: "x" })).toBeNull();
    expect(toolInputDetail("WebSearch", ["solana"])).toBeNull();
    expect(toolInputDetail("WebSearch", { query: " " })).toBeNull();
  });
});
