// @vitest-environment happy-dom
import type { ThreadId } from "@auni/shared";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import type { Thread } from "@/lib/data/views";

const THREAD = "5c23cd4e-a312-4a1b-ad1a-01316f33be02" as ThreadId;
/** What core has said of the take so far: undefined while a part is still being read. */
const read = vi.hoisted(() => ({
  holdings: undefined as unknown[] | undefined,
  watches: undefined as { status: string }[] | undefined,
  moves: undefined as unknown[] | undefined,
}));

vi.mock("@/components/portfolio/use-portfolio", async (actual) => ({
  ...(await actual<typeof import("@/components/portfolio/use-portfolio")>()),
  useThreadState: () => ({ data: read.holdings ? { holdings: read.holdings } : undefined }),
}));
vi.mock("@/components/watching/use-watches", () => ({
  useWatches: () => ({ data: read.watches }),
  liveWatches: (watches: { status: string }[]) =>
    watches.filter(({ status }) => status === "active" || status === "paused"),
}));
vi.mock("@/components/activity/use-activity", () => ({
  useActivity: () => ({ data: read.moves ? { items: read.moves } : undefined }),
}));

import { useHasDetails } from "./thread-inspector-pane";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function hasDetails(notes: string | null = null): boolean {
  let answer = false;
  const thread = { id: THREAD, notes } as Partial<Thread> as Thread;
  function Probe() {
    answer = useHasDetails(THREAD, thread);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
  act(() => root.unmount());
  return answer;
}

// The details held which AI answers in every chat, so every chat had them; with how a chat runs
// in its box, a chat whose take holds nothing yet would open an empty card.
it("offers details only once the take has something in them", () => {
  Object.assign(read, { holdings: undefined, watches: undefined, moves: undefined });
  expect(hasDetails()).toBe(false);
  Object.assign(read, { holdings: [], watches: [{ status: "done" }], moves: [] });
  expect(hasDetails()).toBe(false);
  expect(hasDetails("Thesis: rates fall by March.")).toBe(true);
  Object.assign(read, { watches: [{ status: "paused" }] });
  expect(hasDetails()).toBe(true);
  Object.assign(read, { watches: [], moves: [{ id: "a" }] });
  expect(hasDetails()).toBe(true);
  Object.assign(read, { moves: [], holdings: [{ symbol: "BTC" }] });
  expect(hasDetails()).toBe(true);
});
