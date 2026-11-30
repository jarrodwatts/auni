import { describe, expect, it } from "vitest";

import { budgetFrom, formatBudget, spendingLabel } from "./autonomy-picker";

// Auto lets money move without asking, up to its budget: the budget turned on is exactly the one
// the owner typed or picked, and anything that isn't a plain dollar amount turns nothing on.
describe("an Auto budget typed in the box", () => {
  it("goes to core as a plain dollar amount, however the owner wrote it", () => {
    expect(budgetFrom("500")).toBe("500");
    expect(budgetFrom("$1,000")).toBe("1000");
    expect(budgetFrom(" 12.50 ")).toBe("12.5");
    expect(budgetFrom("1000000")).toBe("1000000");
  });

  it("is nothing at all when it isn't one, so Turn on stays off", () => {
    for (const typed of ["", "0", "-5", "1e3", "5.005", "abc", "1000001", "1.2.3"])
      expect(budgetFrom(typed)).toBeNull();
  });

  it("is nothing when a comma or a space is anything but a thousands mark", () => {
    // "50,00" is fifty with a decimal comma: read as 5000, it turned on 100 times the budget.
    for (const typed of ["50,00", "12,50", "2,5", "1,0,0", "50 0", "1,00.5", ",500"])
      expect(budgetFrom(typed), typed).toBeNull();
    expect(budgetFrom("1,000.50")).toBe("1000.5");
    expect(budgetFrom("$ 12,345")).toBe("12345");
  });
});

describe("the Spending chip", () => {
  it("says Ask first, or Auto, with its budget under a new take's box", () => {
    expect(spendingLabel({ actMode: "ask_first", budgetUsd: "500" }, true)).toBe("Ask first");
    expect(spendingLabel({ actMode: "within_limits", budgetUsd: "500" })).toBe("Auto");
    expect(spendingLabel({ actMode: "within_limits", budgetUsd: "4000" }, true)).toBe(
      "Auto up to $4,000",
    );
    expect(formatBudget("12.5")).toBe("$12.50");
    expect(formatBudget("1300.00")).toBe("$1,300");
  });
});
