// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import { ErrorView } from "./error-view";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function draw(view: React.ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(view));
  return host;
}

it("tries again by the screen's own way, and says a move may still be finishing", async () => {
  const retry = vi.fn();
  const host = await draw(
    <ErrorView digest="abc123" where="A screen" retry={{ label: "Try again", onClick: retry }} />,
  );
  expect(host.textContent).toContain("A move you allowed may still be finishing.");
  const button = host.querySelector("button")!;
  expect(button.textContent).toBe("Try again");
  await act(async () => button.click());
  expect(retry).toHaveBeenCalledOnce();
});

// A report names nothing of the owner's: only where it showed and the error's digest.
it("reports the error with its digest and nothing else", async () => {
  const host = await draw(
    <ErrorView digest="abc123" where="A screen" retry={{ label: "Reload", onClick: () => {} }} />,
  );
  const report = new URL(host.querySelector("a")!.getAttribute("href")!);
  expect(report.pathname.endsWith("/issues/new")).toBe(true);
  expect(report.searchParams.get("title")).toBe("A screen");
  expect(report.searchParams.get("body")).toBe("What I was doing:\n\n\nError digest: abc123");
});
