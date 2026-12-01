import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { AssetLogo, NoMark } from "./marks";

// Tether Gold and Kintsu's staked MON came with no logo and wore a grey coin the council read as
// a chain-link placeholder (2026-12-02); Halo's audit gives a missing mark a lettered plate.
it("draws the first letter of a thing with no logo, and a coin only with no name", () => {
  expect(renderToStaticMarkup(<NoMark size={28} name="Kintsu Staked Monad" />)).toContain(
    ">K</span>",
  );
  expect(renderToStaticMarkup(<NoMark size={28} name="  tether gold" />)).toContain(">T</span>");
  expect(renderToStaticMarkup(<NoMark size={28} />)).toContain("<svg");
  expect(
    renderToStaticMarkup(<AssetLogo holding={{ logoUrl: null, name: "Tether Gold" }} size={20} />),
  ).toContain(">T</span>");
});
