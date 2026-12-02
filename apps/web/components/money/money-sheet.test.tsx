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
    // `0x` stands apart before the groups, quieter, so every group is four and the columns align
    // (receipts-2 council: "0x3dFf" made the first line's gaps tighter than the second's).
    expect(host.querySelector("[data-prefix]")?.textContent).toBe("0x");
    expect(host.querySelector("[data-prefix]")?.className).toContain("text-ink-3");
    expect(groups[0]).toBe("5c3e");
    expect(groups.every((group) => group?.length === 4)).toBe(true);
    expect(host.textContent).toBe(address);
    expect(host.querySelector("b, strong")).toBeNull();
    act(() => root.unmount());
  });

  // The council asked whether a real Solana address, not the demo's "AuniDemo1111...", keeps the
  // shape: 44 characters are eleven groups, six over five. An EVM address is five over five with
  // its `0x` set apart before them, so the two lines' groups stand in columns, one gap between
  // them all: a six-character first group and a second line stretched to its width lined up
  // nothing (Halo council, 2026-12-02).
  it("sets two lines on one grid: an EVM address five over five after its 0x, a Solana one six over five", () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const shape = (address: string) => {
      act(() => root.render(<AddressBlock address={address} />));
      const block = host.querySelector<HTMLElement>("[data-address]")!;
      return {
        columns: block.style.gridTemplateColumns,
        groups: block.querySelectorAll("[data-group]").length,
        prefix: block.querySelector("[data-prefix]")?.className.includes("row-span-2") ?? null,
      };
    };
    expect(shape("0x5c3e1f0a9b8d7c6e5f4a3b2c1d0e9f8a7b6c5d4e")).toEqual({
      columns: "auto repeat(5, auto)",
      groups: 10,
      prefix: true,
    });
    expect(shape("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toEqual({
      columns: "repeat(6, auto)",
      groups: 11,
      prefix: null,
    });
    act(() => root.unmount());
  });
});
