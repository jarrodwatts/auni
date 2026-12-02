import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { AssetLogo, NoMark } from "./marks";

// Tether Gold and Kintsu's staked MON came with no logo and wore a grey coin the council read as
// a chain-link placeholder (2026-12-02); Halo's audit gives a missing mark a lettered disc. Then
// a lettered disc read as initials where the owner knows the thing by its logo (2026-12-02 shell
// council): what Auni ships art for wears it.
it("draws the art Auni ships for a thing with no logo, by its whole name", () => {
  expect(renderToStaticMarkup(<NoMark size={28} name="Kintsu Staked Monad" />)).toContain(
    "smon.png",
  );
  expect(renderToStaticMarkup(<NoMark size={28} name="Kintsu" />)).toContain("kintsu.png");
  expect(
    renderToStaticMarkup(<AssetLogo holding={{ logoUrl: null, name: "Tether Gold" }} size={20} />),
  ).toContain("xaut0.png");
  // A logo core sends always wins.
  expect(
    renderToStaticMarkup(
      <AssetLogo holding={{ logoUrl: "/brand/tokens/btc.svg", name: "Tether Gold" }} size={20} />,
    ),
  ).not.toContain("xaut0.png");
  // Never by a symbol, which any token can copy.
  expect(renderToStaticMarkup(<NoMark size={28} name="USDC" />)).toContain(">U</span>");
});

it("draws the first letter of a thing with no logo and no art, and a coin only with no name", () => {
  expect(renderToStaticMarkup(<NoMark size={28} name="  morpho vault" />)).toContain(">M</span>");
  expect(renderToStaticMarkup(<NoMark size={28} />)).toContain("<svg");
  expect(
    renderToStaticMarkup(<AssetLogo holding={{ logoUrl: null, name: "Pendle" }} size={20} />),
  ).toContain(">P</span>");
});
