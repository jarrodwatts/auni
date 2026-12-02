// @vitest-environment happy-dom
import type { BrainsWire } from "@auni/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/data/brains", () => ({ useBrainAsk: () => () => Promise.resolve() }));
vi.mock("@/components/integrations/integration-mark", () => ({
  hasMark: () => false,
  IntegrationMark: () => null,
}));

import { PickYourAi } from "./pick-your-ai";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Item = BrainsWire["rows"][number];

const signedOut = (id: string, name: string, task: Item["task"] = null): Item => ({
  row: { id, name, state: "signed-out", fix: "sign in" },
  task,
  canInstall: false,
  canSignIn: true,
});
const notInstalled = (id: string, name: string): Item => ({
  row: { id, name, state: "not-installed", fix: "install it" },
  task: null,
  canInstall: true,
  canSignIn: false,
});

let unmount = () => {};
afterEach(() => unmount());

function draw(rows: readonly Item[]) {
  const host = document.createElement("div");
  const root = createRoot(host);
  const brains: BrainsWire = { rows: [...rows], blocked: null, machine: "this computer" };
  act(() => root.render(<PickYourAi brains={brains} machine="this computer" />));
  unmount = () => act(() => root.unmount());
  return {
    title: host.querySelector("h1")?.textContent,
    buttons: [...host.querySelectorAll("button")].map(
      (button) => button.getAttribute("aria-label") ?? button.textContent?.trim(),
    ),
    links: [...host.querySelectorAll("a")].map((link) => link.textContent?.trim()),
  };
}

// One AI offered as a choice ("Connect your AI") added a screen before its sign-in, and promised a
// pick that wasn't there; "Sign in to Codex" over "Sign in" said it twice (2026-12-02 council).
// Once begun, the step is named for what the code under it is for: the AI's name alone over a
// code said nothing of it (2026-12-02 council, round 2).
it("is the one AI's sign-in from the start, then the step its code is for", () => {
  const before = draw([signedOut("codex", "Codex")]);
  expect(before.title).toBe("Codex");
  expect(before.buttons).toEqual(["Sign in"]);

  const during = draw([
    signedOut("codex", "Codex", {
      kind: "signing-in",
      view: { kind: "code", url: "https://example.com/device", code: "AB12-CD34" },
    }),
  ]);
  expect(during.title).toBe("Sign in to Codex");
  expect(during.buttons).toContain("Copy the code AB12-CD34");
  // The page's pill takes the code on its way, and says so (2026-12-02 council).
  expect(during.links).toEqual(["Copy code and open sign-in"]);
});

it("offers several AIs as a pill each, saying what each does", () => {
  const { title, buttons } = draw([
    signedOut("claude-code", "Claude Code"),
    notInstalled("codex", "Codex"),
  ]);
  expect(title).toBe("Connect your AI");
  expect(buttons).toEqual(["Sign in to Claude Code", "Install Codex"]);
});
