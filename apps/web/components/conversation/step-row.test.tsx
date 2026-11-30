// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StepRow, type TurnStep } from "./step-row";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Resize observers as a browser runs them: each told when what it watches changes size. */
const observers: { readonly fire: () => void }[] = [];
class FakeResizeObserver {
  private watched = false;
  constructor(private readonly callback: () => void) {
    observers.push({ fire: () => (this.watched ? this.callback() : undefined) });
  }
  observe() {
    this.watched = true;
  }
  unobserve() {}
  disconnect() {
    this.watched = false;
  }
}

/** Words wider than their line while on the page; a span taken off it measures nothing. */
const width = (onPage: number) =>
  function (this: HTMLElement) {
    return this.isConnected ? onPage : 0;
  };

const step: TurnStep = {
  key: "s1",
  iconKey: "tool:web_search",
  icon: null,
  status: "done",
  title: "Searched the web for the latest on Nvidia's data centre revenue this quarter",
};

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(width(600));
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(width(300));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  observers.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// A step whose words were cut short turned into a row that opens, which draws its words afresh;
// its observer still watched the spans it had dropped, read them as nothing wide, and took the
// way to open it away again (Codex on #27, 2026-12-01).
describe("a step whose words are cut short", () => {
  it("still opens after the line it was first drawn as is gone", () => {
    act(() => root.render(<StepRow step={step} />));
    expect(host.querySelector("button[aria-expanded]")).not.toBeNull();
    act(() => observers.forEach((observer) => observer.fire()));
    expect(host.querySelector("button[aria-expanded]")).not.toBeNull();
  });
});
