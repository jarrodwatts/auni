import { beforeEach, describe, expect, it, vi } from "vitest";

import { forgetStartIds, keptStartSpending, spendsAsAsked, startIdsFor } from "./start-ids";

// A start whose answer never came may still have made its chat in core, which makes a chat once
// per id pair. So the same words sent again, even after a reload, must go under the same ids, or
// the owner gets a second chat with a second answer.

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("window", {
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    },
  });
});

describe("the ids a new chat starts under", () => {
  it("are kept for the same words until a start with them is answered", () => {
    const first = startIdsFor("AI power demand keeps climbing");
    // Both answers lost: the words are back in the box and sent again.
    expect(startIdsFor("AI power demand keeps climbing")).toEqual(first);
    forgetStartIds(first);
    expect(startIdsFor("AI power demand keeps climbing").threadId).not.toBe(first.threadId);
  });

  it("are kept through a reload, which keeps only this tab's storage", async () => {
    const first = startIdsFor("AI power demand keeps climbing");
    vi.resetModules();
    const reloaded = await import("./start-ids");
    expect(reloaded.startIdsFor("AI power demand keeps climbing")).toEqual(first);
  });

  // Core gives back the chat a start made, Auto and all: the box shows what a kept start was sent
  // with beside its own words, and the same words never start a second chat, whatever the box
  // says now (2026-12-01 review): the start makes the chat say that once it opens.
  it("keep what a start was sent with, for its own words only, and never make a second chat", () => {
    const auto = { actMode: "within_limits", budgetUsd: "500" } as const;
    const first = startIdsFor("AI power demand keeps climbing", auto);
    expect(keptStartSpending("AI power demand keeps climbing")).toEqual(auto);
    expect(keptStartSpending("Gold keeps climbing")).toBeNull();
    const askFirst = { actMode: "ask_first", budgetUsd: "0" } as const;
    expect(startIdsFor("AI power demand keeps climbing", askFirst)).toEqual(first);
    expect(keptStartSpending("AI power demand keeps climbing")).toEqual(askFirst);
  });

  it("says whether a chat may spend what its start asked for", () => {
    const auto = { actMode: "within_limits", budgetUsd: "500" } as const;
    expect(spendsAsAsked({ actMode: "within_limits", budgetUsd: "500.00" }, auto)).toBe(true);
    expect(spendsAsAsked({ actMode: "within_limits", budgetUsd: "250.00" }, auto)).toBe(false);
    expect(spendsAsAsked({ actMode: "ask_first", budgetUsd: "500.00" }, auto)).toBe(false);
    expect(
      spendsAsAsked(
        { actMode: "ask_first", budgetUsd: "500.00" },
        { actMode: "ask_first", budgetUsd: "0" },
      ),
    ).toBe(true);
  });

  it("are new for other words, which are a chat of their own", () => {
    const first = startIdsFor("AI power demand keeps climbing");
    const other = startIdsFor("Gold keeps climbing");
    expect(other.threadId).not.toBe(first.threadId);
    expect(other.messageId).not.toBe(first.messageId);
  });

  it("aren't dropped by an older start being answered", () => {
    const older = startIdsFor("AI power demand keeps climbing");
    const newer = startIdsFor("Gold keeps climbing");
    forgetStartIds(older);
    expect(startIdsFor("Gold keeps climbing")).toEqual(newer);
  });

  it("are still chosen when storage is blocked", () => {
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
        removeItem: () => {
          throw new Error("blocked");
        },
      },
    });
    const ids = startIdsFor("AI power demand keeps climbing");
    expect(ids.threadId).toMatch(/^[0-9a-f-]{36}$/u);
    expect(() => forgetStartIds(ids)).not.toThrow();
  });
});
