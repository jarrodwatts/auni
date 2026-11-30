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
      edge={false}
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

  it("keeps why, and where to get a key, one tap away", () => {
    const html = sheet();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/<div id="[^"]+" hidden=""[^>]*><p>I could show you/u);
    expect(html).toContain('href="https://elfa.ai/keys"');
  });

  it("can't be typed into from behind the front", () => {
    expect(sheet(false)).toMatch(/<section[^>]*inert=""/u);
  });
});

// Escape declined the sheet even while its details were open, where it should shut them: the
// innermost thing first (2026-12-01 review).
describe("Escape on a secret's sheet", () => {
  it("shuts open details first, and declines only once they are shut", () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const decline = vi.fn();
    act(() => root.render(docked(true, decline)));
    const face = host.querySelector<HTMLButtonElement>("[aria-expanded]")!;
    const escape = () =>
      act(() => {
        face.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
      });
    act(() => face.click());
    expect(face.getAttribute("aria-expanded")).toBe("true");
    escape();
    expect(face.getAttribute("aria-expanded")).toBe("false");
    expect(decline).not.toHaveBeenCalled();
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
