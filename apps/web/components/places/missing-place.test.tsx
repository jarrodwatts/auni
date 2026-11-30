// @vitest-environment happy-dom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, prefetch: () => undefined }),
  usePathname: () => "/app/chat/gone",
  useSearchParams: () => new URLSearchParams(),
}));

import { MissingPlace } from "./chat-place";

// A chat that isn't here, on a phone, offered only New take: a chat hides the tab bar, so the
// chats were two steps away (2026-12-01 review).
it("keeps the way back to the chats on a chat that isn't here", () => {
  const html = renderToStaticMarkup(<MissingPlace />);
  expect(html).toContain("This chat isn&#x27;t here");
  expect(html).toMatch(/<a[^>]*href="\/app\/chats"/u);
});
