// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Waking } from "./waking";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const status = () => host.querySelector('[role="status"]')?.getAttribute("aria-label");

describe("waiting for Auni", () => {
  it("shows the boot shell while the page asks who this browser is", () => {
    act(() => root.render(<Waking />));
    expect(status()).toBe("Opening Auni");
    expect(host.querySelector("h1")).toBeNull();
    // Auni alone, waking for the owner: no words under it, and the whole an image to a screen
    // reader.
    expect(host.querySelector("p")).toBeNull();
    expect(host.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Auni");
  });

  it("says Auni is starting under the opening's Auni, and where to look once it runs long", () => {
    act(() => root.render(<Waking step="starting" />));
    expect(status()).toBe("Starting Auni");
    // The same Auni as the opening's, waking, with the start's title under it.
    expect(host.querySelector('[role="img"]')?.getAttribute("aria-label")).toBe("Auni");
    expect(host.querySelector("h1")?.textContent).toBe("Starting Auni");
    act(() => void vi.advanceTimersByTime(12_000));
    // Nothing more under it while it starts as a start should.
    expect(host.querySelector("p")).toBeNull();
    expect(host.textContent).not.toContain("auni doctor");

    act(() => void vi.advanceTimersByTime(63_000));
    expect(host.querySelector("h1")?.textContent).toBe("Slow to start");
    expect(host.textContent).toContain("auni doctor");
    expect(host.textContent).toContain("1m 15s");
  });
});
