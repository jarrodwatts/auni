import { Tip } from "@/components/page/page";
import { formatUsdcChange } from "@/lib/money";
import { cn } from "@/lib/utils";

import { RollingNumber } from "./rolling-number";

/**
 * What the holdings made or lost over the chart's period (see madeChange): the figure alone,
 * "+$88.63 (0.5%)", in ink with its sign as Halo sets every gain and loss, with what it is over
 * one hover away and read aloud after it ("made in the past week", "lost today"). Money put in or
 * taken out moves the account value above it, never this.
 */
export function ChartChange({
  move,
  label,
  className,
}: {
  readonly move: { readonly change: bigint; readonly percent: number };
  readonly label: string;
  readonly className?: string;
}) {
  // Toned by the rounded amount, so a move under a cent reads as no move at all.
  const amount = formatUsdcChange(move.change);
  const percent = Math.abs(move.percent).toFixed(1);
  const lost = amount.startsWith("−");
  const words = `${lost ? "lost" : "made"} ${label}`;
  return (
    <Tip tip={`${words.charAt(0).toUpperCase()}${words.slice(1)}`}>
      <p className={cn("w-fit text-ui", className)}>
        <span
          className={cn(
            "font-medium transition-colors duration-300",
            lost || amount.startsWith("+") ? "text-ink" : "text-ink-2",
          )}
        >
          <RollingNumber value={`${amount} (${percent}%)`} />
        </span>
        <span className="sr-only"> </span>
        <span className="sr-only truncate">{words}</span>
      </p>
    </Tip>
  );
}
