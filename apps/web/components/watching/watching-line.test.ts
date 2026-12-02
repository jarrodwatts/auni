import { describe, expect, it } from "vitest";

import { shortSchedule } from "./watching-line";

describe("a routine's time at a glance", () => {
  it("says the day and the time, short", () => {
    expect(shortSchedule("Every Friday at 5:00 pm")).toBe("Fri 5 pm");
    expect(shortSchedule("Every Monday at 9:30 am")).toBe("Mon 9:30 am");
    expect(shortSchedule("Every day at 8:00 am")).toBe("Daily 8 am");
    expect(shortSchedule("Every weekday at 7:15 am")).toBe("Weekdays 7:15 am");
    expect(shortSchedule("Saturdays at 10 am")).toBe("Sat 10 am");
  });

  it("says nothing it can't read", () => {
    expect(shortSchedule("When the market opens")).toBeNull();
  });
});
