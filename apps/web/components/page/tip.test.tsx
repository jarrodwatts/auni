// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { Tip } from "./page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const WARNING = "Money sent on a network it doesn't support can be lost";

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function draw() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  // As withdraw-review.tsx draws the exchange's network question: words that take no focus.
  await act(async () =>
    root!.render(
      <Tip tip={WARNING}>
        <p data-line>Your exchange takes USDC on Base?</p>
      </Tip>,
    ),
  );
  return host.querySelector<HTMLElement>("[data-line]")!;
}

const shown = () =>
  [...document.body.querySelectorAll("[role=tooltip]")].map((el) => el.textContent).join(" ");

async function tap(el: HTMLElement) {
  await act(async () => {
    for (const type of ["pointerdown", "pointerup"])
      el.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerType: "touch", isPrimary: true }),
      );
    el.click();
    await new Promise((then) => setTimeout(then, 50));
  });
}

// Every explanation the pages moved into a tip was out of reach on a phone: a tooltip opens on a
// hover or a focus, never a touch (2026-12-01 review).
describe("a tip on a touch screen", () => {
  it("shows its words on a tap, and shuts on another", async () => {
    const line = await draw();
    await tap(line);
    expect(shown()).toContain(WARNING);
    await tap(line);
    expect(shown()).not.toContain(WARNING);
  });

  // Tapping a receipt's View chat link opened its tip and never went anywhere (2026-12-01 codex).
  it("lets a link it explains go where it goes on a tap", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () =>
      root!.render(
        <Tip tip="Opens the chat this move came from">
          <a href="#chat" data-link>
            View chat
          </a>
        </Tip>,
      ),
    );
    // Whether the tap's click was let through, read after every handler has had it.
    let cancelled: boolean | null = null;
    const read = (event: Event) => {
      cancelled = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener("click", read);
    await tap(host.querySelector<HTMLElement>("[data-link]")!);
    window.removeEventListener("click", read);
    expect(cancelled).toBe(false);
  });

  it("still opens for a mouse that rests on it", async () => {
    const line = await draw();
    await act(async () => {
      line.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
      await new Promise((then) => setTimeout(then, 900));
    });
    expect(shown()).toContain(WARNING);
  });
});
