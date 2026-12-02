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

/** The ways on drawn, each with the widths it shows at (`md:hidden`: a phone's only). */
const waysOn = (host: HTMLElement) =>
  [...host.querySelectorAll("a")].map((link) => ({
    label: link.textContent,
    href: link.getAttribute("href"),
    phone: !link.className.split(" ").includes("max-md:hidden"),
    computer: !link.className.split(" ").includes("md:hidden"),
  }));

// Back through the browser's history leaves Auni for an owner who came from a link elsewhere or
// an old bookmark: with nothing of Auni's behind them, the way on is where Auni starts, named for
// where it goes (2026-12-02 council, round 3), as leaving a chat goes: the chats on a phone, a new
// take on a computer, whose sidebar lists the chats beside it.
it("leads to where Auni starts when nothing of Auni's is behind it", async () => {
  pagesBehind(false);
  const host = await draw(<NotFoundView />);
  expect(host.querySelector("button")).toBeNull();
  expect(waysOn(host)).toEqual([
    { label: "Go to Chats", href: "/app/chats", phone: true, computer: false },
    { label: "New take", href: "/app/new", phone: false, computer: true },
  ]);
});

it("leads to where Auni starts in a browser that can't tell", async () => {
  const host = await draw(<NotFoundView />);
  expect(waysOn(host).map(({ label }) => label)).toEqual(["Go to Chats", "New take"]);
});

it("leads where it is told to, at every width", async () => {
  pagesBehind(false);
  const host = await draw(<NotFoundView to={{ href: "/", label: "Open Auni" }} />);
  expect(waysOn(host)).toEqual([{ label: "Open Auni", href: "/", phone: true, computer: true }]);
});
