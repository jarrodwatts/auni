// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LiveLeg } from "@/lib/data/proposals";

import { BUY, PLAN } from "./fixtures.test-data";
import { MoveReceipt } from "./receipt-row";

vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({ openSettings: () => undefined, openAddMoney: () => undefined }),
}));
// Read as by an owner who asked for less motion: happy-dom rejects a cancelled animation's
// promise, which a browser marks handled.
vi.mock("@/lib/motion", async (actual) => ({
  ...(await actual<typeof import("@/lib/motion")>()),
  reducedMotion: () => true,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;

/** One of PLAN's legs (Nvidia $1,800 as leg-1, Tesla $900 as leg-2) as core reads it now. */
const leg = (id: string, over: Partial<LiveLeg>): LiveLeg => ({
  id,
  status: "done",
  phase: null,
  error: null,
  failureKind: null,
  retryable: false,
  started: true,
  held: false,
  closed: false,
  filledUsd: null,
  ...over,
});

/** The plan's receipt in the thread, its legs read from core as `legs`. */
function show(legs: readonly LiveLeg[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["proposal", PLAN.proposalId], { legs, funding: null, runs: 1 });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <MoveReceipt card={PLAN} />
      </QueryClientProvider>,
    ),
  );
}

const row = () => host.querySelector<HTMLButtonElement>("[data-receipt] button")!;
const amount = () => host.querySelector('[data-part="amount"]')?.textContent ?? null;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

// A plan whose other legs landed, with one held for the owner, read as still sending: its
// receipt said "Buying", and opened, offered neither Check status nor Dismiss card for the
// held leg (Codex on #29, 2026-12-01).
describe("a plan with a leg held for the owner", () => {
  it("says it isn't confirmed, and offers the held leg's check when opened", () => {
    show([
      leg("leg-1", { filledUsd: "1800" }),
      leg("leg-2", {
        status: "running",
        phase: "needs_owner",
        held: true,
        error: "The venue never answered.",
      }),
    ]);
    expect(row().textContent).toContain("Not confirmed");
    act(() => row().click());
    expect(host.querySelector("[data-check-status]")?.textContent).toBe("Check status");
  });
});

// A settled plan's receipt said the card's quote, not what filled: only the move list opened
// under it said what really moved (Codex on #29, 2026-12-01).
describe("a plan's receipt says what moved", () => {
  it("totals what its legs filled once all landed", () => {
    show([leg("leg-1", { filledUsd: "1795.12" }), leg("leg-2", { filledUsd: "880" })]);
    expect(amount()).toBe("$2,675.12");
  });

  it("keeps a leg's quote until it says what it filled", () => {
    show([leg("leg-1", { filledUsd: "1795.12" }), leg("leg-2", {})]);
    expect(amount()).toBe("$2,695.12");
  });

  it("says only what the landed legs filled when the rest didn't go", () => {
    show([
      leg("leg-1", { filledUsd: "1795.12" }),
      leg("leg-2", { status: "failed", failureKind: "funds", started: false }),
    ]);
    expect(amount()).toBe("$1,795.12");
  });
});

// Dismissed while held, a move is recorded done (its money moved, nothing says what came back) or
// failed, with only its run saying the owner closed it: its receipt read "Bought Nvidia" with a
// check, and a plan's its whole total (2026-12-01 review).
describe("a move the owner closed while it was held", () => {
  it("never reads as bought", () => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    client.setQueryData(["action", BUY.actionReference], {
      id: BUY.actionReference,
      status: "done",
      phase: null,
      error: "You dismissed this card. The money moved, and Auni kept no record of what came back.",
      failureKind: null,
      retryable: false,
      attempts: 1,
      run: { held: "unrecorded", settledBy: "owner" },
      txs: [],
    });
    act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <MoveReceipt card={{ ...BUY, status: "running" }} />
        </QueryClientProvider>,
      ),
    );
    expect(row().textContent).toContain("Buy Nvidia");
    expect(row().textContent).toContain("Closed, not confirmed");
    expect(row().textContent).not.toContain("Bought");
    expect(amount()).toBeNull();
    act(() => row().click());
    expect(host.textContent).toContain("Auni kept no record of what came back");
  });

  it("totals a plan by the legs that landed, and opened, marks the closed one", () => {
    show([
      leg("leg-1", { filledUsd: "1800" }),
      leg("leg-2", { closed: true, error: "You dismissed this card." }),
    ]);
    expect(row().textContent).toContain("Bought Nvidia");
    expect(row().textContent).toContain("Tesla not confirmed");
    expect(amount()).toBe("$1,800");
    act(() => row().click());
    const tesla = host.querySelector('[data-row="leg-2"]')!;
    expect(tesla.textContent).toContain("Closed, not confirmed");
    expect(tesla.textContent).not.toContain("Bought");
  });
});
