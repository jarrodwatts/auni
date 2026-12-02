"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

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
/** The least room between two labels, px. */
const LABEL_GAP = 12;

/**
 * What an answer about the owner's money opens with: not the total, which Money says (in the
 * sidebar, beside it on a wide screen), but what the total doesn't: how it is split across the
 * owner's takes. One thin ink bar across the words' column, a segment a take as long as its share
 * and nothing else decides (no label widens one), largest first, each a step lighter than the one
 * before, 2px of paper between them. Over the bar, in a row of their own, each take's marks and
 * its worth in whole dollars, standing over its own segment's start, and moved back only as far
 * as it must be to keep clear of the label before it and inside the column (the last, over a thin
 * segment, ends where the bar does). Labels that can't all stand side by side wrap as a row of
 * their own. The words under it say what it means. Nothing to show (no takes, or none read
 * yet), it is not drawn.
 *
 *   (A) $4,000            (N)(T) $2,932   (B) $573
 *   [========================] [=================] [==]
 */
export function TakesSplit() {
  const { data } = useTakes();
  const takes = (data?.takes ?? [])
    .map((take) => ({ take, held: takeValue(take.holdings) }))
    .filter(({ take }) => take.value > 0n);
  const whole = takes.reduce((sum, { take }) => sum + take.value, 0n);
  const shown =
    whole === 0n
      ? []
      : takes.filter(({ take }) => Number(take.value) / Number(whole) >= THINNEST).slice(0, MOST);
  const labels = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const places = useLabelPlaces(labels, bar, shown.map(({ take }) => take.value).join());
  if (shown.length === 0) return null;
  return (
    <figure className="flex min-w-0 flex-col gap-2.5" data-slot="reading">
      <figcaption className="sr-only">Your takes</figcaption>
      <div
        ref={labels}
        className={cn(
          "min-w-0 text-ui",
          places === "wrap" ? "flex flex-wrap gap-x-3 gap-y-1" : "relative h-6",
        )}
      >
        {shown.map(({ take, held }, index) => (
          <div
            key={take.threadId}
            className={cn(
              "flex h-6 items-center gap-2 whitespace-nowrap",
              places !== "wrap" && "absolute top-0",
            )}
            style={places === "wrap" ? undefined : { left: places?.[index] ?? 0 }}
          >
            {held ? <HoldsMarks holds={held.holds} /> : null}
            <span className="sr-only">{take.title}: </span>
            <ListMoney value={formatUsdcBalance(roundDollars(take.value))} pad={false} />
          </div>
        ))}
      </div>
      {/* Positioned, so each segment's offset is from the bar's own start, as the labels' are. */}
      <div ref={bar} aria-hidden className="relative flex min-w-0 gap-0.5">
        {shown.map(({ take }, index) => (
          <span
            key={take.threadId}
            className={cn("h-1.5 min-w-1 basis-0 rounded-full", INKS[index])}
            style={{ flexGrow: Number(take.value / DOLLAR) || 1 }}
          />
        ))}
      </div>
    </figure>
  );
}

/**
 * Where each label stands, px from the row's start, read from the labels drawn and the bar's
 * segments, again whenever either changes size: `wrap` when they can't stand side by side, null
 * until first measured.
 */
function useLabelPlaces(
  labels: RefObject<HTMLDivElement | null>,
  bar: RefObject<HTMLDivElement | null>,
  values: string,
): readonly number[] | "wrap" | null {
  const [places, setPlaces] = useState<readonly number[] | "wrap" | null>(null);
  useLayoutEffect(() => {
    const row = labels.current;
    const segments = bar.current;
    if (!row || !segments) return undefined;
    const measure = () => {
      const starts = [...segments.children].map((segment) => (segment as HTMLElement).offsetLeft);
      const widths = [...row.children].map((label) => (label as HTMLElement).offsetWidth);
      const next = labelStarts(starts, widths, segments.clientWidth, LABEL_GAP) ?? "wrap";
      setPlaces((was) =>
        was === next ||
        (Array.isArray(was) && Array.isArray(next) && was.every((at, i) => at === next[i]))
          ? was
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(segments);
    for (const label of row.children) observer.observe(label);
    return () => observer.disconnect();
  }, [bar, labels, values]);
  return places;
}

/**
 * Where labels of `widths` stand over segments starting at `starts`, in a row `row` px wide, at
 * least `gap` apart: each at its segment's start where it can be, moved later only to clear the
 * one before it, and earlier only to stay inside the row and clear the one after it. Null when
 * they can't all stand side by side.
 */
export function labelStarts(
  starts: readonly number[],
  widths: readonly number[],
  row: number,
  gap: number,
): number[] | null {
  const needed = widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1);
  if (needed > row) return null;
  const at = widths.map((_, index) => Math.max(0, starts[index] ?? 0));
  for (let index = 1; index < at.length; index++)
    at[index] = Math.max(at[index]!, at[index - 1]! + widths[index - 1]! + gap);
  for (let index = at.length - 1; index >= 0; index--) {
    const end = index === at.length - 1 ? row : at[index + 1]! - gap;
    at[index] = Math.min(at[index]!, end - widths[index]!);
  }
  return at;
}

/** To the nearest whole dollar. */
function roundDollars(baseUnits: bigint): bigint {
  return ((baseUnits + DOLLAR / 2n) / DOLLAR) * DOLLAR;
}
