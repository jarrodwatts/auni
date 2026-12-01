import { expect, it } from "vitest";

import { titleEchoes } from "./title-echo";

// The bar said "What's the story with SOL this week?" over a bubble saying it again (council,
// 2026-12-02): a title that only repeats the first words waits while they show.
it("knows a title that only repeats the owner's first words, however they're punctuated", () => {
  expect(
    titleEchoes(
      "Every Friday, tell me how the week went",
      "Every Friday, tell me how the week went.",
    ),
  ).toBe(true);
  expect(
    titleEchoes("I want to go long bitcoin", "I want to go long bitcoin with a bit of leverage."),
  ).toBe(true);
  expect(titleEchoes("AI buildout", "I think the AI buildout has years to run.")).toBe(false);
  expect(titleEchoes("Solana", "I think Solana keeps taking share.")).toBe(false);
  expect(titleEchoes("", "Anything")).toBe(false);
});
