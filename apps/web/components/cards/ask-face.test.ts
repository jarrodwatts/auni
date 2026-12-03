import { describe, expect, it } from "vitest";

import { doneTitle } from "./ask-face";

// A finished money card reads in the past tense; a finished ask read as the command it was.
describe("doneTitle", () => {
  it("says a finished ask in the past tense", () => {
    // A routine saved is the routine, by name; its glyph says what it is.
    expect(doneTitle("Save a routine: Friday check")).toBe("Friday check");
    expect(doneTitle("Replace your routine: Friday check")).toBe("Updated Friday check");
    expect(doneTitle("Turn Elfa on")).toBe("Turned Elfa on");
    // Auto, as its control names it, short enough that a phone never cuts its budget.
    expect(doneTitle("Let this take trade on its own up to $500")).toBe("Auto, up to $500");
    // One recorded while a take was called a thread reads in today's words.
    expect(doneTitle("Let this thread trade on its own up to $500")).toBe("Auto, up to $500");
    expect(doneTitle("Let Peptides trade on its own up to $1,500")).toBe(
      "Peptides on Auto, up to $1,500",
    );
  });

  it("leaves one it has no past tense for to its own words", () => {
    expect(doneTitle("Your Solana key")).toBeNull();
  });
});
