"use client";

import { Wallet } from "lucide-react";
import { useState } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { useMoney } from "@/components/money/money-provider";
import { Tip } from "@/components/page/page";
import type { CashPlace } from "@/lib/data/takes";
import type { Holding } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";

import { splitDust } from "./money-groups";
import { FoldingRow, Glyph, Line, LogoStack, MoneyRow } from "./money-rows";
import { OtherTokensDialog, OtherTokensMark } from "./other-tokens";
import { otherTokensLabel } from "./other-tokens-text";

const worth = (holding: Holding) => formatUsdcBalance(BigInt(holding.value.baseUnits));
const sum = (values: readonly bigint[]) => values.reduce((all, value) => all + value, 0n);

const USDC_LOGO = "/brand/tokens/usdc.svg";

/**
 * Cash no take holds, as one row: all of it, which opens to where it is (the owner's wallet,
 * each app that keeps some, any of it on its way between networks) when it's in more than one
 * place. In the wallet alone, the row is all there is to say.
 */
export function CashRow({ places }: { readonly places: readonly CashPlace[] }) {
  const { portfolio } = useMoney();
  const [open, setOpen] = useState(false);
  if (!portfolio) return null;
  const moving = portfolio.holdings.filter(({ id }) => id === "on-the-way");
  const total = sum([
    ...places.map(({ value }) => value),
    ...moving.map((holding) => BigInt(holding.value.baseUnits)),
  ]);
  const mark = <AssetLogo holding={{ logoUrl: USDC_LOGO }} size={32} />;
  const elsewhere = moving.length > 0 || places.some(({ venue }) => venue !== "wallet");
  if (!elsewhere)
    return (
      <MoneyRow mark={mark} name="Cash" tip="In your wallet" value={formatUsdcBalance(total)} />
    );
  return (
    <FoldingRow
      id="cash-places"
      open={open}
      onOpenChange={setOpen}
      mark={mark}
      name="Cash"
      value={formatUsdcBalance(total)}
    >
      {places.map((place) => (
        <Tip key={place.venue} tip={placeNote(place)}>
          <div>
            <Line
              mark={
                place.venue === "wallet" ? (
                  <Glyph>
                    <Wallet />
                  </Glyph>
                ) : (
                  <AssetLogo holding={place} size={24} />
                )
              }
              name={
                <>
                  {place.venue === "wallet" ? "Wallet" : place.name}
                  <span className="sr-only">. {placeNote(place)}</span>
                </>
              }
              value={formatUsdcBalance(place.value)}
            />
          </div>
        </Tip>
      ))}
      {moving.map((holding) => (
        <Line
          key={holding.id}
          mark={<AssetLogo holding={holding} size={24} />}
          name={holding.name}
          sub={holding.detail}
          value={worth(holding)}
        />
      ))}
    </FoldingRow>
  );
}

function placeNote(place: CashPlace): string {
  if (place.venue !== "wallet") return place.savings ? "Earning interest" : "Ready to trade there";
  return place.value > 0n ? "Ready to use" : "None available";
}

/**
 * What no take holds, as one row, "Other", worth all of it, which opens to each thing worth a
 * line, then the crumbs (gas coins, dust) as one line that opens, and the tokens Auni doesn't
 * count, a press from their sheet.
 */
export function OtherRow({ loose }: { readonly loose: readonly Holding[] }) {
  const { portfolio } = useMoney();
  const [open, setOpen] = useState(false);
  const [crumbsOpen, setCrumbsOpen] = useState(false);
  const [tokensOpen, setTokensOpen] = useState(false);
  const { shown, dust } = splitDust(loose, BigInt(portfolio?.totalUsd.baseUnits ?? "0"));
  const uncounted = portfolio?.otherTokens ?? 0;
  if (loose.length === 0 && uncounted === 0) return null;
  const total = sum(loose.map((holding) => BigInt(holding.value.baseUnits)));
  const dustWorth = sum(dust.map((holding) => BigInt(holding.value.baseUnits)));
  return (
    <>
      <FoldingRow
        id="other-holdings"
        open={open}
        onOpenChange={setOpen}
        mark={
          loose.length > 0 ? (
            <LogoStack holdings={loose} on={open ? "wash" : "paper"} />
          ) : (
            <OtherTokensMark size={32} />
          )
        }
        name="Other"
        value={loose.length > 0 ? formatUsdcBalance(total) : undefined}
      >
        {shown.map((holding) => (
          <Line
            key={holding.id}
            mark={<AssetLogo holding={holding} size={24} />}
            name={holding.name}
            sub={holding.detail}
            value={worth(holding)}
          />
        ))}
        {dust.length > 0 && !crumbsOpen ? (
          <Line
            quiet
            mark={<AssetLogo holding={dust[0]!} size={24} />}
            name={dust.length === 1 ? "1 small balance" : `${dust.length} small balances`}
            value={formatUsdcBalance(dustWorth)}
            onClick={() => setCrumbsOpen(true)}
          />
        ) : null}
        {crumbsOpen
          ? dust.map((holding) => (
              <Line
                key={holding.id}
                mark={<AssetLogo holding={holding} size={24} />}
                name={holding.name}
                sub={holding.detail}
                value={worth(holding)}
              />
            ))
          : null}
        {uncounted > 0 ? (
          <Line
            quiet
            mark={<OtherTokensMark size={24} />}
            name={otherTokensLabel(uncounted)}
            onClick={() => setTokensOpen(true)}
          />
        ) : null}
      </FoldingRow>
      <OtherTokensDialog open={tokensOpen} onOpenChange={setTokensOpen} />
    </>
  );
}
