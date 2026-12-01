// @vitest-environment happy-dom
import type { CardWire } from "@auni/shared";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useAppWishes } from "./app-wishes";
import { FeedbackCard } from "./feedback-card";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wish = {
  id: "feedback-1",
  kind: "feedback",
  title: "Ask for a Kintsu app",
  updatedAt: "2026-11-11T12:00:00.000Z",
  feedback: {
    kind: "app",
    heading: "Ask for a Kintsu app",
    why: "An app would make this read better.",
    title: "App request: Kintsu",
    always: [],
    optional: [],
    search: "Kintsu",
  },
} as unknown as Extract<CardWire, { readonly kind: "feedback" }>;

/** A receipt as far as offers go: it names the offers it holds. */
function Receipt({ app }: { readonly app: string }) {
  const held = useAppWishes(app);
  return <p data-receipt="">{held.map((card) => card.feedback.heading).join(", ")}</p>;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const receipt = () => host.querySelector("[data-receipt]")?.textContent ?? null;

// "Ask for a Kintsu app" hung alone under the finished stake, a second task the owner didn't
// come for (council, 2026-12-02).
describe("an offer to ask for an app", () => {
  it("is drawn in the receipt of the move made without that app, not under it", () => {
    act(() =>
      root.render(
        <>
          <Receipt app="kintsu" />
          <FeedbackCard card={wish} />
        </>,
      ),
    );
    expect(receipt()).toBe("Ask for a Kintsu app");
    expect(host.textContent).toBe("Ask for a Kintsu app");
  });

  it("stands where core put it when no receipt on screen is about that app", () => {
    act(() =>
      root.render(
        <>
          <Receipt app="Lido" />
          <FeedbackCard card={wish} />
        </>,
      ),
    );
    expect(receipt()).toBe("");
    expect(host.querySelector("button")?.textContent).toBe("Ask for a Kintsu app");
  });
});
