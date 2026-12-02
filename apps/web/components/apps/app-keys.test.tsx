import type { AppWire } from "@auni/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { CameOn, Linked } from "./app-keys";

// Polymarket's keys said where to get them, "your builder profile on polymarket.com", with no way
// there (2026-11-25).
it("links the site an app's help names", () => {
  const drawn = renderToStaticMarkup(
    <Linked text="From your builder profile on polymarket.com." />,
  );
  expect(drawn).toBe(
    'From your builder profile on <a href="https://polymarket.com" target="_blank" rel="noreferrer" class="font-medium text-ink underline decoration-ink/25 underline-offset-2 hover:decoration-ink/60">polymarket.com</a>.',
  );
  expect(renderToStaticMarkup(<Linked text="Paste it here" />)).toBe("Paste it here");
});

// With Elfa switched off, saving its key said "Elfa is connected. Auni can use it right away."
// while its switch still said off (2026-11-25).
it("says an app is connected once its key is in only when it's on", () => {
  const elfa: AppWire = {
    id: "elfa",
    name: "Elfa",
    does: "Reads social sentiment",
    canSwitch: true,
    on: false,
    jobs: [],
    inUse: true,
    standing: null,
    needs: [],
    pairing: null,
    troubles: [],
    settings: [
      {
        key: "apiKey",
        label: "Elfa API key",
        kind: "secret",
        required: true,
        help: null,
        set: "file",
        untried: false,
        field: "setting:elfa",
        env: "ELFA_API_KEY",
      },
    ],
    account: null,
    stays: null,
  };
  const off = renderToStaticMarkup(<CameOn app={elfa} />);
  expect(off).not.toContain("is connected");
  expect(off).toContain("Key saved");
  expect(renderToStaticMarkup(<CameOn app={{ ...elfa, on: true }} />)).toContain(
    "Elfa is connected",
  );
});

// An off app turned on from its sheet came on with nothing said, while one whose key went in was
// glad (2026-12-02, AUNI-MOMENTS: an app turning on).
it("says an app turned on from its sheet is on", () => {
  const aave: AppWire = {
    id: "aave",
    name: "Aave",
    does: null,
    canSwitch: true,
    on: true,
    jobs: [],
    inUse: true,
    standing: null,
    needs: [],
    pairing: null,
    troubles: [],
    settings: [],
    account: null,
    stays: null,
  };
  const drawn = renderToStaticMarkup(<CameOn app={aave} by="switch" />);
  expect(drawn).toContain("Aave is on");
  expect(drawn).not.toContain("is connected");
});
