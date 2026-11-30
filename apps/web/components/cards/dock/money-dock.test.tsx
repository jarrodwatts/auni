// @vitest-environment happy-dom
import type { ActionWire } from "@auni/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUY, CLOSE, SELL } from "./fixtures.test-data";
import { MoneyDock } from "./money-dock";

/** Each move's read, answered when the test says: core's reads finish in any order. */
const reads = vi.hoisted(() => new Map<string, (action: unknown) => void>());
vi.mock("@/lib/data/actions", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/actions")>()),
  readAction: (id: string) => new Promise((resolve) => reads.set(id, resolve)),
  // Core is told of a decline; its answer doesn't matter here.
  decideAction: () => new Promise(() => undefined),
}));
vi.mock("@/lib/data/live", () => ({
  listenLive: () => ({ open: async () => undefined, close: () => undefined }),
}));
vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({ openAddMoney: () => undefined }),
}));
vi.mock("@/components/auth/pair-again", () => ({ PairAgain: () => null }));
vi.mock("@/components/apps/app-mark", () => ({ AppMark: () => null }));
// Read as by an owner who asked for less motion: happy-dom rejects a cancelled animation's
// promise, which a browser marks handled.
vi.mock("@/lib/motion", async (actual) => ({
  ...(await actual<typeof import("@/lib/motion")>()),
  reducedMotion: () => true,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;

/** A move as core reads it, still waiting on the owner. */
const waiting = (id: string) =>
  ({
    id,
    status: "awaiting_permission",
    phase: null,
    error: null,
    failureKind: null,
    retryable: false,
    attempts: 1,
    run: {},
  }) as unknown as ActionWire;

/** Core's read of `id` comes back now. */
const answer = async (id: string) => {
  await act(async () => {
    reads.get(id)?.(waiting(id));
    // The query tells its readers a turn of the event loop after the read settles.
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
};

/** The sheet in front: the one that can be held. */
const front = () =>
  [...host.querySelectorAll<HTMLElement>("[data-sheet]")]
    .filter((sheet) => !sheet.hasAttribute("inert"))
    .map((sheet) => sheet.dataset.sheet);

beforeEach(() => {
  reads.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <MoneyDock
          // In the order core made them: the buy first, the close last.
          cards={[BUY, SELL, CLOSE]}
          threadId="thread-1"
          pane={null}
          thread={() => ({ viewport: null, content: null })}
          linked={null}
          onDocked={() => undefined}
        />
      </QueryClientProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

// The newer cards' reads finished first, and the dock kept the first read in front once the
// older one's came in, so the sheet offered a different move from the one Needs you named, and
// the next forward was the next read rather than the next made (codex on #29).
describe("several cards waiting in one chat", () => {
  it("keeps the oldest in front, however their reads finish, and brings the next made forward", async () => {
    await answer(SELL.actionReference);
    await answer(CLOSE.actionReference);
    expect(front()).toEqual([SELL.id]);
    await answer(BUY.actionReference);
    expect(front()).toEqual([BUY.id]);
    const decline = [...host.querySelectorAll<HTMLButtonElement>('[data-part="decline"]')].find(
      (button) => !button.closest("[inert]"),
    )!;
    act(() => decline.click());
    expect(front()).toEqual([SELL.id]);
  });
});
