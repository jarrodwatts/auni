// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EffortScale } from "./model-picker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

async function draw(value: string, onPick: (effort: string) => void) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(<EffortScale efforts={EFFORTS} value={value} onPick={onPick} />),
  );
  return host;
}

const stops = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];

// Effort is a meter of one stop a level: a tap on a stop picks it, the arrow keys step it, and
// the level it is on is the one checked, named beside "Effort".
describe("Effort's meter", () => {
  it("names each stop, checks the level it is on, and picks a stop tapped", async () => {
    const onPick = vi.fn();
    const host = await draw("high", onPick);
    expect(stops(host).map((stop) => stop.getAttribute("aria-label"))).toEqual([
      "Low",
      "Medium",
      "High",
      "Extra High",
      "Max",
    ]);
    expect(stops(host).map((stop) => stop.getAttribute("aria-checked"))).toEqual([
      "false",
      "false",
      "true",
      "false",
      "false",
    ]);
    expect(host.textContent).toContain("EffortHigh");
    await act(async () => stops(host)[4]!.click());
    expect(onPick).toHaveBeenCalledWith("max");
    // The level it is already on is no pick.
    await act(async () => stops(host)[2]!.click());
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it("steps one level a key, and no further than either end", async () => {
    const onPick = vi.fn();
    const host = await draw("low", onPick);
    const group = host.querySelector<HTMLElement>('[role="radiogroup"]')!;
    const key = (name: string) =>
      act(async () => {
        group.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
      });
    await key("ArrowLeft");
    expect(onPick).not.toHaveBeenCalled();
    await key("ArrowRight");
    expect(onPick).toHaveBeenLastCalledWith("medium");
    await key("End");
    expect(onPick).toHaveBeenLastCalledWith("max");
  });
});
