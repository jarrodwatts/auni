// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BUY } from "./fixtures.test-data";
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
          edge={false}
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
    const value = [...host.querySelectorAll("dd")].find((dd) => dd.textContent?.includes(token));
    expect(value?.className).toContain("break-words");
  });

  it("reads to a screen reader as what it is, then how to hold it", () => {
    show();
    expect(host.querySelector("section")?.getAttribute("aria-label")).toBe(
      "Buy Nvidia, $250, about 1.4297 shares",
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
