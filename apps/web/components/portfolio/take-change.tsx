import type { Take } from "@/lib/data/takes";
import { formatUsdcChange } from "@/lib/money";

/**
 * What a take made since it was bought, with its sign as Halo sets every gain and loss:
 * "+$232.29 (8.6%)". Savings made only what they earned, which is what they say, from their
 * first day: "+$15.02 earned", "$0 earned" (a percent of a deposit read as a performance, and
 * "$0 (0.0%)" as a chance to earn already lost, 2026-11-25; "No interest yet" was a sentence
 * where a figure belongs, 2026-12-02). A screen reader hears "since entry" after a take's, so it
 * is never read as the day's move the sidebar shows.
 */
export function TakeChange({
  change,
  savings = false,
}: {
  readonly change: NonNullable<Take["change"]>;
  readonly savings?: boolean;
}) {
  const amount = formatUsdcChange(change.amount);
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
