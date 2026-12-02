import type { ThreadId } from "@auni/shared";
import { describe, expect, it } from "vitest";

import type { Thread } from "@/lib/data/views";

import { placeRoute, placesOf } from "./use-places";

let at = 0;
const thread = (title: string, fields: Partial<Thread> = {}): Thread =>
  ({
    id: title as ThreadId,
    title,
    state: "done",
    asking: false,
    unread: false,
    moving: null,
    archived: false,
    pinned: false,
    pinnedAt: null,
    moveCount: 0,
    updatedAt: new Date(Date.UTC(2026, 10, 1, 0, at++)).toISOString(),
    ...fields,
  }) as Thread;

const says = (line: string) => ({ says: line, card: null });

const titles = (places: readonly { readonly thread: Thread }[]) =>
  places.map(({ thread }) => thread.title);
const take = (value: bigint) => ({ value, change: null, holds: [], name: "A take" });

describe("placesOf", () => {
  it("puts each chat in one place: waiting on the owner, holding positions, or the rest", () => {
    const threads = [
      thread("Buy $250 of Nvidia", { waiting: says("Buy $250") }),
      thread("AI buildout", { moveCount: 1 }),
      thread("How am I doing?"),
      thread("Fed bet", { asking: true, moveCount: 1 }),
    ];
    const takes = new Map([
      ["AI buildout" as ThreadId, take(2_000_000n)],
      ["Fed bet" as ThreadId, take(500_000n)],
    ]);
    const places = placesOf(threads, takes);
    expect(titles(places.needsYou)).toEqual(["Fed bet", "Buy $250 of Nvidia"]);
    expect(titles(places.takes)).toEqual(["AI buildout"]);
    expect(titles(places.others)).toEqual(["How am I doing?"]);
    expect(places.waitingCount).toBe(2);
  });

  it("orders takes newest first, never by what they're worth as prices tick", () => {
    const threads = [thread("Older", { moveCount: 1 }), thread("Newer", { moveCount: 1 })];
    const order = (older: bigint, newer: bigint) =>
      titles(
        placesOf(
          threads,
          new Map([
            ["Older" as ThreadId, take(older)],
            ["Newer" as ThreadId, take(newer)],
          ]),
        ).takes,
      );
    expect(order(1_000n, 999n)).toEqual(["Newer", "Older"]);
    expect(order(998n, 999n)).toEqual(["Newer", "Older"]);
  });

  // T3 Code keeps pinned threads above everything: one that waits stays there, its row saying
  // so, and still counts toward Needs you.
  it("keeps pinned chats on top, newest pinned first, a waiting one counted but not moved", () => {
    const threads = [
      thread("Pinned first", { pinned: true, pinnedAt: "2026-11-01T00:00:00Z" }),
      thread("Pinned and waiting", {
        pinned: true,
        pinnedAt: "2026-11-02T00:00:00Z",
        waiting: says("Buy $1,500"),
        moveCount: 1,
      }),
      thread("Waiting", { waiting: says("Buy $250") }),
      thread("Plain"),
    ];
    const places = placesOf(threads, new Map());
    expect(titles(places.pinned)).toEqual(["Pinned and waiting", "Pinned first"]);
    expect(titles(places.needsYou)).toEqual(["Waiting"]);
    expect(titles(places.others)).toEqual(["Plain"]);
    expect(places.waitingCount).toBe(2);
  });

  // A closed take showed under Your takes on every load, until its own read moved it to Chats
  // (2026-11-25 council). Before GET /takes answers, a chat that moved money shows in neither.
  it("places no chat that moved money until the takes are read, then each where it belongs", () => {
    const threads = [
      thread("AI buildout", { moveCount: 1 }),
      thread("Close my bitcoin long", { moveCount: 2 }),
      thread("Chat"),
    ];
    const before = placesOf(threads, undefined);
    expect(titles(before.takes)).toEqual([]);
    expect(titles(before.others)).toEqual(["Chat"]);
    expect(titles(before.chats)).toEqual(["Chat", "Close my bitcoin long", "AI buildout"]);

    const after = placesOf(threads, new Map([["AI buildout" as ThreadId, take(2_000_000n)]]));
    expect(titles(after.takes)).toEqual(["AI buildout"]);
    expect(titles(after.others)).toEqual(["Chat", "Close my bitcoin long"]);
    expect(after.others[1]?.take).toBeNull();
  });

  // A savings take on Aave is a take: GET /takes, Money's rule, is the only one.
  it("places a chat as a take only as GET /takes lists it", () => {
    const threads = [thread("Keep my idle cash earning", { moveCount: 1 })];
    const places = placesOf(
      threads,
      new Map([["Keep my idle cash earning" as ThreadId, take(500_000n)]]),
    );
    expect(titles(places.takes)).toEqual(["Keep my idle cash earning"]);
  });

  it("keeps a held order in Needs you while Auni answers in its chat", () => {
    const held = thread("Fed bet", { state: "running", waiting: says("Status unknown: Sell Yes") });
    const places = placesOf([held, thread("Busy", { state: "running" })], new Map());
    expect(titles(places.needsYou)).toEqual(["Fed bet"]);
    expect(places.waitingCount).toBe(1);
  });

  it("lists the open chat in its own place too while it waits, so the list shows where the owner is", () => {
    const threads = [
      thread("What's the story with SOL?", { waiting: says("Paste your Elfa key") }),
      thread("Buy $250 of Nvidia", { waiting: says("Buy $250") }),
      thread("How am I doing?"),
    ];
    const places = placesOf(threads, new Map(), "What's the story with SOL?" as ThreadId);
    expect(titles(places.others)).toEqual(["How am I doing?", "What's the story with SOL?"]);
    expect(titles(places.needsYou)).toEqual(["Buy $250 of Nvidia", "What's the story with SOL?"]);
    expect(places.waitingCount).toBe(2);
    // In its own list it is drawn as that list's chats are; in Needs you as what waits.
    expect(places.others.map(({ open }) => open)).toEqual([undefined, true]);
    expect(places.needsYou.map(({ open }) => open)).toEqual([undefined, undefined]);
  });

  it("leaves archived chats to search, unless something in one still waits", () => {
    const places = placesOf(
      [
        thread("Old", { archived: true }),
        thread("Old but waiting", { archived: true, waiting: says("Sell Yes") }),
      ],
      new Map(),
    );
    expect(titles(places.archived)).toEqual(["Old"]);
    expect(titles(places.needsYou)).toEqual(["Old but waiting"]);
  });
});

describe("placeRoute", () => {
  it("names Money only at its own address, so a page that isn't there selects nothing", () => {
    expect(placeRoute("/app", undefined)).toEqual({ kind: "portfolio" });
    expect(placeRoute("/app/apps", undefined)).toEqual({ kind: "apps" });
    expect(placeRoute("/app/nothing-here", undefined)).toEqual({ kind: "missing" });
  });
});
