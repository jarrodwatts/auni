import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HandedOverNotice, OwnerNotice } from "./owner-notice";

const text = (html: string) =>
  html
    .replace(/<[^>]+>/gu, " ")
    .replace(/&#x27;/gu, "'")
    .replace(/\s+/gu, " ");

describe("the gate's pages", () => {
  it("pair a browser the same way whether it came with no link or a spent one", () => {
    for (const [status, title] of [
      ["unpaired", "Pair this browser"],
      ["link-used", "Pairing link used or expired"],
    ] as const) {
      const html = renderToStaticMarkup(<OwnerNotice refusal={{ status }} />);
      const page = text(html);
      expect(page).toContain(title);
      expect(page).toContain("auni pair");
      expect(html).toContain('aria-label="Copy auni pair"');
      // On Auni's own computer nothing says where to run it: the owner is at its terminal.
      expect(page).not.toContain("Run ");
      // The page carries on by itself, and says so to a screen reader.
      expect(page).toContain("Waiting");
    }
  });

  it("put money first when the database is out of reach", () => {
    const page = text(renderToStaticMarkup(<OwnerNotice refusal={{ status: "database" }} />));
    expect(page).toContain("Can't reach the database");
    expect(page).toContain("Moves paused. Stops stay active.");
    expect(page).toContain("auni doctor");
  });

  it("give the tailnet address to open, and nothing to pair", () => {
    const at = "https://evo-t1.tailnet-example.ts.net";
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />);
    // Copied whole, or opened on a phone; drawn without its scheme, breaking only between parts.
    expect(html).toContain(`aria-label="Copy ${at}"`);
    expect(html).toContain(`href="${at}"`);
    expect(text(html)).toContain("Open Auni");
    expect(text(html)).toContain("Tailscale");
    expect(html).toContain(`aria-label="QR code to open evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).not.toContain("auni pair");
  });

  it("send a handed-over Auni's owner to the machine it runs on now", () => {
    const html = renderToStaticMarkup(
      <HandedOverNotice to="https://evo-t1.example" machine="evo-t1" />,
    );
    expect(text(html)).toContain("Auni moved to evo-t1");
    // The button names where it goes.
    expect(html).toContain('aria-label="Open Auni on evo-t1"');
    expect(text(html)).toContain("Open on evo-t1");
  });
});
