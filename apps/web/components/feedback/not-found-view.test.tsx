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

// "Back" went through the browser's history, which leaves Auni for an owner who came from a link
// elsewhere or an old bookmark (2026-12-02 council): the way on is a page that is always there.
it("leads to a new take, whatever this tab came from", async () => {
  vi.stubGlobal("navigation", {
    canGoBack: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  const host = await draw(<NotFoundView />);
  expect(host.querySelector("button")).toBeNull();
  const link = host.querySelector("a")!;
  expect(link.textContent).toBe("New take");
  expect(link.getAttribute("href")).toBe("/app/new");
});

it("leads where it is told to", async () => {
  const host = await draw(<NotFoundView to={{ href: "/", label: "Open Auni" }} />);
  const link = host.querySelector("a")!;
  expect(link.textContent).toBe("Open Auni");
  expect(link.getAttribute("href")).toBe("/");
});
