// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("@/components/personalization/use-me", () => ({
  useMe: () => ({ defaultModelSelection: null }),
  useUpdateMe: () => ({ mutate: () => undefined }),
}));
vi.mock("@/components/app/use-start-conversation", () => ({
  useStartConversation: () => ({ busy: false, error: null, start: () => undefined }),
}));
vi.mock("@/components/app/model-picker", () => ({ ModelPicker: () => null }));
vi.mock("@/components/app/autonomy-picker", async (original) => ({
  ...(await original<typeof import("./autonomy-picker")>()),
  AutonomyPicker: ({
    actMode,
    budgetUsd,
  }: {
    readonly actMode: string;
    readonly budgetUsd: string;
  }) => <p data-spending>{`${actMode} ${budgetUsd}`}</p>,
}));

import { startIdsFor } from "./start-ids";
import { WelcomeComposer } from "./welcome-composer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// After a reload, the box adopted its words and cleared what was kept of them before the new take
// read them, so the words came back on Ask first while a send would open the Auto chat the first
// try made (2026-12-01 codex review).
it("brings back what an unanswered start was sent with, beside its words", () => {
  startIdsFor("AI power demand keeps climbing", { actMode: "within_limits", budgetUsd: "500" });
  window.sessionStorage.setItem("auni:composer-draft:new", "AI power demand keeps climbing");
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<WelcomeComposer />));
  expect(host.querySelector("textarea")?.value).toBe("AI power demand keeps climbing");
  expect(host.querySelector("[data-spending]")?.textContent).toBe("within_limits 500");
  act(() => root.unmount());
});
