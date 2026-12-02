import { describe, expect, it } from "vitest";

import { BUY, PLAN } from "./fixtures.test-data";
import {
  BRIEF_MAX,
  docked,
  markStartsAt,
  MIN_FLIGHT_MS,
  planStanding,
  RING_MS,
  rowOf,
  standingOf,
  TICK_MS,
  type LiveMove,
} from "./settle";
import { sheetOf } from "./sheet-model";

const move = (over: Partial<LiveMove>): LiveMove => ({
  status: "awaiting_permission",
  phase: null,
  error: null,
  failureKind: null,
  retryable: false,
  closed: false,
  ...over,
});

describe("where a move stands", () => {
  it("reads core's status and phase", () => {
    expect(standingOf(move({})).kind).toBe("waiting");
    expect(standingOf(move({ status: "running", phase: "queued" })).kind).toBe("sending");
    expect(standingOf(move({ status: "running", phase: "landing" })).kind).toBe("later");
    expect(standingOf(move({ status: "running", phase: "unsure" }))).toEqual({
      kind: "unsure",
      held: false,
    });
    expect(standingOf(move({ status: "running", phase: "needs_owner" }))).toEqual({
      kind: "unsure",
      held: true,
    });
    expect(standingOf(move({ status: "done" })).kind).toBe("landed");
    expect(standingOf(move({ status: "cancelled" }))).toEqual({ kind: "gone", how: "declined" });
    expect(standingOf(move({ status: "replaced" }))).toEqual({ kind: "gone", how: "replaced" });
  });

  it("gives a failure one short line, and Hold to retry only where core would run it again", () => {
    const blip = standingOf(move({ status: "failed", failureKind: "glitch", retryable: true }));
    expect(blip).toEqual({
      kind: "failed",
      reason: "A network blip stopped it.",
      brief: "Network blip",
      retry: true,
    });
    // Something may have gone out: never sent again from the sheet.
    const sent = standingOf(move({ status: "failed", failureKind: "sent", retryable: true }));
    expect(sent).toMatchObject({ kind: "failed", retry: false });
    const price = standingOf(move({ status: "failed", failureKind: "price", retryable: true }));
    expect(price).toMatchObject({ reason: "The price moved past your limit.", retry: false });
  });

  it("says a refusal's own words when they read as words, in the owner's, else its kind's", () => {
    const refused = (error: string) =>
      standingOf(move({ status: "failed", failureKind: "rule", error }));
    // A swap's "pool" is the market the owner buys in (council round 2: "pool" is no word of theirs).
    expect(
      refused('A simulation showed it would fail ("the pool is paused"), so Auni didn\'t send it.'),
    ).toMatchObject({ reason: "The market is paused.", brief: "Market paused" });
    for (const code of ["STF", "Pausable: paused", "ERC20: transfer amount exceeds balance"])
      expect(
        refused(`A simulation showed it would fail ("${code}"), so Auni didn't send it.`),
      ).toMatchObject({ reason: "The venue wouldn't take it as it was." });
    expect(refused("The swap reverted.")).toMatchObject({
      reason: "The venue wouldn't take it as it was.",
      brief: "Not accepted",
    });
    // Nothing more known than that it didn't go: its first line says so, and nothing under it.
    expect(standingOf(move({ status: "failed" }))).toMatchObject({ brief: null });
    // Too long to sit at a phone's receipt's end even in brief: its kind's few words say it.
    expect(
      refused('A simulation showed it would fail ("the order book is closed for today"), so ...'),
    ).toMatchObject({ reason: "The order book is closed for today.", brief: "Not accepted" });
  });

  it("keeps every short reason to one line on a phone (45 characters)", () => {
    for (const kind of [
      "funds",
      "glitch",
      "busy",
      "price",
      "rule",
      "unfilled",
      "fees",
      "sent",
      "stopped",
      "unshown",
      "unknown",
    ] as const) {
      const said = standingOf(move({ status: "failed", failureKind: kind }));
      if (said.kind !== "failed") throw new Error(kind);
      expect(said.reason.length, kind).toBeLessThanOrEqual(45);
      // And its brief beside the move's words, where money would be.
      expect(said.brief?.length ?? 0, kind).toBeLessThanOrEqual(BRIEF_MAX);
    }
  });

  it("names a plan's legs that didn't go, and lands it only once every leg has", () => {
    const sheet = sheetOf(PLAN);
    const legs = (a: Partial<LiveMove>, b: Partial<LiveMove>) => [
      { ...move(a), name: "Nvidia" },
      { ...move(b), name: "Tesla" },
    ];
    expect(planStanding(legs({}, {}), sheet).kind).toBe("waiting");
    expect(planStanding(legs({ status: "done" }, { status: "running" }), sheet).kind).toBe(
      "sending",
    );
    expect(planStanding(legs({ status: "done" }, { status: "done" }), sheet).kind).toBe("landed");
    expect(
      planStanding(
        legs({ status: "done" }, { status: "failed", failureKind: "busy", retryable: true }),
        sheet,
      ),
    ).toMatchObject({ kind: "failed", reason: "Tesla not bought.", retry: true });
    expect(planStanding(legs({ status: "cancelled" }, { status: "cancelled" }), sheet)).toEqual({
      kind: "gone",
      how: "declined",
    });
  });

  // A bridge before the buys held for the owner left the buys queued behind it, which read as on
  // their way: the sheet said "Buying" for good, and its receipt offered no Check again or
  // Dismiss for the bridge (codex on #29).
  it("waits on the owner once a move that funds the legs is held, not on the legs behind it", () => {
    const sheet = sheetOf(PLAN);
    const queued = { status: "running", phase: "queued" } as const;
    const legs = [
      { ...move(queued), name: "Nvidia", key: "leg-1" },
      { ...move(queued), name: "Tesla", key: "leg-2" },
    ];
    const bridge = (over: Partial<LiveMove>) => [{ ...move(over), name: "Move $2,700 to Monad" }];
    expect(planStanding(legs, sheet, bridge({ status: "running", phase: "needs_owner" }))).toEqual({
      kind: "unsure",
      held: true,
    });
    // Still on its way, or closed and the buys about to start: they are on their way too.
    expect(planStanding(legs, sheet, bridge({ status: "running", phase: "unsure" })).kind).toBe(
      "sending",
    );
    expect(planStanding(legs, sheet, bridge({ status: "done", closed: true })).kind).toBe(
      "sending",
    );
    // Closed with nothing to say it went, it stopped the buys: nobody can say nothing was sent.
    const stopped = { status: "failed", failureKind: "stopped" } as const;
    expect(
      planStanding(
        [
          { ...move(stopped), name: "Nvidia", key: "leg-1" },
          { ...move(stopped), name: "Tesla", key: "leg-2" },
        ],
        sheet,
        bridge({ status: "failed", failureKind: "sent", closed: true }),
      ),
    ).toMatchObject({ kind: "failed", maybe: true });
  });

  // A leg still arriving (a bridge on its way) while another failed or was closed read as the
  // plan's end: "Not sent", and a retry core refuses while the bridge runs (codex on #29).
  it("waits on a leg still arriving before it says how a plan ended", () => {
    const sheet = sheetOf(PLAN);
    const arriving = { ...move({ status: "running", phase: "landing" }), name: "Nvidia" };
    for (const other of [
      move({ status: "failed", failureKind: "price" }),
      move({ status: "done", closed: true }),
    ])
      expect(planStanding([arriving, { ...other, name: "Tesla" }], sheet).kind).toBe("later");
  });

  // $1,800 of Nvidia was bought and its row said "Not sent", with no amount (2026-12-01 review).
  it("says what landed of a plan that partly went: its legs, its money, and what didn't", () => {
    const sheet = sheetOf(PLAN);
    const standing = planStanding(
      [
        { ...move({ status: "done" }), name: "Nvidia", key: "leg-1" },
        { ...move({ status: "failed", failureKind: "price" }), name: "Tesla", key: "leg-2" },
      ],
      sheet,
    );
    expect(standing).toMatchObject({
      kind: "failed",
      reason: "Tesla not bought.",
      landed: ["leg-1"],
    });
    expect(rowOf(sheet, standing)).toMatchObject({
      title: "Bought Nvidia",
      status: "Tesla not bought.",
      amount: "$1,800",
      muted: false,
    });
  });

  it("never says Not sent of a move core says may have partly gone out", () => {
    const standing = standingOf(move({ status: "failed", failureKind: "sent" }));
    expect(standing).toMatchObject({ kind: "failed", maybe: true, retry: false });
    expect(rowOf(sheetOf(BUY), standing)).toMatchObject({
      title: "Buy Nvidia",
      status: "Not confirmed",
      muted: false,
      action: null,
    });
  });
});

// A held move the owner dismissed is recorded done when its money moved, failed when nothing
// shows it went: either way nothing confirmed what it did, and its receipt said "Bought Nvidia"
// with a check (2026-12-01 review). The old card said "Dismissed".
describe("a move the owner closed while it was held", () => {
  it("stands closed, whichever way core recorded it", () => {
    expect(standingOf(move({ status: "done", closed: true }))).toEqual({ kind: "closed" });
    expect(standingOf(move({ status: "failed", failureKind: "sent", closed: true }))).toEqual({
      kind: "closed",
    });
  });

  // One quiet line of history, in the word of the owner's own act, so it never competes with
  // the live card after it.
  it("leaves a quiet line that claims nothing went: no check, no amount, Dismissed", () => {
    expect(rowOf(sheetOf(BUY), { kind: "closed" })).toMatchObject({
      title: "Buy Nvidia",
      status: "Dismissed",
      amount: null,
      muted: true,
    });
  });

  it("totals a plan by its legs that landed, and names the one closed", () => {
    const sheet = sheetOf(PLAN);
    const closed = planStanding(
      [
        { ...move({ status: "done", closed: true }), name: "Nvidia", key: "leg-1" },
        { ...move({ status: "done", closed: true }), name: "Tesla", key: "leg-2" },
      ],
      sheet,
    );
    expect(rowOf(sheet, closed)).toMatchObject({
      status: "Dismissed",
      amount: null,
      muted: true,
    });
    const partly = planStanding(
      [
        { ...move({ status: "done" }), name: "Nvidia", key: "leg-1" },
        { ...move({ status: "done", closed: true }), name: "Tesla", key: "leg-2" },
      ],
      sheet,
    );
    expect(rowOf(sheet, partly)).toMatchObject({
      title: "Bought Nvidia",
      status: "Tesla not confirmed",
      amount: "$1,800",
    });
  });

  // One leg failed before it sent and the owner closed the other while it was held: the failure
  // won, and the receipt said "Not sent" for the whole plan, though the closed leg may have moved
  // money (codex on #29, 2026-12-01).
  it("never says Not sent of a plan with a leg closed beside one that failed", () => {
    const sheet = sheetOf(PLAN);
    const standing = planStanding(
      [
        { ...move({ status: "failed", failureKind: "funds" }), name: "Nvidia", key: "leg-1" },
        { ...move({ status: "done", closed: true }), name: "Tesla", key: "leg-2" },
      ],
      sheet,
    );
    expect(standing).toMatchObject({ kind: "failed", maybe: true });
    expect(rowOf(sheet, standing)).toMatchObject({ status: "Not confirmed", amount: null });
  });
});

describe("the fold: what a card leaves in the thread", () => {
  const sheet = sheetOf(BUY);

  it("leaves a landed move as its receipt: its past tense and its amount, nothing more", () => {
    expect(rowOf(sheet, { kind: "landed" })).toEqual({
      title: "Bought Nvidia",
      status: null,
      amount: "$250",
      muted: false,
      auto: false,
      action: null,
    });
  });

  it("leaves one that lands later arriving, and one nobody can confirm to check again", () => {
    expect(rowOf(sheet, { kind: "later" })).toMatchObject({ status: "Arriving", amount: "$250" });
    // How much is in question ends it, on its title's line, as every receipt's figure does, and
    // "Not confirmed" under its words says nobody can vouch for it yet. "A little" of a bet sold,
    // held, showed no figure (receipts-2 council, round 1); then, said quieter beside where it
    // stands, it read as another kind of row (round 2).
    expect(rowOf(sheet, { kind: "unsure", held: true })).toMatchObject({
      status: "Not confirmed",
      action: "check",
      amount: "$250",
    });
    expect(rowOf(sheet, { kind: "unsure", held: false })).toMatchObject({
      status: "Checking",
      amount: "$250",
    });
  });

  // Leading with the move, one not made would read at a glance as one that went; leading with
  // "Not sent", its first line alone didn't say which move (council round 2). The $400 asked,
  // greyed where money that moved stands, still read as money (council round 3): no figure. Its
  // logo in full colour still read as one bought (council round 4): greyed, why at its end. Then
  // its faded logo read as "disabled", and why at the far end as a thing apart (receipts-2
  // council): the words say what didn't happen, why right under them, the logo itself.
  it("says what didn't happen, and why under it, with no figure; declined is history", () => {
    expect(rowOf(sheet, { kind: "gone", how: "declined" })).toMatchObject({
      title: "Didn't buy Nvidia",
      status: "Declined",
      amount: null,
      muted: true,
    });
    const failed = { kind: "failed", reason: "The market is paused.", retry: false } as const;
    expect(rowOf(sheet, { ...failed, brief: "Market paused" })).toMatchObject({
      title: "Didn't buy Nvidia",
      status: "Market paused",
      amount: null,
      muted: false,
    });
    // Nothing more known: one line.
    expect(rowOf(sheet, { ...failed, brief: null })).toMatchObject({
      title: "Didn't buy Nvidia",
      status: null,
    });
  });

  it("turns the move by its verb, and keeps words led by no verb it knows as they are", () => {
    const failed = { kind: "failed", reason: "x", brief: "Not filled", retry: false } as const;
    const long = { ...sheet, verb: "long", asked: "Long BTC" };
    expect(rowOf(long, failed).title).toBe("Didn't go long BTC");
    const other = { ...sheet, verb: "allow", asked: "AI buildout picks" };
    expect(rowOf(other, failed)).toMatchObject({ title: "AI buildout picks", status: "Not sent" });
    expect(rowOf(other, { kind: "gone", how: "declined" })).toMatchObject({
      title: "AI buildout picks",
      status: "Declined",
    });
  });

  it("marks a move Auto ran within its budget, which never showed a sheet", () => {
    expect(rowOf(sheet, { kind: "landed" }, true).auto).toBe(true);
  });

  it("keeps a card in the dock while it waits, and while the owner's own moment plays", () => {
    expect(docked({ kind: "waiting" }, undefined)).toBe(true);
    expect(docked({ kind: "landed" }, undefined)).toBe(false);
    // Allowed here: it stays to say Bought, then leaves for the thread.
    expect(docked({ kind: "landed" }, "committed")).toBe(true);
    expect(docked({ kind: "waiting" }, "leaving")).toBe(false);
  });

  it("never lands the tick sooner than 600ms after the release", () => {
    const mark = RING_MS + TICK_MS;
    expect(markStartsAt(1_000, 1_050) + mark).toBe(1_000 + MIN_FLIGHT_MS);
    // A slow answer starts the mark at once.
    expect(markStartsAt(1_000, 2_400)).toBe(2_400);
  });
});
