import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Address, addressGroups, isAddress, shortAddress } from "./address";
import { Money, splitCents } from "./money";

const EVM = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
const SOLANA = "7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV";

describe("an address", () => {
  it("is grouped in fours, its 0x riding with the first group", () => {
    expect(addressGroups(EVM)).toEqual([
      "0x5aAe",
      "b605",
      "3F3E",
      "94C9",
      "b9A0",
      "9f33",
      "6694",
      "35E7",
      "Ef1B",
      "eAed",
    ]);
    expect(addressGroups(SOLANA)[0]).toBe("7EcD");
    expect(
      addressGroups(SOLANA)
        .slice(0, -1)
        .every((group) => group.length === 4),
    ).toBe(true);
  });

  it("keeps the ends in a list's short form", () => {
    expect(shortAddress(EVM)).toBe("0x5aAe…eAed");
    expect(shortAddress(SOLANA)).toBe("7EcD…FLtV");
  });

  it("knows a whole address from anything else", () => {
    expect(isAddress(EVM)).toBe(true);
    expect(isAddress(SOLANA)).toBe(true);
    expect(isAddress("0x5aAe…eAed")).toBe(false);
  });

  // A planted address shares its first and last few characters with the real one, so in full no
  // group stands out, and the groups are spaced rather than split, so a copy is the address.
  it("shows in full with no group standing out, and copies as itself", () => {
    const html = renderToStaticMarkup(<Address value={EVM} />);
    expect(html.replace(/<[^>]+>/gu, "")).toBe(EVM);
    expect(html).not.toMatch(/opacity|font-(?:medium|semibold)|<b>|<strong>/u);
    expect(html.match(/data-group/gu)).toHaveLength(10);
  });
});

describe("money", () => {
  it("splits off its cents where Halo sets them", () => {
    expect(splitCents("$19,149.95")).toEqual(["$19,149", ".95"]);
    expect(splitCents("−$24.73")).toEqual(["−$24", ".73"]);
    expect(splitCents("$250")).toEqual(["$250", ""]);
    expect(splitCents("1.5 BTC")).toEqual(["1.5 BTC", ""]);
  });

  it("sets the cents apart and the rest as one figure", () => {
    const html = renderToStaticMarkup(<Money value="$2,700.50" className="text-money" />);
    expect(html).toContain('class="cents">.50</span>');
    expect(html.replace(/<[^>]+>/gu, "")).toBe("$2,700.50");
  });
});
