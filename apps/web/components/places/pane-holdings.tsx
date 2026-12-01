"use client";

import { AssetLogo, Change } from "@/components/brand/marks";
import { Money } from "@/components/ui/money";
import type { Holding } from "@/lib/data/views";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { DETAIL_ROW } from "./pane-sections";
import { RowMarks } from "./place-marks";
import { takeValue } from "./use-takes";

/**
 * What the take is worth, as the details' one figure: its marks and name (the holding's, when it
 * holds one thing), then the worth in Halo money (44/300, cents half size), and how it moved
 * today under it. Left on the pane's one axis, as its rows are.
 *
 *   (B) BTC 3x long
 *   $573.34
 *   -4.6%
 */
export function PaneWorth({ holdings }: { readonly holdings: readonly Holding[] }) {
  const take = takeValue(holdings);
  if (!take) return null;
  const only = holdings.length === 1 ? holdings[0] : undefined;
  return (
    <div className="flex flex-col px-3 pt-2 pb-2">
      <span className="flex min-w-0 items-center gap-2 text-ui font-medium text-ink">
        {only ? <AssetLogo holding={only} size={20} /> : <RowMarks holds={take.holds} size={20} />}
        <span className="min-w-0 truncate">{only ? only.name : `${holdings.length} holdings`}</span>
      </span>
      <Money value={formatUsdcBalance(take.value)} className="mt-3 text-money" />
      {take.change === null ? null : (
        <Change pct={changePercent(take.change, take.value)} period="today" className="text-ui" />
      )}
    </div>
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
