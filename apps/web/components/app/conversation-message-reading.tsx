"use client";

import { useTakes } from "@/components/portfolio/use-portfolio";
import { HoldsMarks } from "@/components/places/pane-holdings";
import { ListMoney } from "@/components/places/place-marks";
import { takeValue } from "@/components/places/use-takes";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A take under this share of what the takes hold is too thin to draw or name. */
const THINNEST = 0.02;
/** At most this many takes, largest first: past them a split stops being read at a glance. */
const MOST = 4;
/** Each take's segment, largest first, a step lighter each, so neighbours part at a glance. */
const INKS = ["bg-ink", "bg-ink/60", "bg-ink/40", "bg-ink/25"] as const;

/**
 * What an answer about the owner's money opens with: not the total, which Money says (in the
 * sidebar, beside it on a wide screen), but what the total doesn't: how it is split across the
 * owner's takes, as each take's marks and worth over one thin ink bar, a segment a take in the
 * same order, each a step lighter than the one before, 2px of paper between them. The words under it say what it means. Nothing to show
 * (no takes, or none read yet), it is not drawn.
 *
 *   (A) $4,000.00   (N)(T) $2,932.30   (B) $573.34
 *   [=================== ============== ===]
 */
export function TakesSplit() {
  const { data } = useTakes();
  const takes = (data?.takes ?? [])
    .map((take) => ({ take, held: takeValue(take.holdings) }))
    .filter(({ take }) => take.value > 0n);
  const whole = takes.reduce((sum, { take }) => sum + take.value, 0n);
  if (whole === 0n) return null;
  const shown = takes
    .filter(({ take }) => Number(take.value) / Number(whole) >= THINNEST)
    .slice(0, MOST);
  if (shown.length === 0) return null;
  const drawn = shown.reduce((sum, { take }) => sum + take.value, 0n);
  return (
    <figure className="flex min-w-0 flex-col gap-2.5" data-slot="reading">
      <figcaption className="sr-only">Your takes</figcaption>
      <ul className="flex min-h-6 flex-wrap items-center gap-x-5 gap-y-1">
        {shown.map(({ take, held }) => (
          <li key={take.threadId} className="flex items-center gap-2 text-ui">
            {held ? <HoldsMarks holds={held.holds} /> : null}
            <span className="sr-only">{take.title}: </span>
            <ListMoney value={formatUsdcBalance(take.value)} />
          </li>
        ))}
      </ul>
      <div aria-hidden className="flex h-1.5 max-w-md gap-0.5">
        {shown.map(({ take }, index) => (
          <span
            key={take.threadId}
            className={cn("h-full min-w-1 rounded-full", INKS[index])}
            style={{ flexGrow: Number(take.value) / Number(drawn), flexBasis: 0 }}
          />
        ))}
      </div>
    </figure>
  );
}
