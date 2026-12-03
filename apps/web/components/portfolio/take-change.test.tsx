import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { TakeChange } from "./take-change";

const text = (cents: bigint, percent = 0.4) =>
  renderToStaticMarkup(<TakeChange change={{ amount: cents * 10_000n, percent }} />).replace(
    /<[^>]+>/g,
    "",
  );

// An opened take says what it made in one place, under its worth, as a figure: signed once, and
// since when, as it sits under a chart of a chosen period (council, 2026-12-02).
it("says what a take made, signed, since it bought", () => {
  expect(text(23230n, 8.6)).toBe("+$232.30 since you bought");
  expect(text(-270n, -0.1)).toBe("−$2.70 since you bought");
});
