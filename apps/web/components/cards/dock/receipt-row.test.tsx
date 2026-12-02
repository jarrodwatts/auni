// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LiveLeg } from "@/lib/data/proposals";

import { buzz } from "./feedback";
import { BUY, CLOSE, FUNDED, PLAN, SELL, STAKE, STOPS } from "./fixtures.test-data";
import { MoveReceipt } from "./receipt-row";

const retry = vi.hoisted(() => ({
  action: vi.fn(() => new Promise<never>(() => undefined)),
  proposal: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock("@/lib/data/actions", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/actions")>()),
  retryAction: retry.action,
}));
vi.mock("@/lib/data/proposals", async (actual) => ({
  ...(await actual<typeof import("@/lib/data/proposals")>()),
  retryProposal: retry.proposal,
}));
vi.mock("./feedback", async (actual) => ({
  ...(await actual<typeof import("./feedback")>()),
  buzz: vi.fn(),
}));
const openReport = vi.hoisted(() => vi.fn());
vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({
    openSettings: () => undefined,
    openAddMoney: () => undefined,
    openReport,
  }),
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
/** What the receipt's own button says, as a screen reader hears it: its name, then where it stands. */
const said = () => {
  const described = row().getAttribute("aria-describedby");
  const status = described ? document.getElementById(described)?.textContent : "";
  return `${row().textContent} ${status ?? ""}`;
};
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
// receipt said "Buying", and opened, offered neither Check again nor Dismiss for the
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
    expect(said()).toContain("Not confirmed");
    act(() => row().click());
    expect(host.querySelector("[data-check-status]")?.textContent).toBe("Check again");
  });
});

// A bridge before the buys held for the owner left the buys queued behind it: the receipt said
// "Buying", and opened, offered nothing to do for the bridge, so the plan could never end
// (codex on #29).
describe("a plan whose funding move is held for the owner", () => {
  it("says it isn't confirmed, and offers the move's check and dismiss when opened", () => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    const queued = { status: "running", phase: "queued", started: false } as const;
    client.setQueryData(["proposal", FUNDED.proposalId], {
      legs: [
        leg("move-1", {
          status: "running",
          phase: "needs_owner",
          held: true,
          error: "The bridge never answered.",
        }),
        leg("leg-1", queued),
        leg("leg-2", queued),
      ],
      funding: null,
      runs: 3,
    });
    act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <MoveReceipt card={FUNDED} />
        </QueryClientProvider>,
      ),
    );
    expect(said()).toContain("Not confirmed");
    act(() => row().click());
    const bridge = host.querySelector('[data-row="move-1"]')!;
    expect(bridge.textContent).toContain("Check again");
    expect(bridge.textContent).toContain("Dismiss");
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
    expect(said()).toContain("Buy Nvidia");
    expect(said()).toContain("Dismissed");
    expect(said()).not.toContain("Bought");
    expect(amount()).toBeNull();
    // History is the same row faded: a receipt's own mark, words and room, never a smaller logo,
    // words further left and a shorter row (receipts-2 council).
    expect(row().className).toContain("text-body");
    expect(row().className).toContain("text-ink-2");
    const marks = host.querySelector("[data-receipt] [data-marks]")!;
    expect(marks.parentElement!.className).toContain("opacity-45");
    expect(marks.firstElementChild!.firstElementChild!.getAttribute("style")).toContain("28px");
    act(() => row().click());
    expect(host.textContent).toContain("Auni kept no record of what came back");
  });

  it("totals a plan by the legs that landed, and opened, marks the closed one", () => {
    show([
      leg("leg-1", { filledUsd: "1800" }),
      leg("leg-2", { closed: true, error: "You dismissed this card." }),
    ]);
    expect(said()).toContain("Bought Nvidia");
    expect(said()).toContain("Tesla not confirmed");
    expect(amount()).toBe("$1,800");
    act(() => row().click());
    const tesla = host.querySelector('[data-row="leg-2"]')!;
    expect(tesla.textContent).toContain("Closed, not confirmed");
    expect(tesla.textContent).not.toContain("Bought");
  });
});

// Try again on a receipt ran the move again on a single tap, where every other act that sends
// money in Auni is the hold (2026-12-01 review). It is now the same pill, so direction.md 7.8
// holds for it: each case below sends nothing, and an armed release sends exactly one.
describe("Try again on a receipt", () => {
  const face = () => host.querySelector<HTMLElement>("[data-receipt]")!;
  const pill = () => face().querySelector<HTMLButtonElement>("[data-pill]")!;
  const pointer = (type: string, init: PointerEventInit = {}) =>
    act(() => {
      pill().dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: "touch",
          button: 0,
          isPrimary: true,
          ...init,
        }),
      );
    });
  const press = () => pointer("pointerdown");
  const release = () => pointer("pointerup");
  const click = () => act(() => pill().click());
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const key = (target: Element, type: "keydown" | "keyup", name: string) =>
    act(() => {
      target.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
    });
  const hold = (ms: number) => {
    press();
    wait(ms);
    release();
  };

  /** A buy that didn't go through on a network blip, which core runs again on a retry. */
  function showFailed() {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    client.setQueryData(["action", BUY.actionReference], {
      id: BUY.actionReference,
      status: "failed",
      phase: null,
      error: "The network dropped the request.",
      failureKind: "glitch",
      retryable: true,
      attempts: 1,
      run: {},
      txs: [],
    });
    act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <textarea aria-label="Message Auni" />
          <MoveReceipt card={BUY} />
        </QueryClientProvider>,
      ),
    );
    act(() => row().click());
    return client;
  }

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "performance",
        "Date",
      ],
    });
    retry.action.mockClear();
    retry.proposal.mockClear();
    vi.mocked(buzz).mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it("is the hollow pill, Hold to retry, never a button that runs it on a tap", () => {
    showFailed();
    expect(face().textContent).not.toContain("Try again");
    expect(pill().textContent).toContain("Hold to retry");
  });

  it("a tap or click of any length under 500ms", () => {
    showFailed();
    wait(600);
    for (const ms of [0, 50, 200, 450]) {
      hold(ms);
      click();
      wait(800);
    }
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("a press under 300ms after a near miss", () => {
    showFailed();
    wait(600);
    hold(480);
    hold(290);
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("a double-click or double-tap", () => {
    showFailed();
    wait(600);
    hold(60);
    click();
    wait(80);
    hold(60);
    click();
    wait(5_000);
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("Enter, Space, y or a typed in the composer", () => {
    showFailed();
    wait(600);
    const box = host.querySelector("textarea")!;
    box.focus();
    for (const name of ["Enter", " ", "y", "a"]) {
      key(box, "keydown", name);
      wait(700);
      key(box, "keyup", name);
    }
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("a press within 500ms of it showing", () => {
    showFailed();
    wait(100);
    hold(900);
    click();
    wait(5_000);
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("runs it again exactly once on an armed release, and never for pressing again", () => {
    showFailed();
    wait(600);
    hold(520);
    expect(retry.action).toHaveBeenCalledTimes(1);
    expect(retry.action).toHaveBeenCalledWith(BUY.actionReference, 1);
    expect(pill().textContent).toContain("Trying again");
    hold(600);
    click();
    wait(600);
    click();
    expect(retry.action).toHaveBeenCalledTimes(1);
  });

  // A press held as the row's Try again went away (the move ran again from elsewhere) kept its
  // timer and its window listeners: the pill buzzed armed after it was gone (codex on #31).
  it("ends a press there when the pill goes away under it", () => {
    const client = showFailed();
    wait(600);
    press();
    wait(100);
    act(() =>
      client.setQueryData(["action", BUY.actionReference], {
        ...client.getQueryData<object>(["action", BUY.actionReference]),
        status: "running",
        phase: "sending",
      }),
    );
    wait(1);
    expect(face().querySelector("[data-pill]")).toBeNull();
    wait(800);
    act(() => window.dispatchEvent(new Event("blur")));
    expect(buzz).not.toHaveBeenCalled();
    expect(retry.action).not.toHaveBeenCalled();
  });

  it("holds a plan's failed leg the same way", () => {
    show([
      leg("leg-1", { filledUsd: "1800" }),
      leg("leg-2", { status: "failed", failureKind: "glitch", retryable: true }),
    ]);
    act(() => row().click());
    wait(600);
    hold(200);
    click();
    wait(800);
    expect(retry.proposal).not.toHaveBeenCalled();
    hold(520);
    expect(retry.proposal).toHaveBeenCalledTimes(1);
  });
});

// The old card offered Report a problem on a move that failed in a way that may be Auni's fault or
// an app's; its receipt offered only what could help, so the owner couldn't write that move up
// from the chat (codex on #29, 2026-12-01).
describe("a receipt for a move that failed", () => {
  const showFailed = (failureKind: string) => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    client.setQueryData(["action", BUY.actionReference], {
      id: BUY.actionReference,
      status: "failed",
      phase: null,
      error: "The swap reverted.",
      failureKind,
      retryable: false,
      attempts: 1,
      run: {},
      txs: [],
    });
    act(() =>
      root.render(
        <QueryClientProvider client={client}>
          <MoveReceipt card={BUY} />
        </QueryClientProvider>,
      ),
    );
    act(() => row().click());
  };
  const report = () =>
    [...host.querySelectorAll("button")].find(
      (button) => button.textContent === "Report a problem",
    );

  it("offers to report one that may be Auni's fault or an app's, about that move", () => {
    openReport.mockClear();
    showFailed("unknown");
    act(() => report()!.click());
    expect(openReport).toHaveBeenCalledWith({ action: BUY.actionReference });
  });

  it("offers no report for what is nobody's bug, a blip or a price that moved", () => {
    showFailed("glitch");
    expect(report()).toBeUndefined();
  });

  // The old row read "Buy Nvidia  Not sent" with a red cross and nothing at its end, so how much
  // never showed; and why only once opened (the council, 2026-12-02). Then "Not sent" over "Buy
  // Nvidia, venue refused it": its first line alone didn't say which move (council round 2).
  // Then the $250 asked, greyed where money that moved stands, still read as money that moved
  // (council round 3): the owner's own words above it say what was asked. Then its logo, in full
  // colour, still read as a buy at a glance, and its second line made it the one receipt of two
  // (council round 4): greyed, why at its end where money would be. Then greyed, Coinbase's
  // mark was a grey ring and dot, a radio button (receipts-2 council, round 1); faded in its own
  // colours, it read as "disabled", and why at the far end as a thing apart (round 2): its words
  // carry "didn't", why right under them, its logo whole.
  it("says what didn't happen, why under it, its logo whole, and ends in no figure", () => {
    showFailed("rule");
    // What didn't happen leads, so it can't pass for a buy that went.
    expect(said()).toBe("Didn't buy Nvidia Not accepted");
    expect(amount()).toBeNull();
    const why = document.getElementById(row().getAttribute("aria-describedby")!)!;
    expect(why.className).toContain("row-start-2");
    expect(why.className).toContain("col-start-2");
    expect(why.className).toContain("text-ink-2");
    const marks = host.querySelector("[data-receipt] [data-marks]")!;
    expect(marks.parentElement!.className).not.toContain("opacity");
    expect(marks.className).not.toContain("opacity");
  });
});

/** A lone move's receipt, read from core as `status`. */
function showAction(card: typeof BUY, over: Record<string, unknown> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["action", card.actionReference], {
    id: card.actionReference,
    status: "done",
    phase: null,
    error: null,
    failureKind: null,
    retryable: false,
    attempts: 1,
    run: {},
    txs: [],
    ...over,
  });
  act(() =>
    root.render(
      <QueryClientProvider client={client}>
        <MoveReceipt card={card} />
      </QueryClientProvider>,
    ),
  );
}

const receipt = () => host.querySelector("[data-receipt]")?.textContent ?? "";

// Cash brought home from a venue names no amount in its card's receipt, as a fee takes a little
// on the way; its row ended in nothing, and the owner had to look back at what they asked for.
describe("a receipt for cash carried between the owner's own places", () => {
  it("says the amount the owner allowed to move, as its sheet did", () => {
    showAction({
      ...BUY,
      flow: "move" as const,
      card: {
        ...BUY.card,
        title: "Bring cash back from Hyperliquid",
        receipt: { title: "Back in your wallet", detail: null, amount: null },
      },
    });
    expect(receipt()).toContain("Back in your wallet$250");
    expect(amount()).toBe("$250");
  });
});

// "Set ETH take-profit at $3,050" ended in nothing, and the column of figures broke there
// (council round 2); then its price stood in the column, faint, and read as $3,050 moved beside
// "Opened 2x ETH short $400" (council round 3).
describe("a receipt for a move that moves no money", () => {
  it("says its price in its words, and ends in no figure", () => {
    showAction({
      ...STOPS,
      card: {
        ...STOPS.card,
        receipt: { title: "Set ETH take-profit at $3,050", detail: null, amount: null },
      },
    });
    expect(receipt()).toContain("Set ETH take-profit at $3,050");
    expect(amount()).toBeNull();
  });
});

// "Closed 50% of BTC long $529.40" beside "Stop-loss closed ETH short -$76.51" could be read as
// the gain it made (council round 3); "$529.40 back" then put a word in the column of figures
// (council round 4). A gain or loss wears its sign, as Halo sets one; money that moved, none.
describe("a receipt for a position closed", () => {
  it("ends in the money that came back, unsigned, and nothing after it", () => {
    showAction({ ...CLOSE, card: { ...CLOSE.card, receipt: { ...CLOSE.card.receipt } } });
    expect(amount()).toBe("$573.34");
    expect(receipt()).not.toContain("back");
  });

  // "$1,000", "$529.40" and "−$76.51" stood in one column, and a reread couldn't say which was
  // paid in and which came back (receipts-2 council): one tap says.
  it("says one tap away what its figure is: money that came back, and to where", () => {
    showAction(CLOSE);
    act(() => row().click());
    expect(receipt()).toContain("Came back to your exchange cash");
  });

  it("says one tap away of money a move put in that it was paid in", () => {
    showAction(BUY);
    act(() => row().click());
    expect(receipt()).toContain("Paid in");
  });

  it("says nothing more of money a sale brought back, whose verb says it", () => {
    showAction(SELL);
    expect(receipt()).not.toContain("back");
  });
});

// "Staked 40 MON with Kintsu $15.38" put an unlabelled worth where what moved stands, though
// the owner asked for 40 MON (council round 3).
describe("a receipt for a coin moved as itself", () => {
  it("ends in the coin it moved, its words no longer saying it, its worth one tap away", () => {
    showAction(STAKE);
    expect(row().textContent).toBe("Staked with Kintsu");
    expect(amount()).toBe("60 MON");
    // Kintsu has no art: the coin's mark alone, never Monad's under a "K" (receipts-2 council).
    const marks = host.querySelector("[data-receipt] [data-marks]")!;
    expect(marks.children).toHaveLength(1);
    expect(marks.textContent).toBe("");
    // Its count, then the coin a step quieter (council round 4).
    expect(host.querySelector('[data-part="amount"] .text-ink-2')?.textContent).toBe("MON");
    act(() => row().click());
    expect(receipt()).toContain("Worth $24.30 at the time");
  });

  it("keeps dollars where it moved dollars", () => {
    showAction(BUY);
    expect(row().textContent).toBe("Bought Nvidia");
    expect(amount()).toBe("$250");
  });
});

// "Sell Fed cut rates in December" read as one phrase, "Sell Fed" its verb (council round 3).
describe("a receipt for a bet", () => {
  it("names its market whole and set apart, so its verb reads as the verb", () => {
    showAction(SELL);
    expect(receipt()).toBe("Sold \u201cFed cut rates in December\u201d$191.68");
  });
});

// "Not confirmed", Dismiss and Check again shared one ~300px line on a phone, and the amount
// stood over the two buttons on a desk (council round 3). Then the two stood at the stub's far
// end on a row of their own, a second axis in a stub read down its left (council round 4). Then
// "a little" of a bet, held, showed no figure at all (receipts-2 council, round 1); said quieter
// beside where it stands, it read as another kind of row (round 2): it ends the title's line, in
// ink, as every receipt's figure does.
describe("a receipt for a move nobody can confirm", () => {
  it("ends in what it asked, says where it stands under its words, its two ways under that", () => {
    showAction(SELL, { status: "running", phase: "needs_owner" });
    expect(said()).toBe("Sell \u201cFed cut rates in December\u201d Not confirmed");
    expect(amount()).toBe("$191.68");
    const why = document.getElementById(row().getAttribute("aria-describedby")!)!;
    expect(why.className).toContain("row-start-2");
    expect(why.className).toContain("text-ink-2");
    const check = host.querySelector("[data-check-status]")!;
    expect(check.textContent).toBe("Check again");
    // Its own row, at the words' edge: the main thing first, the other way after it.
    const own = check.parentElement?.parentElement;
    expect(own?.className).toContain("row-start-3");
    expect(own?.className).toContain("col-start-2");
    expect(own?.className).not.toContain("justify-end");
    expect(check.className).toContain("auni-touch-target");
    expect(check.nextElementSibling?.textContent).toBe("Dismiss");
  });
});
