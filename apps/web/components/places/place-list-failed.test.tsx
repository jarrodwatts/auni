// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const refreshThreads = vi.fn();
vi.mock("@/components/app/use-threads", () => ({
  useThreads: () => ({ failed: true, loaded: false, refreshThreads }),
}));
vi.mock("./use-places", () => ({
  usePlaceRoute: () => ({ kind: "chats" }),
  usePlaces: () => ({ pinned: [], needs: [], takes: [], chats: [], others: [], archived: [] }),
  useMinute: () => 0,
}));
vi.mock("./place-marks", () => ({ hasMarks: () => false, markCount: () => 0 }));
vi.mock("./sidebar-rows", () => ({
  NavRow: () => null,
  SectionHeader: () => null,
  SIDE_ROW_CLASS_NAME: "",
  useSection: () => [true, () => undefined],
}));

import { PlaceList } from "./place-list";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// A first read of the chat list that failed showed its loading rows for good, since nothing reads
// it again until the window is focused (2026-12-01 review).
it("says a failed first read of the chats, and reads them again on Try again", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<PlaceList />));
  expect(host.textContent).toContain("Couldn't load your chats");
  const again = [...host.querySelectorAll("button")].find((b) => b.textContent === "Try again")!;
  act(() => again.click());
  expect(refreshThreads).toHaveBeenCalledTimes(1);
  act(() => root.unmount());
});

it("says so to a search too, rather than finding no chats", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<PlaceList query="bitcoin" />));
  expect(host.textContent).toContain("Couldn't load your chats");
  expect(host.textContent).not.toContain("No chats found");
  act(() => root.unmount());
});
