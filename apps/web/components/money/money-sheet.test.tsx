// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { AddressBlock } from "./money-sheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Withdraw's review wrapped its address anywhere, so at 320px it broke mid-group ("...7B" over
// "6C5d4E") with only its ends in bold, the very characters a planted address copies
// (2026-12-01 review): it reads as every address money goes to does, in groups of four.
describe("an address in a money sheet", () => {
  it("is whole, in groups of four, none standing out, and copies as itself", () => {
    const address = "0x5c3e1f0a9b8d7c6e5f4a3b2c1d0e9f8a7b6c5d4e";
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() => root.render(<AddressBlock address={address} />));
    const groups = [...host.querySelectorAll("[data-group]")].map((group) => group.textContent);
    expect(groups[0]).toBe("0x5c3e");
    expect(groups.slice(1).every((group) => group?.length === 4)).toBe(true);
    expect(host.textContent).toBe(address);
    expect(host.querySelector("b, strong")).toBeNull();
    act(() => root.unmount());
  });

  // The council asked whether a real Solana address, not the demo's "AuniDemo1111...", keeps the
  // shape: 44 characters are eleven groups, six over five; an EVM address is five and five. Every
  // gap between groups is the same: a second line set to the first's width opened its gaps wider
  // than the first's (Halo council, 2026-12-02), so each line is centred on its own instead.
  it("breaks into two lines: an EVM address five over five, a Solana one six over five", () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const lines = (address: string) => {
      act(() => root.render(<AddressBlock address={address} />));
      return [...host.querySelectorAll("[data-address] > span")].map((line) => ({
        groups: line.querySelectorAll("[data-group]").length,
        stretched: /justify-between/u.test(line.className),
      }));
    };
    expect(lines("0x5c3e1f0a9b8d7c6e5f4a3b2c1d0e9f8a7b6c5d4e")).toEqual([
      { groups: 5, stretched: false },
      { groups: 5, stretched: false },
    ]);
    expect(lines("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toEqual([
      { groups: 6, stretched: false },
      { groups: 5, stretched: false },
    ]);
    act(() => root.unmount());
  });
});
