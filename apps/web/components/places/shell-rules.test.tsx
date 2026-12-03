import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DETAILS_ROOM, detailsMode } from "./details-card";
import { aroundMatch, highlight } from "./search-items";
import { clampSidebarWidth, sidebarWidthFor } from "./sidebar";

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
    expect(sidebarWidthFor(null, 1000)).toBe(264);
    expect(sidebarWidthFor("wide", 1280)).toBe(264);
  });
});

describe("detailsMode", () => {
  // 300 pane + 12 inset + the chat's own 64 of padding + a 640 column = 1016: a 1280 window's
  // chat beside the sidebar.
  it("opens the pane beside a chat wide enough to keep its 640px column", () => {
    expect(detailsMode(1016, false)).toBe("inline");
    expect(detailsMode(1015, false)).toBe("pop");
    expect(DETAILS_ROOM).toBe(312);
  });

  // The sidebar's own width must leave a 1280px window's chat its card beside it.
  it("keeps the pane beside a chat at 1280px with the sidebar at its default width", () => {
    expect(detailsMode(1280 - sidebarWidthFor(null, 1280), false)).toBe("inline");
  });

  it("is a sheet on a phone, however it measures", () => {
    expect(detailsMode(2000, true)).toBe("sheet");
  });
});

describe("highlight", () => {
  const html = (text: string, needle: string) =>
    renderToStaticMarkup(<span>{highlight(text, needle)}</span>);

  // A 600 match read as a launcher's, and an exact one outweighed every other row (2026-12-02
  // shell council): what was found is marked by ink alone, the rest of the name at 60%.
  it("marks the first word that starts with what was typed in ink, never by weight", () => {
    expect(html("Double down on AI", "ai")).toBe(
      '<span><span class="text-ink-2">Double down on <mark class="bg-transparent text-ink">AI</mark></span></span>',
    );
    expect(html("AI", "ai")).toContain('<mark class="bg-transparent text-ink">AI</mark>');
    expect(html("Daily brief", "ai")).toBe(
      '<span><span class="text-ink-2">Daily brief</span></span>',
    );
    expect(html("Double down on AI", "ai")).not.toMatch(/font-(?:semibold|bold|medium)/u);
  });

  it("leaves the words alone with nothing typed", () => {
    expect(html("AI buildout", "")).toBe("<span>AI buildout</span>");
  });
});

describe("aroundMatch", () => {
  // Words said showed from the start of Auni's answer, and faded before the words that matched
  // (2026-12-02 council).
  it("starts words said at the sentence that holds the match", () => {
    const said =
      "Here's where you stand. That's Nvidia and Tesla from your AI buildout take, and a bitcoin long.";
    expect(aroundMatch(said, "ai")).toBe(
      "That's Nvidia and Tesla from your AI buildout take, and a bitcoin long.",
    );
  });

  it("keeps the whole snippet when no word in it starts with what was typed", () => {
    expect(aroundMatch("It earns while it waits.", "ai")).toBe("It earns while it waits.");
  });
});
