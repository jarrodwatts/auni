"use client";

import type { CSSProperties } from "react";

import { useTakes } from "@/components/portfolio/use-portfolio";
import { HoldsMarks } from "@/components/places/pane-holdings";
import { ListMoney } from "@/components/ui/money";
import { takeValue } from "@/components/places/use-takes";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A take under this share of what the takes hold is too thin to draw or name. */
const THINNEST = 0.02;
/** At most this many takes, largest first: past them a split stops being read at a glance. */
const MOST = 4;
/** Each take's segment, largest first, a step lighter each, so neighbours part at a glance. */
const INKS = ["bg-ink", "bg-ink/60", "bg-ink/40", "bg-ink/25"] as const;
/** USDC base units in a dollar: the split says whole dollars, a picture, not a statement. */
const DOLLAR = 1_000_000n;

/**
 * What an answer about the owner's money opens with: not the total, which Money says (in the
 * sidebar, beside it on a wide screen), but what the total doesn't: how it is split across the
 * owner's takes. One thin ink bar across the words' column, a segment a take, largest first, each
 * a step lighter than the one before, 2px of paper between them; over each segment, on its own
 * start, that take's marks and its worth in whole dollars, so every label stands on what it
 * names. A segment too thin for its label grows just enough to hold it. The words under it say
 * what it means. Nothing to show (no takes, or none read yet), it is not drawn.
 *
 *   (A) $4,000            (N)(T) $2,932        (B) $573
 *   [===================] [==============]    [====]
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
  // A column a take, as wide as its share, and never narrower than its label.
  const columns: CSSProperties = {
    gridTemplateColumns: shown
      .map(({ take }) => `minmax(max-content, ${Number(take.value / DOLLAR) || 1}fr)`)
      .join(" "),
  };
  return (
    <figure className="grid min-w-0 gap-x-0.5 gap-y-2.5" style={columns} data-slot="reading">
      <figcaption className="sr-only">Your takes</figcaption>
      {shown.map(({ take, held }, index) => (
        <div
          key={take.threadId}
          className="row-start-1 flex min-w-0 items-center gap-2 pe-4 text-ui"
          style={{ gridColumnStart: index + 1 }}
        >
          {held ? <HoldsMarks holds={held.holds} /> : null}
          <span className="sr-only">{take.title}: </span>
          <ListMoney value={formatUsdcBalance(roundDollars(take.value))} pad={false} />
        </div>
      ))}
      {shown.map(({ take }, index) => (
        <span
          key={take.threadId}
          aria-hidden
          className={cn("row-start-2 h-1.5 rounded-full", INKS[index])}
          style={{ gridColumnStart: index + 1 }}
        />
      ))}
    </figure>
  );
}

/** To the nearest whole dollar. */
function roundDollars(baseUnits: bigint): bigint {
  return ((baseUnits + DOLLAR / 2n) / DOLLAR) * DOLLAR;
}
