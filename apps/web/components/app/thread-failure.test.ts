import { describe, expect, it } from "vitest";

import { failurePlace, HISTORY_FAILURE, SEND_FAILURES } from "./thread-failure";

// A chat whose history couldn't be read had its notice put away, and with it its only Reload: the
// box stayed shut, and the pane was dead until the browser reloaded (2026-12-01 review). Its
// failure is the chat itself now, with nothing to put away.
describe("where a failure is told", () => {
  it("tells a chat that didn't load as the chat, its Reload always there", () => {
    expect(failurePlace(HISTORY_FAILURE)).toBe("chat");
  });

  it("tells each send's failure where it happened", () => {
    expect(failurePlace(SEND_FAILURES.unsent)).toBe("box");
    expect(failurePlace(SEND_FAILURES.unconfirmed)).toBe("bubble");
    expect(failurePlace(SEND_FAILURES.turn)).toBe("turn");
  });
});
