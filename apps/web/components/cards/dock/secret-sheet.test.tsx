// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SECRET } from "./fixtures.test-data";
import { SecretSheet } from "./secret-sheet";
import { isSecret, sheetOf } from "./sheet-model";

vi.mock("@/components/private-input/use-private-field", () => ({
  usePrivateField: () => ({
    kind: "ready",
    field: { id: "keys:elfa", confirms: false, link: "https://elfa.ai/keys" },
  }),
}));
// The field itself is the private input's, tested there: here, what the sheet hands it.
vi.mock("@/components/private-input/private-input", () => ({
  PrivateInput: (props: {
    readonly words: { readonly confirm: string };
    readonly secondary: { readonly label: string };
  }) => (
    <div data-field="">
      {props.secondary.label} {props.words.confirm}
    </div>
  ),
}));
vi.mock("@/components/auth/pair-again", () => ({ PairAgain: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const docked = (front = true, onDecline = () => undefined) => {
  if (!isSecret(SECRET)) throw new Error("not a secret");
  return (
    <SecretSheet
      card={SECRET}
      model={sheetOf(SECRET)}
      front={front}
      edge={0}
      docked={null}
      linked={false}
      onMotion={() => undefined}
      onDecline={onDecline}
      onSaved={() => undefined}
      onResize={() => undefined}
      onBringForward={() => undefined}
      onExpand={() => undefined}
    />
  );
};
const sheet = (front = true) => renderToStaticMarkup(docked(front));

// Auni's ask for a key sat in the thread in the old card frame, the mascot peeking over its edge
// (2026-12-01 review). It waits on the owner, so it is an ask on the dock's sheet.
describe("a secret's sheet", () => {
  it("is Auni's ask under the app's mark, its field, and Decline beside its one button", () => {
    const html = sheet();
    expect(html).toContain("Paste your Elfa key");
    expect(html).toContain("data-secret");
    expect(html).toMatch(/<div data-field="">Decline Save<\/div>/u);
    expect(html).not.toMatch(/mascot/iu);
  });

  it("has where to get a key in its head, and why for a screen reader", () => {
    const html = sheet();
    expect(html).toMatch(/Paste your Elfa key<\/span><a href="https:\/\/elfa\.ai\/keys"/u);
    const why = /aria-describedby="([^"]+)"/u.exec(html)?.[1];
    expect(html).toContain(`<p id="${why}" class="sr-only">I could show you`);
  });

  it("folds to its own head: the same logo and words, a whole pill", () => {
    const html = sheet();
    const heads = html.match(/<span class="min-w-0 flex-1 truncate">Paste your Elfa key<\/span>/gu);
    // Open, folded, and its row for when it waits behind another card: one head, three times.
    expect(heads).toHaveLength(3);
    expect(html).toMatch(/<button[^>]*class="[^"]*rounded-full bg-sheet[^"]*shadow-float/u);
  });

  it("can't be typed into from behind the front", () => {
    expect(sheet(false)).toMatch(/<section[^>]*inert=""/u);
  });
});

// Nothing in a secret's sheet opens any more (why is its reply's, where to get a key is in its
// head), so Escape is the sheet's own: it declines, once.
describe("Escape on a secret's sheet", () => {
  it("declines it, once", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const decline = vi.fn();
    act(() => root.render(docked(true, decline)));
    const escape = () =>
      act(() => {
        host
          .querySelector("section")!
          .dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
          );
      });
    escape();
    escape();
    expect(decline).toHaveBeenCalledTimes(1);
    act(() => root.unmount());
    host.remove();
  });
});

// Declined, a secret's sheet sinks; when core can't be told, the dock brings the same sheet back
// to the front, still waiting. It came back saying "Declining", and neither Decline nor Escape
// did anything (codex on #29, 2026-12-01).
describe("a secret's sheet back in front after a decline core never heard", () => {
  it("can be declined again", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const decline = vi.fn();
    act(() => root.render(docked(true, decline)));
    const escape = () =>
      act(() => {
        host
          .querySelector("section")!
          .dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
          );
      });
    escape();
    expect(decline).toHaveBeenCalledTimes(1);
    // It sinks behind the composer, then comes back in front.
    act(() => root.render(docked(false, decline)));
    act(() => root.render(docked(true, decline)));
    expect(host.textContent).not.toContain("Declining");
    escape();
    expect(decline).toHaveBeenCalledTimes(2);
    act(() => root.unmount());
    host.remove();
  });
});
