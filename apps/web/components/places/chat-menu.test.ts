import { describe, expect, it } from "vitest";

import { quotedTitle } from "./chat-menu";

describe("a chat's name in a question about it", () => {
  it("is quoted whole when it fits", () => {
    expect(quotedTitle("Solana")).toBe("“Solana”");
    expect(quotedTitle("  Every Friday, tell me how the week went ")).toBe(
      "“Every Friday, tell me how the week went”",
    );
  });

  it("ends a long one on its last whole word, inside its quotes", () => {
    const quoted = quotedTitle(
      "I think the AI buildout has years to run. Can you run that for me with $3,000?",
    );
    expect(quoted).toBe("“I think the AI buildout has years to run…”");
    expect(quotedTitle("Tell me each Friday how my takes did, and what moved them")).toBe(
      "“Tell me each Friday how my takes did, and…”",
    );
  });

  it("cuts a name with no spaces at its limit", () => {
    expect(quotedTitle("x".repeat(60))).toBe(`“${"x".repeat(44)}…”`);
  });
});
