// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CommandToCopy } from "./gate-screen";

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
const copy = () => host.querySelector("button")!;

describe("a command to take to the terminal", () => {
  it("shows the command as a terminal does, and copies it without the prompt", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    act(() => root.render(<CommandToCopy command="auni pair" />));
    expect(host.querySelector("code")?.textContent).toBe("auni pair");
    expect(copy().textContent).toContain("Copy");
    expect(copy().getAttribute("aria-label")).toBe("Copy auni pair");

    await act(async () => copy().click());
    expect(writeText).toHaveBeenCalledWith("auni pair");
    expect(copy().getAttribute("aria-label")).toBe("Copied");
  });

  it("says where to run it, then the next step once it's copied", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.resolve() } });
    act(() =>
      root.render(
        <CommandToCopy command="auni pair" hint="Run on evo-t1" then="Then open the link here" />,
      ),
    );
    expect(line()).toBe("Run on evo-t1");

    await act(async () => copy().click());
    expect(line()).toBe("Then open the link here");
  });

  it("says how to copy it by hand when the browser refuses the clipboard", async () => {
    vi.stubGlobal("navigator", {});
    act(() => root.render(<CommandToCopy command="auni doctor" />));
    await act(async () => copy().click());
    expect(line()).toBe("Copying was blocked. Select it to copy it.");
  });

  it("says nothing before it's copied on Auni's own computer, then the next step", async () => {
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.resolve() } });
    act(() => root.render(<CommandToCopy command="auni pair" then="Then open the link here" />));
    expect(line()).toBe("");

    await act(async () => copy().click());
    expect(line()).toBe("Then open the link here");
  });
});
