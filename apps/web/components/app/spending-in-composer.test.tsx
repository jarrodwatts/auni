// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/personalization/use-me", () => ({
  useMe: () => ({ reach: { staysOn: { stays: true }, machine: "this Mac" } }),
}));
vi.mock("@/components/app/app-dialogs", () => ({
  useAppDialogs: () => ({ openSettings: () => undefined }),
}));

import { AutonomyPicker } from "./autonomy-picker";
import { Composer } from "./composer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function draw(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
  return host;
}

/** Opens Spending and shows Auto's budget, as a press on the chip then on Auto does. */
async function openAuto(host: HTMLElement) {
  await act(async () =>
    host.querySelector<HTMLButtonElement>("[data-testid=autonomy-picker]")!.click(),
  );
  await act(async () =>
    document.querySelector<HTMLElement>('[role=radiogroup] [data-mode="within_limits"]')!.click(),
  );
}

// Spending's menu is a portal, but React hands its events up the tree it sits in: in a chat that
// is the reply box's own form, so Turn on used to send whatever draft sat in the box.
describe("Spending in a chat's box", () => {
  it("turns Auto on without sending the draft in the box", async () => {
    const sent = vi.fn();
    const changed = vi.fn();
    const host = await draw(
      <Composer
        placeholder="Reply"
        initialMessage="half-written thought, not ready"
        onSubmit={sent}
        controls={<AutonomyPicker actMode="ask_first" budgetUsd="0" onChange={changed} />}
      />,
    );
    await openAuto(host);
    const turnOn = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Turn on",
    )!;
    await act(async () => turnOn.click());
    expect(changed).toHaveBeenCalledWith({ actMode: "within_limits", budgetUsd: "500" });
    expect(sent).not.toHaveBeenCalled();
    expect(host.querySelector("textarea")!.value).toBe("half-written thought, not ready");
  });

  it("never focuses the draft for a click inside one of its menus", async () => {
    const host = await draw(
      <Composer
        placeholder="Reply"
        onSubmit={() => undefined}
        controls={<AutonomyPicker actMode="ask_first" budgetUsd="0" onChange={() => undefined} />}
      />,
    );
    await openAuto(host);
    const words = [...document.querySelectorAll("p")].find((p) =>
      /still ask/u.test(p.textContent ?? ""),
    )!;
    await act(async () => words.click());
    expect(document.activeElement).not.toBe(host.querySelector("textarea"));
  });

  it("offers the budget Auto had when it is turned back on", async () => {
    // Auto was on at $100, then paused to Ask first: core keeps its budget for next time.
    const host = await draw(
      <AutonomyPicker actMode="ask_first" budgetUsd="100" onChange={() => undefined} />,
    );
    await openAuto(host);
    expect(document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!.value).toBe(
      "100",
    );
  });
});
