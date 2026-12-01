import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DETAILS_ROOM, detailsMode } from "./details-card";
import { highlight } from "./search-items";
import { clampSidebarWidth, sidebarWidthFor } from "./sidebar";
import { chatAge } from "./sidebar-rows";

describe("clampSidebarWidth", () => {
  it("keeps the sidebar between 208px and what leaves the page 640px", () => {
    expect(clampSidebarWidth(256, 1280)).toBe(256);
    expect(clampSidebarWidth(120, 1280)).toBe(208);
    expect(clampSidebarWidth(900, 1280)).toBe(640);
  });

  it("never squeezes it under 208px, even in a window too narrow to keep 640px", () => {
    expect(clampSidebarWidth(400, 800)).toBe(208);
  });
});

// A width saved at 1,200px on a wide screen was drawn as it was in a 1,000px window, and the
// sidebar filled it, leaving the page no room (2026-12-01 review).
describe("sidebarWidthFor", () => {
  it("fits the width the owner saved to the window it is drawn in", () => {
    expect(sidebarWidthFor("1200", 1000)).toBe(360);
    expect(sidebarWidthFor("1200", 2000)).toBe(1200);
    expect(sidebarWidthFor(null, 1000)).toBe(256);
    expect(sidebarWidthFor("wide", 1280)).toBe(256);
  });
});

describe("detailsMode", () => {
  // 300 card + 12 inset + 24 clear + 48 gutter + a 640 column = 1024: a 1280 window's chat
  // beside the sidebar.
  it("floats the card beside a chat wide enough to keep its 640px column", () => {
    expect(detailsMode(1024, false)).toBe("inline");
    expect(detailsMode(1023, false)).toBe("pop");
    expect(DETAILS_ROOM).toBe(336);
  });

  it("is a sheet on a phone, however it measures", () => {
    expect(detailsMode(2000, true)).toBe("sheet");
  });
});

describe("highlight", () => {
  const html = (text: string, needle: string) =>
    renderToStaticMarkup(<span>{highlight(text, needle)}</span>);

  it("bolds the first word that starts with what was typed, as T3's palette does", () => {
    expect(html("Double down on AI", "ai")).toContain(">AI</mark>");
    expect(html("Daily brief", "ai")).not.toContain("<mark");
  });

  it("leaves the words alone with nothing typed", () => {
    expect(html("AI buildout", "")).toBe("<span>AI buildout</span>");
  });
});

describe("chatAge", () => {
  const now = Date.parse("2026-11-11T12:00:00Z");
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  it("says how long ago in T3's words, counting days without rolling into weeks", () => {
    expect(chatAge(ago(0), now)).toBe("now");
    expect(chatAge(ago(5), now)).toBe("5m");
    expect(chatAge(ago(3 * 60), now)).toBe("3h");
    expect(chatAge(ago(14 * 24 * 60), now)).toBe("14d");
  });
});
