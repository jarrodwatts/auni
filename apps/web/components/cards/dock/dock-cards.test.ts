import type { ActionWire } from "@auni/shared";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import type { LiveProposal } from "@/lib/data/proposals";

import { allowCameTo, declineAhead, dockCardsKept, legsDone, sendRetry } from "./dock-cards";
import { BUY, PLAN, SELL } from "./fixtures.test-data";

// In a chat that had cards before, Auni's answer to an allowed close streamed into the message
// that held it, and the chat stopped giving the dock that card: its sheet vanished 175ms after the
// release, with no check and no fold (2026-12-01 e2e, F2).
describe("the cards the dock works with", () => {
  it("keeps a card it holds while the chat stops giving it, and lets go of it once it has left", () => {
    const known = new Map([BUY, SELL].map((card) => [card.id, card] as const));
    const holding = new Set<string>([BUY.id]);
    expect(dockCardsKept(known, [SELL], (id) => holding.has(id))).toEqual([BUY, SELL]);
    holding.clear();
    expect(dockCardsKept(known, [SELL], (id) => holding.has(id))).toEqual([SELL]);
  });

  it("takes each new card in the order it first saw it", () => {
    const known = new Map([[BUY.id, BUY] as const]);
    expect(dockCardsKept(known, [PLAN, BUY], () => false)).toEqual([BUY, PLAN]);
  });
});

// A card declined on another device mid-press still sent an allow, which core refused; the sheet
// then said "Buying" before it sank to a Declined row (2026-12-01 e2e, F3).
describe("an allow whose answer was lost, read again", () => {
  it("was sent once the move went forward, and never was once it ended elsewhere", () => {
    expect(allowCameTo(["running"])).toBe("sent");
    expect(allowCameTo(["done", "awaiting_permission"])).toBe("sent");
    for (const status of ["cancelled", "replaced", "retracted"])
      expect(allowCameTo([status])).toBe("gone");
    expect(allowCameTo(["awaiting_permission"])).toBeNull();
  });
});

// A decline core never heard, with the browser still offline as the card was read again, kept
// the card's "cancelled" from before core's answer: it stayed out of the dock and read
// "Declined" while the toast said it still waited (Codex on #29, 2026-12-01).
describe("a decline core couldn't be told of", () => {
  it("reads as it was, still waiting on the owner, even when it can't be read again", async () => {
    const queryClient = new QueryClient();
    const key = ["action", "act-1"];
    const offline = () => Promise.reject(new TypeError("Failed to fetch"));
    queryClient.setQueryData(key, { status: "awaiting_permission" });
    // Read as the dock reads it, and as it reads it again, offline.
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: offline,
      retry: false,
    });
    const stop = observer.subscribe(() => undefined);
    expect(await declineAhead(queryClient, key, offline)).toBe(false);
    await vi.waitFor(() => expect(observer.getCurrentResult().isFetching).toBe(false));
    expect(queryClient.getQueryData(key)).toEqual({ status: "awaiting_permission" });
    stop();
  });

  it("says what core answered once it was told", async () => {
    const queryClient = new QueryClient();
    const key = ["action", "act-1"];
    queryClient.setQueryData(key, { status: "awaiting_permission" });
    const told = declineAhead(queryClient, key, async () => ({ status: "cancelled", attempts: 1 }));
    expect(queryClient.getQueryData(key)).toEqual({ status: "cancelled" });
    expect(await told).toBe(true);
    expect(queryClient.getQueryData(key)).toEqual({ status: "cancelled", attempts: 1 });
  });
});

// A retry core took whose answer was lost read as refused: the sheet went back to Hold to retry,
// and kept offering it for a move already running again, or landed (Codex on #29, 2026-12-01).
describe("a retry whose answer was lost", () => {
  const key = ["action", "act-1"];
  const lost = () => Promise.reject(new TypeError("Failed to fetch"));

  it("went, once the move has run more times than the tap saw", async () => {
    const queryClient = new QueryClient();
    const now = { status: "running", attempts: 2 } as ActionWire;
    expect(await sendRetry(queryClient, key, 1, lost, async () => now)).toEqual({ went: true });
    expect(queryClient.getQueryData(key)).toBe(now);
  });

  it("didn't, while it has run only as often as the tap saw", async () => {
    const queryClient = new QueryClient();
    const now = { status: "failed", attempts: 1 } as ActionWire;
    const stayed = await sendRetry(queryClient, key, 1, lost, async () => now);
    expect(stayed).toMatchObject({ went: false, caught: expect.any(TypeError) });
    expect(queryClient.getQueryData(key)).toBe(now);
    const unread = await sendRetry(queryClient, key, 1, lost, lost);
    expect(unread).toMatchObject({ went: false, caught: expect.any(TypeError) });
  });
});

// A leg the owner closed on another device while this tab still showed the plan in flight is
// recorded done or failed: its logo took a check or a cross for an outcome nobody confirmed
// (codex on #29, 2026-12-01).
describe("legsDone", () => {
  const leg = (id: string, status: "done" | "failed" | "running", closed = false) =>
    ({ id, status, closed }) as LiveProposal["legs"][number];

  it("marks only the legs that landed or failed, never one the owner closed", () => {
    const live: LiveProposal = {
      legs: [leg("a", "done"), leg("b", "failed"), leg("c", "running"), leg("d", "done", true)],
      funding: null,
      runs: 1,
    };
    expect([...(legsDone(live) ?? [])]).toEqual([
      ["a", "done"],
      ["b", "failed"],
    ]);
  });
});
