"use client";

import { AssetLogo, Change } from "@/components/brand/marks";
import type { Holding } from "@/lib/data/views";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { DETAIL_ROW } from "./pane-sections";

/**
 * Each position the take holds, as a row of the details card: its logo, its name over what it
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
