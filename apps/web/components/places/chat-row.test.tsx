// @vitest-environment happy-dom
import type { ThreadId } from "@auni/shared";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { Thread } from "@/lib/data/views";

import { ChatRow } from "./chat-row";
import type { PlaceRoute } from "./use-places";

let route: PlaceRoute = { kind: "chats" };
vi.mock("./use-places", () => ({ usePlaceRoute: () => route }));
vi.mock("./chat-menu", () => ({
  ChatMenu: () => null,
  heldBy: () => null,
  MAX_TITLE_CHARS: 160,
  useTidyChat: () => ({}),
}));
vi.mock("./open-place", () => ({
  PlaceLink: ({ children }: { readonly children: ReactNode }) => <a>{children}</a>,
}));

const thread = {
  id: "t1" as ThreadId,
  title: "I want to go long bitcoin",
  state: "done",
  asking: false,
  unread: false,
  moving: null,
  archived: false,
  pinned: false,
  pinnedAt: null,
  moveCount: 1,
  updatedAt: "2026-11-10T00:00:00.000Z",
} as unknown as Thread;

const row = () =>
  renderToStaticMarkup(
    <TooltipProvider>
      <ChatRow
        place={{
          thread,
          waiting: false,
          take: { value: 573_340_000n, change: null, holds: [], name: "BTC 3x long" },
        }}
        active={false}
      />
    </TooltipProvider>,
  );

// The sidebar named a take by its chat's first words and repeated its worth beside Money's list,
// where Money named it by what it holds: one take, two names, one number twice (council,
// 2026-12-02).
describe("a take's row", () => {
  it("wears the name Money gives it", () => {
    expect(row()).toContain("BTC 3x long");
    expect(row()).not.toContain("I want to go long");
  });

  it("says its worth, except while Money, which says it, is open", () => {
    route = { kind: "chats" };
    expect(row()).toContain("$573");
    route = { kind: "portfolio" };
    expect(row()).not.toContain("$573");
  });
});
