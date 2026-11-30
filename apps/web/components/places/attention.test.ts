import { describe, expect, it } from "vitest";

import type { Thread } from "@/lib/data/views";

import { attentionOf, moneyProgress, rowStatus } from "./attention";

const thread = (fields: Partial<Thread>) =>
  ({ state: "done", asking: false, unread: false, moving: null, ...fields }) as Thread;

describe("attentionOf", () => {
  it("marks a thread waiting while a card or a question waits on the person", () => {
    expect(attentionOf(thread({ waiting: { says: "Buy $250", card: null } }))).toBe("waiting");
    expect(attentionOf(thread({ asking: true }))).toBe("waiting");
    expect(attentionOf(thread({ unread: true }))).toBe("unread");
    expect(attentionOf(thread({}))).toBeNull();
  });

  it("keeps a card waiting while Auni is answering in its chat", () => {
    const held = thread({
      state: "running",
      waiting: { says: "Status unknown: Sell Yes", card: null },
    });
    expect(attentionOf(held)).toBe("waiting");
    expect(attentionOf(thread({ state: "running" }))).toBeNull();
  });
});

describe("moneyProgress", () => {
  it("keeps going while a leg has yet to settle, counting only the ones that went through", () => {
    expect(moneyProgress({ done: 1, failed: 1, total: 4 })).toEqual({
      done: 1,
      total: 4,
      status: "now",
    });
  });

  it("closes to done when every leg went through, and to failed when any didn't", () => {
    expect(moneyProgress({ done: 3, failed: 0, total: 3 })?.status).toBe("done");
    expect(moneyProgress({ done: 2, failed: 1, total: 3 })?.status).toBe("failed");
    expect(moneyProgress({ done: 0, failed: 2, total: 2 })?.status).toBe("failed");
  });

  it("is nothing when no money is moving", () => {
    expect(moneyProgress(null)).toBeNull();
  });
});

describe("rowStatus", () => {
  it("says a card waits on the owner, unless the row sits under Needs you, which says it", () => {
    const waiting = thread({ waiting: { says: "Buy $250", card: null } });
    expect(rowStatus(waiting)).toEqual({ kind: "waiting", label: "Needs you" });
    expect(rowStatus(waiting, { inNeeds: true })).toBeNull();
  });

  it("counts from when Auni's turn began, while it works", () => {
    const since = "2026-11-30T10:00:00.000Z";
    expect(rowStatus(thread({ state: "running", runningSince: since }))).toEqual({
      kind: "working",
      label: "Working",
      since,
    });
  });

  it("rings while Auni writes or money moves, naming which", () => {
    expect(rowStatus(thread({ state: "running" }))).toEqual({ kind: "working", label: "Working" });
    expect(rowStatus(thread({ moving: { done: 1, failed: 0, total: 2 } }))).toEqual({
      kind: "working",
      label: "Moving your money, 1 of 2 done",
    });
    expect(rowStatus(thread({ moving: { done: 0, failed: 0, total: 1 } }))?.label).toBe(
      "Moving your money",
    );
  });

  it("says how money went once it settles, green only when it all went through", () => {
    expect(rowStatus(thread({ moving: { done: 2, failed: 0, total: 2 } }))?.kind).toBe("landed");
    expect(rowStatus(thread({ moving: { done: 0, failed: 1, total: 1 } }))).toEqual({
      kind: "failed",
      label: "Didn't go through",
    });
    expect(rowStatus(thread({ moving: { done: 1, failed: 1, total: 2 } }))?.label).toBe(
      "1 of 2 went through",
    );
  });

  it("marks a reply not yet read, and nothing once it is", () => {
    expect(rowStatus(thread({ unread: true }))).toEqual({ kind: "done", label: "New reply" });
    expect(rowStatus(thread({}))).toBeNull();
  });

  it("keeps the time under Needs you for a reply, as the row waits on the owner anyway", () => {
    const waiting = thread({ unread: true, waiting: { says: "Buy $250", card: null } });
    expect(rowStatus(waiting, { inNeeds: true })).toBeNull();
  });

  it("keeps money that is still moving ahead of a reply about it", () => {
    const status = rowStatus(
      thread({ unread: true, state: "running", moving: { done: 0, failed: 0, total: 1 } }),
    );
    expect(status?.label).toBe("Moving your money");
  });
});
