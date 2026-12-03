import { describe, expect, it } from "vitest";

import { budgetFrom, formatBudget, grants, spendingLabel, stepBudget } from "./autonomy-picker";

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

// The hold's pill says what it grants: Auto itself, or which way its budget moves.
describe("what the Spending sheet's hold grants", () => {
  it("names Auto when it is new, and the budget's way once Auto is on", () => {
    expect(grants(false, "500", "0")).toBe("turn on Auto");
    expect(grants(true, "5000", "4000")).toBe("raise from $4,000");
    expect(grants(true, "2500", "4000")).toBe("lower from $4,000");
    expect(grants(true, null, "4000")).toBe("set budget");
  });
});

// The budget is the one fact the owner carries from the hold that granted Auto (2026-12-02
// council): the chip says it, and nothing of a budget Ask first keeps for next time.
describe("the Spending chip", () => {
  it("says Ask first, or Auto and the budget it may spend", () => {
    expect(spendingLabel({ actMode: "ask_first", budgetUsd: "100" })).toBe("Ask first");
    expect(spendingLabel({ actMode: "within_limits", budgetUsd: "500" })).toBe("Auto $500");
    expect(spendingLabel({ actMode: "within_limits", budgetUsd: "4000.00" })).toBe("Auto $4,000");
    expect(formatBudget("12.5")).toBe("$12.50");
    expect(formatBudget("1300.00")).toBe("$1,300");
  });
});

// − and + walk round amounts, each about twice the last, from wherever the figure stands: a typed
// budget between two steps goes to the nearest step that way, and neither end goes past itself.
describe("the budget's − and +", () => {
  it("step to the next round amount either way", () => {
    expect(stepBudget(500, 1)).toBe(1_000);
    expect(stepBudget(500, -1)).toBe(250);
    expect(stepBudget(4_000, 1)).toBe(5_000);
    expect(stepBudget(4_000, -1)).toBe(2_500);
    expect(stepBudget(12.5, 1)).toBe(25);
    expect(stepBudget(12.5, -1)).toBe(10);
  });

  it("stop at either end", () => {
    expect(stepBudget(10, -1)).toBeNull();
    expect(stepBudget(1_000_000, 1)).toBeNull();
    expect(budgetFrom(String(stepBudget(500_000, 1)))).toBe("1000000");
  });
});
