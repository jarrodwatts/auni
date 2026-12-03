// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Withdrawal } from "@/lib/data/withdrawals";

import { WithdrawReview } from "./withdraw-review";

const decide = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data/actions", () => ({
  decideAction: decide,
  readAction: vi.fn(async () => null),
  NOT_REACHED: "Couldn't reach Auni.",
}));
vi.mock("@/components/auth/pair-again", () => ({
  PairAgain: () => null,
  mustPairAgain: () => false,
}));
vi.mock("@/components/brand/marks", () => ({ AssetLogo: () => null }));
vi.mock("./place-mark", () => ({ PlaceMark: () => null }));
vi.mock("@/components/personalization/use-me", () => ({ useMe: () => ({ name: "Sam" }) }));
vi.mock("@/components/money/money-sheet", () => ({
  AddressBlock: () => null,
  CoinCaption: ({ children }: { readonly children: unknown }) => <p>{children as never}</p>,
  MoneySheetBody: ({ children }: { readonly children: unknown }) => <div>{children as never}</div>,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Withdraw sent on a single tap after its review, where every money card takes a hold (stack
 * review, 2026-12-01). Its commit is now the card's own pill, so direction.md 7.8 holds for it
 * too: each case below sends zero allows, and an armed release sends exactly one.
 */

const WITHDRAWAL = {
  action: {
    id: "7d0c0000-0000-4000-8000-000000000001",
    status: "awaiting_permission",
    amountUsd: "120",
    details: { network: "Monad", arrives: "In seconds" },
  },
  review: {
    address: "0x8ba1f109551bD432803012645Ac136ddd64DBA72",
    network: "monad",
    destination: "exchange",
    newAddress: false,
    lookalike: null,
  },
} as unknown as Withdrawal;

let root: Root;
let host: HTMLDivElement;
const sent = vi.fn();

function show(withdrawal: Withdrawal = WITHDRAWAL) {
  act(() =>
    root.render(
      <div>
        <input aria-label="Amount" />
        <WithdrawReview withdrawal={withdrawal} onSent={sent} />
      </div>,
    ),
  );
}

const pill = () => host.querySelector<HTMLButtonElement>("[data-pill]")!;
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
  decide.mockReset();
  decide.mockImplementation(async () => ({ ...WITHDRAWAL.action, status: "running" }));
  sent.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("Withdraw's commit is the hold, and never an accident", () => {
  it("is the hollow pill, never a button that sends on a tap", () => {
    show();
    expect(pill().textContent).toContain("Hold to withdraw");
    expect(host.textContent).not.toMatch(/Withdraw \$/u);
  });

  // The warning that money sent on a network the exchange doesn't take is lost sat in a tooltip,
  // out of sight before the hold that sends it (2026-12-01 review and codex). The Halo council
  // (2026-12-02) found the sentence told what the scene shows, so the coin is named under itself,
  // in words at rest by the hold, and a screen reader hears the whole question.
  // It then went to screen readers only, and a sighted owner held to send without seeing it
  // (codex on #34): the question is in sight, by the hold.
  it("names in words, in sight, what the other side must take", () => {
    show();
    const asked = [...host.querySelectorAll("p")].find((line) =>
      line.textContent?.includes("Your exchange must take USDC on Monad."),
    );
    expect(asked).toBeDefined();
    expect(asked?.closest(".sr-only")).toBeNull();
    expect(host.querySelector(".sr-only")?.textContent ?? "").not.toContain("must take");
  });

  // A lookalike's warning took the question's place, though they guard different mistakes: a
  // right address can still be an exchange that doesn't take USDC there (codex on #34).
  it("asks it beside a lookalike's warning too", () => {
    show({
      ...WITHDRAWAL,
      review: { ...WITHDRAWAL.review, lookalike: "0x8ba1f109551bD432803012645Ac136ddd64DBA73" },
    } as unknown as Withdrawal);
    expect(host.textContent).toContain("an address you sent to before");
    expect(host.textContent).toContain("Your exchange must take USDC on Monad.");
  });

  // A withdrawal moved between networks showed what leaves and its fee, but not what lands or
  // when, as the bridge quoted it (codex on #34).
  it("says what lands and when, of one moved between networks", () => {
    show({
      ...WITHDRAWAL,
      action: {
        ...WITHDRAWAL.action,
        details: {
          network: "Base",
          arrives: "In about a minute",
          fee: "$1.25",
          landsUsd: "118.75",
        },
      },
    } as unknown as Withdrawal);
    expect(host.textContent).toContain("About $118.75 arrives in about a minute");
    expect(host.textContent).toContain("$1.25 fee");
  });

  // Withdraw asked only when it knew whose the place was, and a chat's send asks always: the two
  // now ask one question, in one set of words (codex on #29).
  it("asks it of a place it can't name too, in the money sheet's words", () => {
    show({ ...WITHDRAWAL, review: { ...WITHDRAWAL.review, destination: null } });
    expect(host.textContent).toContain("That address must take USDC on Monad.");
  });

  // Its fill carried Tailwind's translate classes, which add to the transform the motion writes,
  // so it sat a pill's width off for the whole hold (2026-12-01 e2e, F1).
  it("leaves where its fill starts to its motion alone", () => {
    show();
    for (const part of ["fill", "bloom"])
      expect(document.querySelector(`[data-part="${part}"]`)?.className).not.toMatch(/translate/u);
  });

  it("a tap or click of any length under 500ms from an empty pill", () => {
    show();
    wait(600);
    for (const ms of [0, 50, 200, 450]) {
      hold(ms);
      click();
      wait(800);
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it("a press under 300ms after a near miss", () => {
    show();
    wait(600);
    hold(480);
    hold(290);
    expect(decide).not.toHaveBeenCalled();
  });

  it("a double-click or double-tap", () => {
    show();
    wait(600);
    hold(60);
    click();
    wait(80);
    hold(60);
    click();
    wait(5_000);
    expect(decide).not.toHaveBeenCalled();
  });

  it("Enter, Space, y or a typed in a field", () => {
    show();
    wait(600);
    const field = host.querySelector("input")!;
    field.focus();
    for (const name of ["Enter", " ", "y", "a"]) {
      key(field, "keydown", name);
      wait(700);
      key(field, "keyup", name);
    }
    expect(decide).not.toHaveBeenCalled();
  });

  it("a press that began as the review showed, or within 500ms after", () => {
    show();
    wait(100);
    hold(900);
    click();
    wait(5_000);
    expect(decide).not.toHaveBeenCalled();
  });

  it("a scroll flick that starts on the pill", () => {
    show();
    wait(600);
    press();
    wait(80);
    pointer("pointercancel");
    wait(700);
    release();
    expect(decide).not.toHaveBeenCalled();
  });

  it("sliding more than 10px off before release", () => {
    show();
    wait(600);
    press();
    wait(200);
    pointer("pointermove", { clientX: 400, clientY: 400 });
    wait(500);
    release();
    expect(decide).not.toHaveBeenCalled();
  });

  it("sends exactly one allow on an armed release, and none for pressing again", async () => {
    show();
    wait(600);
    hold(520);
    expect(decide).toHaveBeenCalledTimes(1);
    expect(decide).toHaveBeenCalledWith(WITHDRAWAL.action.id, "allow");
    hold(600);
    click();
    wait(600);
    click();
    await act(async () => {
      await Promise.resolve();
    });
    expect(decide).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it("Space held on the focused pill, then let go", () => {
    show();
    wait(600);
    key(pill(), "keydown", " ");
    wait(520);
    key(pill(), "keyup", " ");
    expect(decide).toHaveBeenCalledTimes(1);
  });

  it("a screen reader's double activation within 4s, and never one alone", () => {
    show();
    wait(600);
    click();
    wait(4_100);
    click();
    expect(decide).not.toHaveBeenCalled();
    wait(1_000);
    click();
    expect(decide).toHaveBeenCalledTimes(1);
  });
});
