// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { springTo } from "@/lib/motion";

import { BootShell, StandalonePage } from "./gate-screen";

vi.mock("@/lib/motion", async (actual) => ({
  ...(await actual<typeof import("@/lib/motion")>()),
  reducedMotion: () => false,
  springTo: vi.fn(() => Promise.resolve(true)),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// happy-dom lays nothing out: a group is as tall as Auni, a title and a line of words in it, and
// a line kept for a title (`min-h-lh`) is a title's line whether or not the title is in it yet.
const TALL: Record<string, number> = { svg: 96, H1: 28, P: 26, DIV: 28 };
let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return [...this.querySelectorAll("svg.auni, h1, p, .min-h-lh")]
      .filter((el) => !el.parentElement?.closest(".min-h-lh"))
      .reduce((sum, el) => sum + (TALL[el.tagName] ?? 0), 0);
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

// The group moved as one: the words and the way on (StateStage's), inside the page's stage.
const group = () => host.querySelector("main > div > div") as HTMLElement;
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

  it("keeps Auni where the opening drew it as a start's title fades in under it", () => {
    act(() => root.render(<BootShell label="Opening Auni" />));
    act(() => root.render(<BootShell label="Starting Auni" starting />));
    expect(host.querySelector("h1")?.textContent).toBe("Starting Auni");
    expect(springTo).not.toHaveBeenCalled();
  });

  it("rises from where the boot shell stood when a gate takes over", () => {
    act(() => root.render(<BootShell label="Opening Auni" />));
    const alone = tall();

    act(() =>
      root.render(
        <StandalonePage title="Pair this browser">
          <p>way on</p>
        </StandalonePage>,
      ),
    );
    expect(springTo).toHaveBeenCalledWith(group(), { y: (tall() - alone) / 2 }, { y: 0 });
  });

  it("brings a gate's Auni from where the boot shell's stood, at its size", () => {
    // Each Auni drawn at its own size, the boot shell's 96 higher up the screen than a gate's 64.
    vi.spyOn(Element.prototype, "checkVisibility").mockReturnValue(true);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const size = Number(this.getAttribute("width") ?? 0);
      return new DOMRect(640 - size / 2, size === 96 ? 382 : 302, size, size);
    });
    act(() => root.render(<BootShell label="Starting Auni" starting />));
    const alone = tall();
    act(() => root.render(<StandalonePage title="Pair this browser">way on</StandalonePage>));
    const down = (tall() - alone) / 2;
    const auni = host.querySelector("svg.auni")!;
    // Its words fade in as it settles over them.
    expect(host.querySelector("h1")!.getAnimations()).toHaveLength(1);
    // Where the old one's middle was (382 + 48), less where the new one's will be as its group
    // starts `down` lower (302 + 32 + down), and as big.
    expect(springTo).toHaveBeenCalledWith(
      auni,
      { x: 0, y: 430 - (334 + down), scale: 96 / 64 },
      { x: 0, y: 0, scale: 1 },
    );
  });

  it("brings no Auni across when the boot shell's never showed", () => {
    vi.spyOn(Element.prototype, "checkVisibility").mockReturnValue(false);
    act(() => root.render(<BootShell label="Opening Auni" />));
    act(() => root.render(<StandalonePage title="Pair this browser">way on</StandalonePage>));
    const auni = host.querySelector("svg.auni");
    expect(vi.mocked(springTo).mock.calls.some(([el]) => el === auni)).toBe(false);
  });

  it("stands still when nothing came before it", async () => {
    act(() => root.render(<BootShell label="Opening Auni" />));
    act(() => root.unmount());
    // What the last page left is only for one taking over in the same commit.
    await Promise.resolve();
    root = createRoot(host);
    act(() => root.render(<StandalonePage title="Pair this browser">way on</StandalonePage>));
    expect(springTo).not.toHaveBeenCalled();
  });
});
