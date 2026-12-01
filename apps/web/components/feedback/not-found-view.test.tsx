// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const back = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back, push: () => undefined, prefetch: () => undefined }),
}));

import { NotFoundView } from "./not-found-view";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  back.mockReset();
});

/** The page as a tab shows it whose history does, or doesn't, hold a page of Auni's behind it. */
async function draw(canGoBack: boolean | undefined) {
  if (canGoBack !== undefined)
    vi.stubGlobal("navigation", {
      canGoBack,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<NotFoundView />));
  return host;
}

// "Back" led to a new take whatever came before; from a link outside Auni there's nothing to go
// back to, so the button says where it goes (2026-12-02 council).
it("goes back to the page of Auni's it came from", async () => {
  const host = await draw(true);
  const button = host.querySelector("button")!;
  expect(button.textContent).toBe("Back");
  await act(async () => button.click());
  expect(back).toHaveBeenCalledOnce();
});

it("names where it leads when nothing of Auni's is behind it", async () => {
  for (const canGoBack of [false, undefined]) {
    const host = await draw(canGoBack);
    const link = host.querySelector("a")!;
    expect(link.textContent).toBe("New take");
    expect(link.getAttribute("href")).toBe("/app/new");
    act(() => root?.unmount());
    root = null;
    vi.unstubAllGlobals();
  }
});
