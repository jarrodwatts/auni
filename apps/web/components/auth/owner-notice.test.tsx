import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { HandedOverNotice, OwnerNotice } from "./owner-notice";

vi.mock("@/components/brand/lockup", () => ({ Lockup: () => null }));

const text = (html: string) => html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");

describe("the gate's pages", () => {
  it("pair a browser the same way whether it came with no link or a spent one", () => {
    for (const [status, title] of [
      ["unpaired", "Pair this browser"],
      ["link-used", "Link used or expired"],
    ] as const) {
      const page = text(renderToStaticMarkup(<OwnerNotice refusal={{ status }} />));
      expect(page).toContain(title);
      expect(page).toContain("auni pair");
      expect(page).toContain("Once, within 15 min");
      // The page carries on by itself, and says so.
      expect(page).toContain("Waiting");
    }
  });

  it("put money first when the database is out of reach", () => {
    const page = text(renderToStaticMarkup(<OwnerNotice refusal={{ status: "database" }} />));
    expect(page).toContain("Database unreachable");
    expect(page).toContain("No new moves. Stops at your apps still work.");
    expect(page).toContain("auni doctor");
  });

  it("give the tailnet address to open, and nothing to pair", () => {
    const at = "https://evo-t1.tailnet-example.ts.net";
    const page = text(
      renderToStaticMarkup(<OwnerNotice refusal={{ status: "tailscale-only", at }} />),
    );
    expect(page).toContain(at);
    expect(page).not.toContain("auni pair");
  });

  it("send a handed-over Auni's owner to the machine it runs on now", () => {
    const page = text(
      renderToStaticMarkup(<HandedOverNotice to="https://evo-t1.example" machine="evo-t1" />),
    );
    expect(page).toContain("Auni moved to evo-t1");
    expect(page).toContain("Open on evo-t1");
  });
});
