"use client";

import { AssetLogo, Change } from "@/components/brand/marks";
import { Money } from "@/components/ui/money";
import type { Holding } from "@/lib/data/views";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { DETAIL_ROW } from "./pane-sections";
import { takeValue, type TakeValue } from "./use-takes";

/**
 * What the take is worth, as the details' one figure: its marks and name (the holding's, when it
 * holds one thing), then the worth in Halo money (44/300, cents half size), and how it moved
 * today under it. Left on the pane's one axis, as its rows are.
 *
 *   (B) BTC 3x long
 *   $573.34
 *   -4.6% today
 */
export function PaneWorth({ holdings }: { readonly holdings: readonly Holding[] }) {
  const take = takeValue(holdings);
  if (!take) return null;
  const only = holdings.length === 1 ? holdings[0] : undefined;
  return (
    <div className="flex flex-col px-3 pt-2 pb-2">
      <span className="flex min-w-0 items-center gap-2 text-ui font-medium text-ink">
        <HoldsMarks holds={take.holds} />
        <span className="min-w-0 truncate">{only ? only.name : `${holdings.length} holdings`}</span>
      </span>
      <Money value={formatUsdcBalance(take.value)} className="mt-3 text-money" />
      {/* Tight under the figure, as one value with it: the figure's line keeps room under its
          digits that would set the change apart. */}
      {/* Its period said, so the move is never read as since the take began. */}
      {take.change === null ? null : (
        <span className="-mt-1 text-ui text-ink-2">
          <Change pct={changePercent(take.change, take.value)} period="today" />
          <span aria-hidden> today</span>
        </span>
      )}
    </div>
  );
}

/**
 * What a take holds, by its name or its worth, outside a list: its largest holding's logo at
 * 20px, and a second beside it, overlapping it over a ring of the paper, so each reads as itself
 * (a pair shrunk into one mark's square, as a list keeps its titles on one edge, blurred into one
 * blot at a title's size).
 */
export function HoldsMarks({ holds }: { readonly holds: TakeValue["holds"] }) {
  return (
    <span aria-hidden className="flex flex-none">
      {holds.slice(0, 2).map((holding, index) => (
        <span
          key={holding.id}
          className={cn(
            "flex rounded-full",
            index > 0 && "-ms-1.5 ring-2 ring-(--mark-ring,var(--paper))",
          )}
        >
          <AssetLogo holding={holding} size={20} />
        </span>
      ))}
    </span>
  );
}

/**
 * Each position a take of several holds, as a row of the details under its worth: its logo, its name over what it
 * is, and its value over how it moved today. Nothing to open: the row says it all.
 *
 *   (B)  BTC 3x long          $573.34
 *        0.0163 BTC at 3x      -4.6%
 */
export function PaneHoldings({ holdings }: { readonly holdings: readonly Holding[] }) {
  return holdings.map((holding) => {
    const value = BigInt(holding.value.baseUnits);
    const change =
      holding.todayChangeBaseUnits === null ? null : BigInt(holding.todayChangeBaseUnits);
    return (
      <div key={holding.id} className={cn(DETAIL_ROW, "min-h-14")}>
        <AssetLogo holding={holding} size={28} />
        {/* A line each, so what it is shares its line only with today's small move. */}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{holding.name}</span>
            <span className="flex-none font-medium tabular-nums">{formatUsdcBalance(value)}</span>
          </span>
          {holding.detail || change !== null ? (
            <span className="flex items-baseline justify-between gap-3 text-caption text-ink-2">
              <span className="min-w-0 truncate">{holding.detail}</span>
              {change === null ? null : (
                <Change pct={changePercent(change, value)} period="today" className="flex-none" />
              )}
            </span>
          ) : null}
        </span>
      </div>
    );
  });
}
