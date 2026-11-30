"use client";

import { useState, type ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { useMoney } from "@/components/money/money-provider";
import { DefLine, Fold, FoldChevron, Group, PageSection, Tip } from "@/components/page/page";
import type { CashPlace } from "@/lib/data/takes";
import type { Holding } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";

import { splitDust } from "./money-groups";
import { OtherTokensDialog, OtherTokensMark } from "./other-tokens";
import { otherTokensLabel } from "./other-tokens-text";
import { ROW_BUTTON } from "./your-takes";

const worth = (holding: Holding) => formatUsdcBalance(BigInt(holding.value.baseUnits));

/**
 * One line of a group that doesn't open: its mark where a take's sits (past the chevron's
 * room), what it is and how much, and what it's worth.
 */
function PlainRow({
  mark,
  name,
  sub,
  value,
  tip,
}: {
  readonly mark: ReactNode;
  readonly name: string;
  readonly sub?: string;
  readonly value: string;
  readonly tip?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 py-3 pr-3.5 pl-[42px] sm:pr-4 sm:pl-11">
      <span className="flex w-[34px] flex-none">{mark}</span>
      <Tip tip={tip}>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-ui font-medium text-ink">
            {name}
            {tip ? <span className="sr-only">. {tip}</span> : null}
          </span>
          {sub ? (
            <span className="truncate text-caption leading-[18px] text-muted-foreground">
              {sub}
            </span>
          ) : null}
        </span>
      </Tip>
      <span className="flex-none text-ui font-medium whitespace-nowrap text-ink tabular-nums">
        {value}
      </span>
    </div>
  );
}

/**
 * Cash no take holds, by where it is, as Withdraw says it: the owner's wallet, each app that
 * keeps some (what it does there one hover away), and any of it on its way between networks.
 */
export function CashGroup({ places }: { readonly places: readonly CashPlace[] }) {
  const { portfolio } = useMoney();
  if (!portfolio) return null;
  const moving = portfolio.holdings.filter(({ id }) => id === "on-the-way");
  return (
    <PageSection id="sec-cash" aria-label="Cash" title="Cash">
      <Group>
        {places.map((place) => (
          <PlainRow
            key={place.venue}
            mark={
              <AssetLogo
                holding={{ logoUrl: place.venue === "wallet" ? USDC_LOGO : place.logoUrl }}
                size={20}
              />
            }
            name={place.venue === "wallet" ? "Wallet" : place.name}
            value={formatUsdcBalance(place.value)}
            tip={placeNote(place)}
          />
        ))}
        {moving.map((holding) => (
          <PlainRow
            key={holding.id}
            mark={<AssetLogo holding={holding} size={20} />}
            name={holding.name}
            sub={holding.detail}
            value={worth(holding)}
          />
        ))}
      </Group>
    </PageSection>
  );
}

const USDC_LOGO = "/brand/tokens/usdc.svg";

function placeNote(place: CashPlace): string {
  if (place.venue !== "wallet") return place.savings ? "Earning interest" : "Ready to trade there";
  return place.value > 0n ? "Ready to use" : "None available";
}

/**
 * What no take holds: anything worth a row, then the crumbs (gas coins, dust) and the tokens
 * Auni doesn't count, folded into one row that opens.
 */
export function OtherHoldings({ loose }: { readonly loose: readonly Holding[] }) {
  const { portfolio } = useMoney();
  const [open, setOpen] = useState(false);
  const [tokensOpen, setTokensOpen] = useState(false);
  const { shown, dust } = splitDust(loose, BigInt(portfolio?.totalUsd.baseUnits ?? "0"));
  const uncounted = portfolio?.otherTokens ?? 0;
  if (shown.length === 0 && dust.length === 0 && uncounted === 0) return null;
  const folded = dust.length + (uncounted > 0 ? 1 : 0);
  const dustWorth = dust.reduce((sum, holding) => sum + BigInt(holding.value.baseUnits), 0n);
  return (
    <PageSection
      id="sec-other"
      aria-label="Other holdings"
      title="Other holdings"
      tip="Not part of a take"
    >
      <Group>
        {shown.map((holding) => (
          <PlainRow
            key={holding.id}
            mark={<AssetLogo holding={holding} size={20} />}
            name={holding.name}
            sub={holding.detail}
            value={worth(holding)}
          />
        ))}
        {folded > 0 ? (
          <div>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="small-balances"
              onClick={() => setOpen(!open)}
              className={ROW_BUTTON}
            >
              <FoldChevron open={open} />
              <span className="flex w-[34px] flex-none">
                {dust[0] ? (
                  <AssetLogo holding={dust[0]} size={20} />
                ) : (
                  <OtherTokensMark size={20} />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-ui font-medium text-ink">
                Small balances
              </span>
              {dust.length > 0 ? (
                <span className="flex-none text-ui font-medium text-ink tabular-nums">
                  {formatUsdcBalance(dustWorth)}
                </span>
              ) : null}
            </button>
            <Fold
              open={open}
              id="small-balances"
              className="flex flex-col gap-1 py-2 pr-3.5 pb-3.5 pl-3.5 sm:pr-4 sm:pl-11"
            >
              {dust.map((holding) => (
                <DefLine
                  key={holding.id}
                  mark={<AssetLogo holding={holding} size={20} />}
                  name={holding.name}
                  sub={holding.detail}
                  value={worth(holding)}
                />
              ))}
              {uncounted > 0 ? (
                <DefLine
                  mark={<OtherTokensMark size={20} />}
                  name={otherTokensLabel(uncounted)}
                  sub="Not counted in your total"
                  onClick={() => setTokensOpen(true)}
                />
              ) : null}
            </Fold>
          </div>
        ) : null}
      </Group>
      <OtherTokensDialog open={tokensOpen} onOpenChange={setTokensOpen} />
    </PageSection>
  );
}
