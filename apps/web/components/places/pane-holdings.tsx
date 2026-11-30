"use client";

import { AssetLogo, Change } from "@/components/brand/marks";
import type { Holding } from "@/lib/data/views";
import { changePercent, formatUsdcBalance, formatUsdcChange } from "@/lib/money";
import { cn } from "@/lib/utils";

import { FoldRow, MORE_CLASS_NAME } from "./pane-sections";

/**
 * Each position the take holds, as a row of the details card: its logo, its name and its value;
 * opened, what it is and how it moved today.
 */
export function PaneHoldings({ holdings }: { readonly holdings: readonly Holding[] }) {
  return holdings.map((holding) => {
    const value = BigInt(holding.value.baseUnits);
    const change =
      holding.todayChangeBaseUnits === null ? null : BigInt(holding.todayChangeBaseUnits);
    return (
      <FoldRow
        key={holding.id}
        icon={<AssetLogo holding={holding} size={16} />}
        label={holding.name}
        end={formatUsdcBalance(value)}
      >
        <p className={cn(MORE_CLASS_NAME, "flex flex-wrap gap-x-2 tabular-nums")}>
          {holding.detail ? <span>{holding.detail}</span> : null}
          {change === null ? null : (
            <span>
              <Change pct={changePercent(change, value)} period="today" />{" "}
              {formatUsdcChange(change)} today
            </span>
          )}
        </p>
      </FoldRow>
    );
  });
}
