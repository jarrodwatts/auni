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
      ["link-used", "This link has expired"],
    ] as const) {
      const html = renderToStaticMarkup(<OwnerNotice refusal={{ status }} />);
      const page = text(html);
      expect(page).toContain(title);
      // The command as a terminal's line: its prompt, then the command.
      expect(page).toContain("$ auni pair");
      expect(html).toContain('aria-label="Copy auni pair"');
      // On Auni's own computer nothing says where to run it: the owner is at its terminal.
      expect(page).not.toContain("Run ");
      // The page carries on by itself, and says so to a screen reader.
      expect(page).toContain("Waiting");
    }
  });

  it("put money first when the database is out of reach", () => {
    const page = text(renderToStaticMarkup(<OwnerNotice refusal={{ status: "database" }} />));
    expect(page).toContain("Can’t reach the database");
    expect(page).toContain("Moves paused. Stop orders still active.");
    expect(page).toContain("$ auni doctor");
  });

  it("give the tailnet address to open, and nothing to pair", () => {
    const at = "https://evo-t1.tailnet-example.ts.net";
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />);
    // One title at every width; on a computer the link to copy, on a phone the link to open.
    expect(text(html)).toContain("Open Auni through Tailscale");
    expect(html).toContain(`aria-label="Copy link: ${at}"`);
    expect(text(html)).toContain("Copy link");
    expect(html).toContain(`href="${at}"`);
    expect(text(html)).toContain("Open Auni");
    expect(html).toContain(`aria-label="QR code to open evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).not.toContain("auni pair");
  });

  it("send a handed-over Auni's owner to the machine it runs on now", () => {
    const html = renderToStaticMarkup(
      <HandedOverNotice to="https://evo-t1.example" machine="evo-t1" />,
    );
    expect(text(html)).toContain("Auni moved to evo-t1");
    // The title names the machine once; a screen reader hears where the button goes.
    expect(html).toContain('aria-label="Open Auni on evo-t1"');
    expect(text(html)).toContain("Open Auni");
  });
});
