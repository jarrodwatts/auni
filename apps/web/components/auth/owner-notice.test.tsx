import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HandedOverNotice, OwnerNotice } from "./owner-notice";

// The machine Auni runs on, as this browser reached it: null is this very computer.
const reached = vi.hoisted(() => ({ machine: null as string | null }));
vi.mock("@/lib/where-auni-runs", () => ({ useRemoteMachine: () => reached.machine }));
afterEach(() => {
  reached.machine = null;
});

const text = (html: string) =>
  html
    .replace(/<[^>]+>/gu, " ")
    .replace(/&#x27;/gu, "'")
    .replace(/\s+/gu, " ");

describe("the gate's pages", () => {
  it("pair a browser the same way whether it came with no link or a spent one", () => {
    for (const [status, title] of [
      ["unpaired", "Pair this browser"],
      ["link-used", "This link no longer works"],
    ] as const) {
      const html = renderToStaticMarkup(<OwnerNotice refusal={{ status }} />);
      const page = text(html);
      expect(page).toContain(title);
      // The command as the terminal shows it, after its prompt, and Copy takes the command alone.
      expect(html).toMatch(/<span aria-hidden="true"[^>]*>\$<\/span><code[^>]*>auni pair<\/code>/u);
      expect(html).toContain('aria-label="Copy auni pair"');
      // Auni is fine; the owner has a step to take.
      expect(html).toContain('data-mood="idle"');
      // On Auni's own computer nothing says where to run it: the owner is at its terminal.
      expect(page).not.toContain("Run ");
      // The page carries on by itself, and says so to a screen reader.
      expect(page).toContain("Waiting");
    }
  });

  it("say where to run the command before it's copied, from another device", () => {
    reached.machine = "evo-t1";
    for (const refusal of [{ status: "unpaired" }, { status: "database" }] as const) {
      const html = renderToStaticMarkup(<OwnerNotice refusal={refusal} />);
      // Under the command's row, before Copy is pressed.
      expect(html).toMatch(/<\/code>.*Run on evo-t1/u);
    }
  });

  it("say only what's sure when the database is out of reach", () => {
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "database" }} />);
    const page = text(html);
    expect(page).toContain("Can’t reach the database");
    // Nothing about the owner's money, which the page can't read: no line under the title.
    expect(page).not.toContain("stop");
    expect(html).not.toMatch(/<h1[^>]*>[^<]*<\/h1><p/u);
    expect(html).toContain('aria-label="Copy auni doctor"');
    // The one gate where Auni itself is in trouble.
    expect(html).toContain('data-mood="sorry"');
  });

  it("give the tailnet address to open, and nothing to pair", () => {
    const at = "https://evo-t1.tailnet-example.ts.net";
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />);
    // On the machine Auni runs on (as drawn on the server), which the door turns away, a wide
    // screen's way on is the code, Tailscale's mark in it, and the link to copy under it; a
    // phone's, the link to open. One title at every width; only the way on changes, and it says
    // Open Auni, as a moved Auni's does (2026-12-03 council).
    expect(text(html)).not.toContain("Scan with a phone");
    expect(text(html).match(/Auni is on Tailscale/gu)).toHaveLength(1);
    expect(html).toContain(`aria-label="Copy the link evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).toContain("Copy link");
    expect(html).toContain(`href="${at}"`);
    expect(html).toContain(`aria-label="Open Auni at evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).toContain("Open Auni");
    expect(html).toContain(`aria-label="QR code to open evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).not.toContain("auni pair");
  });

  it("open straight through Tailscale from another device, at every width", () => {
    reached.machine = "192.168.1.20";
    const at = "https://evo-t1.tailnet-example.ts.net";
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />);
    expect(html).not.toContain("Copy link");
    expect(html.match(/href="https:\/\/evo-t1/gu)).toHaveLength(1);
    expect(html).not.toMatch(/<a [^>]*sm:hidden/u);
    // The code stays, for a phone; Open is the way on, so the title says where Auni is.
    expect(html).toContain(`aria-label="QR code to open evo-t1.tailnet-example.ts.net"`);
    expect(text(html)).not.toContain("Scan");
  });

  it("send a handed-over Auni's owner to the machine it runs on now", () => {
    const html = renderToStaticMarkup(
      <HandedOverNotice to="https://evo-t1.example" machine="evo-t1" />,
    );
    expect(text(html)).toContain("Auni moved to evo-t1");
    // The title names the machine once; a screen reader hears where the button goes, through
    // Tailscale as the tailnet gate's Open Auni.
    expect(html).toContain('aria-label="Open Auni on evo-t1"');
    expect(html).toContain('href="https://evo-t1.example"');
    expect(text(html)).toContain("Open Auni");
  });
});
