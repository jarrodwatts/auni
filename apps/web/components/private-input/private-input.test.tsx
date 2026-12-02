// @vitest-environment happy-dom
import type { PrivateFieldWire } from "@auni/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrivateInput } from "./private-input";

vi.mock("@/components/apps/app-mark", () => ({
  AppMark: ({ id }: { readonly id: string }) => <span data-mark={id} />,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ELFA: PrivateFieldWire = {
  id: "keys:elfa",
  label: "Elfa API key",
  goes: "Saved only on this computer.",
  app: "elfa",
  inputs: [{ name: "apiKey", label: "Elfa API key", placeholder: "Paste it", set: false }],
  link: "https://elfa.ai/keys",
  confirms: false,
  proof: false,
};

let host: HTMLDivElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

function draw(field: PrivateFieldWire) {
  host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <PrivateInput
        named
        headed
        field={field}
        words={{ check: "Check key", preview: "This key signs for", confirm: "Save" }}
        secondary={{ label: "Decline", onClick: () => undefined, under: true }}
        onDone={() => undefined}
      />,
    ),
  );
  return host;
}

function type(into: HTMLElement, value: string) {
  const input = into.querySelector("input")!;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const buttons = (into: HTMLElement) =>
  [...into.querySelectorAll("button")].map((button) => button.textContent?.trim());

// A docked key card was a field, a full-width Save slab under it that read as a second field,
// and Decline (2026-12-02 council, round 2). Its Save is the field's own end now.
describe("a lone key's field, its way out under it", () => {
  it("is one field ending on Paste, and Decline: no Save of its own until a key is in", () => {
    const card = draw(ELFA);
    expect(buttons(card)).toEqual(["Paste", "Decline"]);
  });

  it("ends on Save once something is in it, quiet until it looks like a key, then ink", () => {
    const card = draw(ELFA);
    type(card, "not a key");
    const save = () => [...card.querySelectorAll("button")].find((b) => b.textContent === "Save")!;
    expect(save().className).toContain("bg-paper");
    expect(card.querySelector("[data-mark]")).toBeNull();

    type(card, "elfa_0123456789abcdef0123");
    expect(save().className).toContain("bg-ink");
    // The app's logo and the tick come with it.
    expect(card.querySelector('[data-mark="elfa"]')).not.toBeNull();
    expect(card.textContent).toContain("Looks right");
    // In the field itself, and the only Save.
    expect(save().closest("label")).not.toBeNull();
    expect(buttons(card).filter((said) => said === "Save")).toHaveLength(1);
  });

  it("keeps the whole-width button for a field core checks first", () => {
    const card = draw({ ...ELFA, confirms: true });
    type(card, "0xabc");
    expect(buttons(card)).toContain("Check key");
    expect(card.querySelector("input")?.closest("label")?.textContent).not.toContain("Check key");
  });
});
