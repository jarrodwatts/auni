// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import { NotFoundView } from "./not-found-view";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function draw(view: React.ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(view));
  return host;
}

/** This tab's history as the Navigation API tells it: only this origin's pages count. */
function pagesBehind(canGoBack: boolean) {
  vi.stubGlobal("navigation", {
    canGoBack,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
}

// The same one way on at every width (2026-12-02 council, round 2): back to the page of Auni's
// the owner came from, when there is one.
it("goes back to the page of Auni's this tab came from", async () => {
  pagesBehind(true);
  const back = vi.spyOn(history, "back").mockImplementation(() => undefined);
  const host = await draw(<NotFoundView />);
  expect(host.querySelector("a")).toBeNull();
  const button = host.querySelector("button")!;
  expect(button.textContent).toBe("Go back");
  act(() => button.click());
  expect(back).toHaveBeenCalledOnce();
});

// Back through the browser's history leaves Auni for an owner who came from a link elsewhere or
// an old bookmark: with nothing of Auni's behind them, the way on is a page that is always there.
it("leads to a new take when nothing of Auni's is behind it", async () => {
  pagesBehind(false);
  const host = await draw(<NotFoundView />);
  expect(host.querySelector("button")).toBeNull();
  const link = host.querySelector("a")!;
  expect(link.textContent).toBe("New take");
  expect(link.getAttribute("href")).toBe("/app/new");
});

it("leads to a new take in a browser that can't tell", async () => {
  const host = await draw(<NotFoundView />);
  expect(host.querySelector("a")?.textContent).toBe("New take");
});

it("leads where it is told to", async () => {
  pagesBehind(false);
  const host = await draw(<NotFoundView to={{ href: "/", label: "Open Auni" }} />);
  const link = host.querySelector("a")!;
  expect(link.textContent).toBe("Open Auni");
  expect(link.getAttribute("href")).toBe("/");
});
