import type { Take } from "@/lib/data/takes";
import { formatUsdcChange } from "@/lib/money";

/**
 * What a take made since it was bought, with its sign as Halo sets every gain and loss:
 * "+$232.29 (8.6%)". Savings made only what they earned, which is what they say once they have:
 * "+$15.02 earned" (a percent of a deposit read as a performance, and "$0 (0.0%)" as a chance to
 * earn already lost, 2026-11-25). Until a cent has come in they say nothing: "$0 earned" was a
 * zero where the owner looks for a result, and "No interest yet" a sentence where a figure
 * belongs (councils, 2026-12-02). A screen reader hears "since entry" after a take's, so it is
 * never read as the day's move the sidebar shows.
 */
export function TakeChange({
  change,
  savings = false,
}: {
  readonly change: NonNullable<Take["change"]>;
  readonly savings?: boolean;
}) {
  const amount = formatUsdcChange(change.amount);
  // "$0", unsigned, is less than a cent either way.
  if (savings && amount === "$0") return null;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {savings ? (
        `${amount} earned`
      ) : (
        <>
          {amount} ({Math.abs(change.percent).toFixed(1)}%)
          <span className="sr-only"> since entry</span>
        </>
      )}
    </span>
  );
}
