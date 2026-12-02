// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUY, CLOSE, LOSS, NEW_ADDRESS, SEND } from "./fixtures.test-data";
import { MoveSheet, type AllowResult, type MoveSheetProps } from "./move-sheet";
import type { Standing } from "./settle";
import { sheetOf } from "./sheet-model";

vi.mock("@/components/auth/pair-again", () => ({ PairAgain: () => null }));
vi.mock("@/components/apps/app-mark", () => ({ AppMark: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Direction.md 7.8, held against the real sheet: each case sends zero allows, an armed release
 * sends exactly one, and pressing again in flight sends none.
 */

let root: Root;
let host: HTMLDivElement;
let allow: ReturnType<typeof vi.fn<() => Promise<AllowResult>>>;

const waiting: Standing = { kind: "waiting" };

function show(over: Partial<MoveSheetProps> = {}, key = "one") {
  act(() =>
    root.render(
      <div>
        <textarea aria-label="Message Auni" />
        <MoveSheet
          key={key}
          model={sheetOf(BUY)}
          standing={waiting}
          front
          edge={0}
          docked={null}
          onMotion={() => undefined}
          onAllow={allow}
          onRetry={allow}
          onDecline={() => undefined}
          onClose={() => undefined}
          onEnd={() => undefined}
          onResize={() => undefined}
          onBringForward={() => undefined}
          onExpand={() => undefined}
          say={() => undefined}
          {...over}
        />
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
/** Held for `ms`, then let go. */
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
  allow = vi.fn(async (): Promise<AllowResult> => ({ kind: "sent" }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("no accidental allow", () => {
  it("a tap or click of any length under 500ms from an empty pill", () => {
    show();
    wait(600);
    for (const ms of [0, 50, 200, 450]) {
      hold(ms);
      click();
      wait(800);
    }
    expect(allow).not.toHaveBeenCalled();
  });

  // A second mouse button pressed mid-hold fires no pointerdown or pointerup of its own, only a
  // move: letting go of the first early, then of the second once full, sent (codex on #30).
  it("a mouse hold let go early while another button is still down", () => {
    show();
    wait(600);
    const mouse = { pointerType: "mouse" } as const;
    pointer("pointerdown", { ...mouse, button: 0, buttons: 1 });
    wait(100);
    pointer("pointermove", { ...mouse, button: 2, buttons: 3 });
    wait(100);
    pointer("pointermove", { ...mouse, button: 0, buttons: 2 });
    wait(500);
    pointer("pointerup", { ...mouse, button: 2, buttons: 0 });
    wait(800);
    expect(allow).not.toHaveBeenCalled();
    // A plain one still sends.
    pointer("pointerdown", { ...mouse, button: 0, buttons: 1 });
    pointer("pointermove", { ...mouse, button: -1, buttons: 1 });
    wait(520);
    pointer("pointerup", { ...mouse, button: 0, buttons: 0 });
    expect(allow).toHaveBeenCalledTimes(1);
  });

  it("a press under 300ms after a near miss", () => {
    show();
    wait(600);
    hold(480);
    // Pressed again at once, the fill is caught nearly full: still never under 300ms.
    hold(290);
    expect(allow).not.toHaveBeenCalled();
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
    expect(allow).not.toHaveBeenCalled();
  });

  it("Enter, Space, y or a typed in the composer", () => {
    show();
    wait(600);
    const box = host.querySelector("textarea")!;
    box.focus();
    for (const name of ["Enter", " ", "y", "a"]) {
      key(box, "keydown", name);
      wait(700);
      key(box, "keyup", name);
    }
    expect(allow).not.toHaveBeenCalled();
    // The sheet never took the keyboard.
    expect(document.activeElement).toBe(box);
  });

  it("a press that began before the sheet arrived, or within 500ms after", () => {
    show();
    wait(100);
    hold(900);
    click();
    wait(5_000);
    expect(allow).not.toHaveBeenCalled();
  });

  it("a scroll flick that starts on the pill", () => {
    show();
    wait(600);
    press();
    wait(80);
    pointer("pointercancel");
    wait(700);
    release();
    expect(allow).not.toHaveBeenCalled();
  });

  // A hold left down while the owner went to another tab or window could send on their return
  // (2026-12-01 codex review).
  it("a press left down while the page lost the owner", () => {
    show();
    wait(600);
    press();
    wait(200);
    act(() => window.dispatchEvent(new Event("blur")));
    wait(500);
    release();
    expect(allow).not.toHaveBeenCalled();
  });

  it("a mouse wheel turned while it is held", () => {
    show();
    wait(600);
    press();
    wait(200);
    act(() => window.dispatchEvent(new WheelEvent("wheel", { deltaY: 40 })));
    wait(500);
    release();
    expect(allow).not.toHaveBeenCalled();
  });

  it("sliding more than 10px off before release", () => {
    show();
    wait(600);
    press();
    wait(200);
    pointer("pointermove", { clientX: 400, clientY: 400 });
    wait(500);
    release();
    expect(allow).not.toHaveBeenCalled();
  });

  // "Let go to buy" is showing, and the owner changes their mind (council r2, hold-3-full): a
  // full pill still lets them off, and Decline's place says how from the press's start (council
  // r3, r4: a Decline faded mid-press read as a control gone dead): let go while it fills; once
  // full, a mouse or a finger drags off, a key's hold lets go on Escape.
  it("dragging off, or Escape, even once the pill is full", () => {
    const declined = vi.fn();
    show({ onDecline: declined });
    const hold = () => pill().closest<HTMLElement>('[data-part="hold"]')!;
    const says = (way: string) => host.querySelector(`[data-part="decline"] [data-says="${way}"]`);
    // Said only to the eye: a screen reader's Decline stays Decline.
    expect(says("let-go")?.textContent).toBe("Let go to cancel");
    expect(says("drag-off")?.textContent).toBe("Drag off to cancel");
    expect(says("drag-off")?.getAttribute("aria-hidden")).toBe("true");
    expect(says("escape")?.textContent).toBe("Escape to cancel");
    wait(600);
    press();
    expect(hold().dataset.pressed).toBe("pointer");
    wait(700);
    pointer("pointermove", { clientX: 400, clientY: 400 });
    release();
    wait(800);
    // Held from the keyboard, Escape lets go of the press alone: the card still waits.
    pill().focus();
    key(pill(), "keydown", " ");
    expect(hold().dataset.pressed).toBe("key");
    wait(700);
    key(pill(), "keydown", "Escape");
    key(pill(), "keyup", " ");
    wait(800);
    expect(allow).not.toHaveBeenCalled();
    expect(declined).not.toHaveBeenCalled();
    // With no press under way, Escape declines as before.
    key(pill(), "keydown", "Escape");
    expect(declined).toHaveBeenCalledTimes(1);
  });

  it("a card replaced or withdrawn by core mid-press, and a new card waits afresh", () => {
    show();
    wait(600);
    press();
    wait(200);
    show({ standing: { kind: "gone", how: "replaced" } });
    wait(500);
    release();
    expect(allow).not.toHaveBeenCalled();
    // Core's new card is a new sheet: its own 500ms first.
    show({}, "two");
    hold(700);
    expect(allow).not.toHaveBeenCalled();
  });

  // A plan's read found it short of money while the pill was held: Add money took the pill's
  // place, but the press stayed armed under the finger, and its release sent (codex on #29).
  it("a press whose pill gave way to the way on before release", () => {
    show();
    wait(600);
    press();
    wait(200);
    show({ instead: { label: "Add money", reason: "$12 short", act: () => undefined } });
    wait(500);
    release();
    expect(allow).not.toHaveBeenCalled();
  });

  it("sends exactly one on an armed release, and none for pressing again in flight", async () => {
    show();
    wait(600);
    hold(520);
    expect(allow).toHaveBeenCalledTimes(1);
    await act(async () => {
      await Promise.resolve();
    });
    hold(600);
    click();
    wait(600);
    click();
    expect(allow).toHaveBeenCalledTimes(1);
  });
});

describe("what the sheet shows", () => {
  // Found in review of the old card: a permission naming a token by its maker's 200-letter name
  // was clipped at phone width while Allow showed. Its details wrap it whole.
  it("wraps a word too long for its details rather than clipping it", () => {
    const token = "A".repeat(200);
    const model = sheetOf(BUY);
    show({
      model: {
        ...model,
        details: [
          { label: "Leaves", value: `It lets 0x2222…2222 spend your ${token}.`, prose: true },
        ],
      },
    });
    const value = [...host.querySelectorAll('[data-part="details"] p')].find((line) =>
      line.textContent?.includes(token),
    );
    expect(value?.className).toContain("break-words");
  });

  // A close that takes the position's stops with it says so as a row of its details, as Halo's
  // board draws it, never as a line of words to read (move-sheet-2 r1).
  it("shows a close's stops going with it as a row of its details", () => {
    show({ model: sheetOf(CLOSE) });
    const rows = [...host.querySelectorAll('[data-part="details"] dl > div')].map((row) =>
      [...row.children].map((cell) => cell.textContent),
    );
    expect(rows).toContainEqual(["Stop-loss, take-profit", "Cancel on close"]);
  });

  // A send showed only the address's ends at rest, which an address planted to look like it
  // shares; the whole of it was in the details, which the hold never needs (2026-12-01 review).
  it("shows the whole address money leaves to at rest, in groups of four", () => {
    for (const model of [sheetOf(LOSS), sheetOf(SEND, NEW_ADDRESS)]) {
      show({ model });
      const top = host.querySelector('[data-part="top"]')!;
      const address = model.to[0]!;
      expect(top.textContent?.replace(/\s+/gu, "")).toContain(address);
      const groups = [...top.querySelectorAll("[data-group]")].map((group) => group.textContent);
      // An EVM address's 0x is set apart, before its groups of four.
      const prefix = top.querySelector("[data-prefix]")?.textContent ?? "";
      expect(prefix + groups.join("")).toBe(address);
      expect(groups.every((group) => group?.length === 4)).toBe(true);
      expect(host.querySelector("section")?.getAttribute("aria-label")).toContain(address);
    }
    show({ model: sheetOf(BUY) });
    expect(host.querySelector('[data-part="top"] [data-group]')).toBeNull();
  });

  // A withdrawal from chat named its network but no longer asked, as Withdraw does, whether the
  // other side takes it there, though money sent on one it doesn't is lost (codex on #29).
  it("asks at rest whether the other side takes the money on that network", () => {
    show({ model: sheetOf(SEND, NEW_ADDRESS) });
    const top = host.querySelector('[data-part="top"]')!;
    expect(top.textContent).toContain("Your exchange must take USDC on Base.");
    expect(host.querySelector("section")?.getAttribute("aria-label")).toContain(
      "Your exchange must take USDC on Base.",
    );
  });

  it("reads to a screen reader as what it is, then how to hold it", () => {
    show();
    expect(host.querySelector("section")?.getAttribute("aria-label")).toBe(
      "Buy Nvidia, $250, about 1.43 NVDA",
    );
    const how = host.querySelector(`#${CSS.escape(pill().getAttribute("aria-describedby") ?? "")}`);
    expect(how?.textContent).toBe("press and hold, then release");
    expect(pill().textContent).toContain("Hold to buy");
  });

  it("has no middle dots or em dashes, and no audio element", () => {
    show();
    expect(host.innerHTML).not.toMatch(/[·—]|<audio/u);
  });
});

describe("what a sheet says once it answers", () => {
  /** Lets the sheet's timers and core's answers run for `ms`. */
  const run = async (ms: number) => {
    for (let left = ms; left > 0; left -= 100) {
      wait(100);
      await act(async () => {
        await Promise.resolve();
      });
    }
  };
  const failed: Standing = {
    kind: "failed",
    reason: "A network blip stopped it.",
    brief: "network blip",
    retry: true,
  };

  // A slow retry drew "Not sent" again for the attempt still on its way, then offered Hold to
  // retry again, and a second request went (2026-12-01 review).
  it("never draws the last failure again while a retry is on its way", async () => {
    show();
    wait(600);
    hold(520);
    await run(200);
    show({ standing: failed });
    await run(4_000);
    expect(pill().textContent).toContain("Hold to retry");
    let answer: (result: AllowResult) => void = () => undefined;
    const retry = vi.fn(() => new Promise<AllowResult>((resolve) => (answer = resolve)));
    show({ standing: failed, onRetry: retry });
    hold(520);
    expect(retry).toHaveBeenCalledTimes(1);
    await run(4_000);
    // Still on its way: no cross, no reason, no Hold to retry.
    expect(host.querySelector('[data-word="failed"]')?.getAttribute("style") ?? "").not.toContain(
      "visible",
    );
    hold(520);
    expect(retry).toHaveBeenCalledTimes(1);
    answer({ kind: "sent" });
    await run(100);
    show({ standing: { kind: "sending" }, onRetry: retry });
    expect(retry).toHaveBeenCalledTimes(1);
  });

  // Allowed here, held, then closed on another device before this sheet folded: nothing ended it,
  // and it stayed docked over the row that says it isn't confirmed (codex on #30, 2026-12-01).
  it("folds into its row when the owner closes it elsewhere while it flies", async () => {
    const end = vi.fn();
    show({ onEnd: end });
    wait(600);
    hold(520);
    await run(200);
    show({ standing: { kind: "unsure", held: true }, onEnd: end });
    await run(500);
    show({ standing: { kind: "closed" }, onEnd: end });
    await run(3_000);
    expect(end).toHaveBeenCalledWith("unsure");
    const shown = (word: string) =>
      host.querySelector(`[data-word="${word}"]`)?.getAttribute("style") ?? "";
    expect(shown("unconfirmed")).toContain("visible");
    expect(shown("done")).not.toContain("visible");
  });

  // "Pair this device again" sat in the reason line while its steps were in the hidden details.
  it("puts the way to pair again where the owner can reach it", async () => {
    allow.mockResolvedValue({
      kind: "refused",
      reason: "Pair this device again to allow this.",
      pairAgain: true,
    });
    show();
    wait(600);
    hold(520);
    await run(1_000);
    const way = [...host.querySelectorAll("button")].find(
      (button) => button.textContent === "Pair this device again to allow this.",
    );
    expect(way).toBeDefined();
    expect(way!.closest("[aria-hidden=true]")).toBeNull();
    act(() => way!.click());
    expect(way!.getAttribute("aria-expanded")).toBe("true");
  });

  it("sinks at once when core says it was decided elsewhere before the allow got there", async () => {
    const end = vi.fn();
    allow.mockResolvedValue({ kind: "gone" });
    show({ onEnd: end });
    wait(600);
    hold(520);
    await run(100);
    expect(end).toHaveBeenCalledWith("gone");
  });

  it("offers its way on in place of the hold while it can't be allowed", () => {
    const act_ = vi.fn();
    show({ instead: { label: "Check again", reason: "Couldn't check this address", act: act_ } });
    expect(pill().closest('[data-part="hold"]')?.className).toContain("hidden");
    const way = [...host.querySelectorAll("button")].find((b) => b.textContent === "Check again");
    act(() => way!.click());
    expect(act_).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Couldn't check this address");
    wait(600);
    hold(600);
    expect(allow).not.toHaveBeenCalled();
  });

  // The fill carried Tailwind's translate classes, which add to the transform the motion writes,
  // so it sat a pill's width off for the whole hold (2026-12-01 e2e, F1). jsdom has no CSS, so
  // the classes themselves are what this can see.
  it("leaves where the fill starts to its motion alone", () => {
    show();
    for (const part of ["fill", "bloom"])
      expect(host.querySelector(`[data-part="${part}"]`)?.className).not.toMatch(/translate/u);
  });
});

// Escape declined the sheet even while its details were open, where it should shut them: the
// innermost thing first (2026-12-01 review).
describe("Escape", () => {
  it("shuts open details first, and declines only once they are shut", () => {
    const decline = vi.fn();
    show({ onDecline: decline });
    wait(600);
    const face = host.querySelector<HTMLButtonElement>('[data-part="top"] [aria-expanded]')!;
    act(() => face.click());
    expect(face.getAttribute("aria-expanded")).toBe("true");
    key(face, "keydown", "Escape");
    expect(face.getAttribute("aria-expanded")).toBe("false");
    expect(decline).not.toHaveBeenCalled();
    key(face, "keydown", "Escape");
    expect(decline).toHaveBeenCalledTimes(1);
    expect(allow).not.toHaveBeenCalled();
  });
});

describe("the other ways a hold sends", () => {
  it("Space held on the focused pill, then let go", () => {
    show();
    wait(600);
    key(pill(), "keydown", " ");
    wait(520);
    key(pill(), "keyup", " ");
    expect(allow).toHaveBeenCalledTimes(1);
  });

  it("a screen reader's double activation within 4s, and never one alone", () => {
    show();
    wait(600);
    click();
    wait(4_100);
    click();
    expect(allow).not.toHaveBeenCalled();
    wait(1_000);
    click();
    expect(allow).toHaveBeenCalledTimes(1);
  });
});
