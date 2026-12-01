// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { springTo } from "@/lib/motion";

import { BootShell, StandalonePage } from "./gate-screen";

vi.mock("@/lib/motion", () => ({
  reducedMotion: () => false,
  springTo: vi.fn(() => Promise.resolve(true)),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// happy-dom lays nothing out: a group is as tall as Auni, a title and a line of words in it.
const TALL: Record<string, number> = { svg: 96, H1: 28, P: 26 };
let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return [...this.querySelectorAll("svg.auni-mascot, h1, p")].reduce(
      (sum, el) => sum + (TALL[el.tagName] ?? 0),
      0,
    );
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.mocked(springTo).mockClear();
});

const group = () => host.querySelector("main > div") as HTMLElement;
const tall = () => group().offsetHeight;

describe("a page before the app", () => {
  it("rises from where its group stood as a line arrives under its title", () => {
    act(() => root.render(<StandalonePage title="Slow to start">way on</StandalonePage>));
    const alone = tall();
    expect(springTo).not.toHaveBeenCalled();

    act(() =>
      root.render(
        <StandalonePage title="Slow to start" description="1m 15s">
          way on
        </StandalonePage>,
      ),
    );
    // Centred, it grew by the words: it starts half that lower, where Auni stood, and rises.
    expect(springTo).toHaveBeenCalledWith(group(), { y: (tall() - alone) / 2 }, { y: 0 });
  });

  it("rises from where the boot shell stood when a gate takes over", () => {
    act(() => root.render(<BootShell pose="idle" label="Opening Auni" />));
    const alone = tall();

    act(() => root.render(<StandalonePage title="Pair this browser">way on</StandalonePage>));
    expect(springTo).toHaveBeenCalledWith(group(), { y: (tall() - alone) / 2 }, { y: 0 });
  });

  it("stands still when nothing came before it", async () => {
    act(() => root.render(<BootShell pose="idle" label="Opening Auni" />));
    act(() => root.unmount());
    // What the last page left is only for one taking over in the same commit.
    await Promise.resolve();
    root = createRoot(host);
    act(() => root.render(<StandalonePage title="Pair this browser">way on</StandalonePage>));
    expect(springTo).not.toHaveBeenCalled();
  });
});
