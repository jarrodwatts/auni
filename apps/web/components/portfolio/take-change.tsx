import type { Take } from "@/lib/data/takes";
import { formatUsdcChange } from "@/lib/money";

/**
 * What a take made since it was bought, with its sign as Halo sets every gain and loss, and since
 * when, in words: "+$232.30 since you bought". Under a chart of a chosen period its figure alone
 * read as that period's (council, 2026-12-02), and a take's own is only ever since it bought; its
 * percent went, unsigned beside a signed figure (the hero's change keeps its own).
 */
export function TakeChange({ change }: { readonly change: NonNullable<Take["change"]> }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatUsdcChange(change.amount)} since you bought
    </span>
  );
}
