// @vitest-environment happy-dom
import type { ThreadId } from "@auni/shared";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import type { Thread, ThreadState } from "@/lib/data/views";

const THREAD = "5c23cd4e-a312-4a1b-ad1a-01316f33be02" as ThreadId;
const chat = vi.hoisted(() => ({
  change: vi.fn(() => Promise.resolve()),
  thread: null as unknown,
}));

vi.mock("@/components/app/use-threads", () => ({
  useThread: () => chat.thread,
  useChangeThread: () => chat.change,
}));
// "AI buildout": $1,300 of its $4,000 left.
vi.mock("@/components/portfolio/use-portfolio", async (actual) => ({
  ...(await actual<typeof import("@/components/portfolio/use-portfolio")>()),
  useThreadState: () => ({
    data: { budgetUsd: "4000.00", freeBudgetUsd: "1300.00", holdings: [] } satisfies ThreadState,
  }),
}));
// What the take watches and has done, and which AI answers, aren't what this is about.
vi.mock("@/components/watching/use-watches", () => ({
  useWatches: () => ({ data: [] }),
  liveWatches: () => [],
}));
vi.mock("@/components/activity/use-activity", () => ({ useActivity: () => ({ data: undefined }) }));
vi.mock("@/components/app/model-picker", () => ({
  ModelChoices: () => null,
  useModelName: () => null,
}));

import { ThreadInspectorPane } from "./thread-inspector-pane";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function details(actMode: Thread["actMode"]) {
  chat.thread = {
    id: THREAD,
    title: "AI buildout",
    actMode,
    budgetUsd: "4000.00",
    archived: false,
    notes: null,
  } as Partial<Thread> as Thread;
  chat.change.mockClear();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<ThreadInspectorPane threadId={THREAD} />));
  return host;
}

const row = (host: HTMLElement, name: RegExp) =>
  [...host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")].find((button) =>
    name.test(button.textContent ?? ""),
  );

// The agent says Auto can go back to Ask first "from this take's details", and its own skill
// that Auto is a row of them: the details carry it, as the box's chip does.
it("has a Spending row that says what Auto has left and opens to the box's own choices", async () => {
  const host = await details("within_limits");
  const auto = row(host, /^Auto/u)!;
  expect(auto.textContent).toBe("Auto$1,300 left");
  await act(async () => auto.click());
  // Open, the figure is the choices' to say, once.
  expect(auto.textContent).toBe("Auto");
  expect(host.textContent).toContain("$1,300 left");
  const back = [...host.querySelectorAll("button")].find(
    (button) => button.textContent === "Switch to Ask first",
  )!;
  await act(async () => back.click());
  expect(chat.change).toHaveBeenCalledWith(THREAD, { actMode: "ask_first" });
});

it("offers Auto from Ask first, granted only by the hold", async () => {
  const host = await details("ask_first");
  await act(async () => row(host, /^Ask first/u)!.click());
  const pill = host.querySelector<HTMLButtonElement>("[data-pill]");
  expect(pill).not.toBeNull();
  // A tap on the budget's form is no grant.
  await act(async () =>
    host.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!.form!.requestSubmit(),
  );
  expect(chat.change).not.toHaveBeenCalled();
});
