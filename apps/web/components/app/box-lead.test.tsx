import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { AuniQuestion } from "@/lib/conversation";

import { BoxLead } from "./box-lead";
import { SEND_FAILURES, type ThreadFailure } from "./thread-failure";

vi.mock("@/components/app/composer", () => ({
  useComposerLead: () => ({ disabled: false, send: () => undefined }),
}));

const question = {
  id: "ask-1",
  question: "Which should I buy first?",
  options: [{ label: "Nvidia" }, { label: "Tesla" }],
  multiple: false,
} as unknown as AuniQuestion;

const draw = (failure: ThreadFailure | null, asked: AuniQuestion | null = question) =>
  renderToStaticMarkup(
    <BoxLead
      failure={failure}
      question={asked}
      onRetry={() => undefined}
      onCloseQuestion={() => undefined}
    />,
  );

// Answering Auni's question with words that never reached it took their bubble back, so the
// question was the chat's last word again and its picker took the box: nothing said the send
// failed, and the answer just went back into the box (Codex on #27, 2026-12-01). Hiding the
// question behind the failure instead left no way to pick again or close it.
describe("what the reply box leads with", () => {
  it("tells of an answer that didn't reach Auni, its question still there to answer", () => {
    const html = draw(SEND_FAILURES.unsent);
    expect(html).toContain("Didn&#x27;t reach Auni");
    expect(html).toContain("Which should I buy first?");
    expect(html).toContain("Tesla");
  });

  it("leads with the question alone when the box's words got there", () => {
    const html = draw(null);
    expect(html).not.toContain('role="alert"');
    expect(html).toContain("Which should I buy first?");
  });

  it("tells of words that may not have reached Auni with no question open", () => {
    expect(draw(SEND_FAILURES.unconfirmed, null)).toContain("May not have reached Auni");
  });
});
