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
      // The command alone, as the pill's face: no prompt to copy by mistake.
      expect(page).toContain("auni pair");
      expect(page).not.toContain("$");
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
    expect(page).toContain("Moves paused. Your stop orders still hold.");
    expect(page).toContain("auni doctor");
    expect(page).not.toContain("$");
  });

  it("give the tailnet address to open, and nothing to pair", () => {
    const at = "https://evo-t1.tailnet-example.ts.net";
    const html = renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />);
    // One title at every width. On the machine Auni runs on (as drawn on the server), which the
    // door turns away, a wide screen gets the link to copy; a phone, the link to open.
    expect(text(html)).toContain("Open Auni through Tailscale");
    expect(html).toContain(`aria-label="Copy link: ${at}"`);
    expect(text(html)).toContain("Copy link");
    expect(html).toContain(`href="${at}"`);
    expect(html).toContain(`aria-label="Open Auni at evo-t1.tailnet-example.ts.net"`);
    // The title says "Open Auni" once; the button is just its verb.
    expect(text(html).match(/Open Auni/gu)).toHaveLength(1);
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
    // The code stays, for a phone.
    expect(html).toContain(`aria-label="QR code to open evo-t1.tailnet-example.ts.net"`);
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
