// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CopyPill } from "./gate-screen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const line = () => host.querySelector('[role="status"]')?.textContent;

describe("a command to take to the terminal", () => {
  it("says where to run it, then the next step once it's copied", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    act(() =>
      root.render(
        <CopyPill value="auni pair" hint="Run on evo-t1" then="Then open the link here" />,
      ),
    );
    expect(line()).toBe("Run on evo-t1");

    await act(async () => host.querySelector("button")!.click());
    expect(writeText).toHaveBeenCalledWith("auni pair");
    expect(line()).toBe("Then open the link here");
  });

  it("says nothing before it's copied on Auni's own computer, then the next step", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.resolve() } });
    act(() => root.render(<CopyPill value="auni pair" then="Then open the link here" />));
    expect(line()).toBe("");

    await act(async () => host.querySelector("button")!.click());
    expect(line()).toBe("Then open the link here");
  });
});
