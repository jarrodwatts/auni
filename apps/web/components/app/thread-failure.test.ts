import { describe, expect, it } from "vitest";

import { dismissable, HISTORY_FAILURE, SEND_FAILURES } from "./thread-failure";

// A chat whose history couldn't be read had its notice put away, and with it its only Reload: the
// box stayed shut, and the pane was dead until the browser reloaded (2026-12-01 review).
describe("putting a failure's notice away", () => {
  it("never puts away the only way back into a chat that didn't load", () => {
    expect(dismissable(HISTORY_FAILURE)).toBe(false);
  });

  it("puts away a turn that stopped, which leaves the chat as it was", () => {
    expect(dismissable(SEND_FAILURES.turn)).toBe(true);
  });
});
