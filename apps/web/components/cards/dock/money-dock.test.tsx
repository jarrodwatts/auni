// @vitest-environment happy-dom
import type { ActionWire, WithdrawalWire } from "@auni/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUY, CLOSE, NEW_ADDRESS, SELL, SEND } from "./fixtures.test-data";
import { MoneyDock, type DockCard } from "./money-dock";

/** Each read, answered when the test says: core's reads finish in any order. */
const reads = vi.hoisted(() => new Map<string, (answer: unknown) => void>());
vi.mock("@/lib/data/actions", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/actions")>()),
  readAction: (id: string) => new Promise((resolve) => reads.set(id, resolve)),
  // Core is told of a decline; its answer doesn't matter here.
  decideAction: () => new Promise(() => undefined),
}));
vi.mock("@/lib/data/withdrawals", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/withdrawals")>()),
  readWithdrawal: (id: string) => new Promise((resolve) => reads.set(`review:${id}`, resolve)),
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
let client: QueryClient;

/** The dock of a chat with `cards`, in the order core made them. */
function show(cards: readonly DockCard[]) {
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <MoneyDock
          cards={cards}
          threadId="thread-1"
          pane={null}
          thread={() => ({ viewport: null, content: null })}
          linked={null}
          onDocked={() => undefined}
        />
      </QueryClientProvider>,
    ),
  );
}

/** A query tells its readers a turn of the event loop after its read settles: wait for `done`. */
const until = async (done: () => boolean) => {
  for (let turn = 0; turn < 100 && !done(); turn++)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
};

/** Core's read of `card` comes back, still waiting on the owner, and its sheet docks. */
const answer = async (card: DockCard & { readonly actionReference: string }) => {
  await act(async () =>
    reads.get(card.actionReference)?.({
      id: card.actionReference,
      status: "awaiting_permission",
      phase: null,
      error: null,
      failureKind: null,
      retryable: false,
      attempts: 1,
      run: {},
    } as unknown as ActionWire),
  );
  await until(() => host.querySelector(`[data-sheet="${card.id}"]`) !== null);
};

/** The sheet in front: the one that can be held. */
const front = () =>
  [...host.querySelectorAll<HTMLElement>("[data-sheet]")]
    .filter((sheet) => !sheet.hasAttribute("inert"))
    .map((sheet) => sheet.dataset.sheet);

beforeEach(() => {
  reads.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

// Cards' reads finish in any order, and the dock once kept the first read in front once another
// came in, so the sheet offered a different move from the one Needs you named, and the next
// forward was the next read rather than the one made before it (codex on #29).
describe("several cards waiting in one chat", () => {
  it("keeps the newest in front, however their reads finish, and brings the one before forward", async () => {
    show([BUY, SELL, CLOSE]);
    await answer(BUY);
    await answer(SELL);
    expect(front()).toEqual([SELL.id]);
    await answer(CLOSE);
    expect(front()).toEqual([CLOSE.id]);
    // Each behind shows as its edge, a step further back, whose one line is the button that
    // brings it forward: no chevron on it reads as opening the sheet in front (council r3).
    expect(
      [...host.querySelectorAll<HTMLElement>("[data-sheet][data-edge]")]
        .map((sheet) => sheet.dataset.edge)
        .sort(),
    ).toEqual(["1", "2"]);
    const edges = [...host.querySelectorAll<HTMLButtonElement>('[data-part="waiting"]')].filter(
      (line) => line.getAttribute("aria-hidden") !== "true",
    );
    expect(edges.map((line) => line.getAttribute("aria-label"))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Bring forward: /u)]),
    );
    for (const line of edges) expect(line.querySelector("svg.lucide-chevron-down")).toBeNull();
    const decline = [...host.querySelectorAll<HTMLButtonElement>('[data-part="decline"]')].find(
      (button) => !button.closest("[inert]"),
    )!;
    act(() => decline.click());
    expect(front()).toEqual([SELL.id]);
  });
});

// A withdrawal's sheet was drawn from its review once read, and kept that drawing when the review
// was read again: an address that came to look like one the owner just sent to never said so
// (codex on #29).
describe("a withdrawal waiting in the dock", () => {
  it("says what its review says now", async () => {
    const review = (over: Partial<WithdrawalWire["review"]>) => ({
      action: { id: SEND.actionReference },
      review: { ...NEW_ADDRESS, newAddress: false, ...over },
    });
    const read = `review:${SEND.actionReference}`;
    /** Its review comes back as `over` says. */
    const reviewed = async (over: Partial<WithdrawalWire["review"]>) => {
      await until(() => reads.has(read));
      await act(async () => reads.get(read)?.(review(over)));
      reads.delete(read);
    };
    show([SEND]);
    await answer(SEND);
    await reviewed({});
    await until(() => host.querySelector(`[data-sheet="${SEND.id}"]`) !== null);
    expect(host.textContent).toContain("Your exchange must take USDC on Base.");
    // Read again, as a focus or a live update does, it now looks like an address used before.
    await act(async () => {
      void client.invalidateQueries({ queryKey: ["withdrawal", SEND.actionReference] });
    });
    await reviewed({ lookalike: "0x7a3F0000009c2E" });
    await until(() => host.textContent?.includes("Looks like an address you used before") ?? false);
    expect(host.textContent).toContain("Looks like an address you used before");
  });
});
