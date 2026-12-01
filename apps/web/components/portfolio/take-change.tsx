import type { Take } from "@/lib/data/takes";
import { formatUsdcChange } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * What a take or one of its holdings made since it was bought, in ink with its sign as Halo sets
 * every gain and loss: "+$232.29 (8.6%)". A screen reader hears "since entry" after it, so it is
 * never read as the day's move the sidebar shows. Savings made only what they earned: "+$15.02
 * earned", or "No interest yet".
 */
export function TakeChange({
  change,
  savings = false,
  className,
}: {
  readonly change: NonNullable<Take["change"]>;
  readonly savings?: boolean;
  readonly className?: string;
}) {
  // Read by the rounded amount, so a move under a cent reads as no move at all.
  const amount = formatUsdcChange(change.amount);
  const up = amount.startsWith("+");
  if (savings) {
    return (
      <span
        className={cn("whitespace-nowrap tabular-nums", up ? "text-ink" : "text-ink-2", className)}
      >
        {up ? `${amount} earned` : "No interest yet"}
      </span>
    );
  }
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      {amount} ({Math.abs(change.percent).toFixed(1)}%)
      <span className="sr-only"> since entry</span>
    </span>
  );
}
