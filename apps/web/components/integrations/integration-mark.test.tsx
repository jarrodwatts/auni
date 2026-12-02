import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { AppMark } from "@/components/apps/app-mark";

import { IntegrationMark } from "./integration-mark";

const drawsAuni = (html: string) => html.includes("data-mood=");

// A card of Auni's own ("auni": cash within the owner's wallet), or one kept in a conversation
// whose app this build no longer has, wore Auni's mascot as its logo: on a money sheet, where
// Auni never appears (2026-12-02, AUNI-MOMENTS).
it("never draws Auni as a card's logo", () => {
  expect(drawsAuni(renderToStaticMarkup(<IntegrationMark integration="auni" size={40} />))).toBe(
    false,
  );
  expect(
    drawsAuni(
      renderToStaticMarkup(<IntegrationMark integration="an-app-since-removed" size={40} />),
    ),
  ).toBe(false);
  expect(
    drawsAuni(renderToStaticMarkup(<IntegrationMark integration="hyperliquid" size={40} />)),
  ).toBe(false);
});

// What is about Auni itself (a report on Auni) is led by Auni's own icon, as its app icon is.
it("draws Auni's own icon only for Auni itself", () => {
  expect(drawsAuni(renderToStaticMarkup(<AppMark id="auni" size={48} />))).toBe(true);
  expect(drawsAuni(renderToStaticMarkup(<AppMark id="an-app-with-no-logo" size={48} />))).toBe(
    false,
  );
});
