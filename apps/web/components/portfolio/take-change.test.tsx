import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { TakeChange } from "./take-change";

const text = (cents: bigint, savings = false, percent = 0.4) =>
  renderToStaticMarkup(
    <TakeChange change={{ amount: cents * 10_000n, percent }} savings={savings} />,
  ).replace(/<[^>]+>/g, "");

// Every opened take says what it made in one place, under its worth, as a figure.
it("says what a take made, signed, over what went in", () => {
  expect(text(1502n)).toBe("+$15.02 (0.4%) since entry");
  expect(text(-7651n, false, -2.1)).toBe("−$76.51 (2.1%) since entry");
});

// A savings take read "$0 (0.0%)" in grey, as if it had lost its chance to earn (2026-11-25),
// then "No interest yet", a sentence where a figure belongs, then "$0 earned", a zero where the
// owner looks for a result (councils, 2026-12-02).
it("says what savings earned once they have, and nothing before", () => {
  expect(text(1502n, true)).toBe("+$15.02 earned");
  expect(text(1n, true)).toBe("+$0.01 earned");
  expect(text(0n, true)).toBe("");
});
