"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import { useTakes } from "@/components/portfolio/use-portfolio";
import { HoldsMarks } from "@/components/places/pane-holdings";
import { ListMoney } from "@/components/ui/money";
import { takeValue } from "@/components/places/use-takes";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A take under this share of the owner's money is too thin to draw or name. */
const THINNEST = 0.02;
/** At most this many takes, largest first: past them a split stops being read at a glance. */
const MOST = 4;
/**
 * Each take's segment, largest first, a clear step lighter each, so neighbours part at a glance;
 * the rest of the money, faintest of all, last.
 */
const INKS = ["bg-ink", "bg-ink/55", "bg-ink/28", "bg-ink/16"] as const;
const REST_INK = "bg-ink/8";
/** USDC base units in a dollar: the split says whole dollars, a picture, not a statement. */
const DOLLAR = 1_000_000n;
/** The least room between two labels, px. */
const LABEL_GAP = 12;
/** How much of a label's start must stand over its own segment, px: its mark, at least. */
const OVER = 8;

/**
 * What an answer about the owner's money opens with: not the total, which Money says (in the
 * sidebar, beside it on a wide screen), but what the total doesn't: how it is split. One ink bar,
 * 8px, across the words' column, the whole of the owner's money: a segment a take as long as its
 * share and nothing else decides (no label widens one), largest first, each a clear step lighter
 * than the one before, then the rest (cash, and what no take holds) faint at its end, 2px of
 * paper between them. Each take's marks and its worth in whole dollars stand over its own
 * segment, from its start, moved on only to clear the label before it; one that can't, over a
 * thin segment on a phone, stands under it instead. The rest is unnamed: the faint length says
 * it. Labels that can't all stand by their segments wrap as a row of their own. The words under
 * it say what it means. Nothing to show (no takes, or none read yet), it is not drawn.
 *
 *   (A) $4,000     (N)(T) $2,932  (B) $573
 *   [=========] [=======] [=] [.......................]
 */
export function TakesSplit() {
  const { data } = useTakes();
  const takes = (data?.takes ?? [])
    .map((take) => ({ take, held: takeValue(take.holdings) }))
    .filter(({ take }) => take.value > 0n);
  const everything =
    takes.reduce((sum, { take }) => sum + take.value, 0n) +
    (data?.loose ?? []).reduce((sum, holding) => sum + BigInt(holding.value.baseUnits), 0n) +
    (data?.cash ?? []).reduce((sum, place) => sum + place.value, 0n);
  const shown =
    everything === 0n
      ? []
      : takes
          .filter(({ take }) => Number(take.value) / Number(everything) >= THINNEST)
          .slice(0, MOST);
  const rest = everything - shown.reduce((sum, { take }) => sum + take.value, 0n);
  const figure = useRef<HTMLElement>(null);
  const places = useLabelPlaces(figure, `${shown.map(({ take }) => take.value).join()}:${rest}`);
  if (shown.length === 0) return null;
  const wrap = places === "wrap";
  const label = ({ take, held }: (typeof shown)[number], index: number) => (
    <div
      key={take.threadId}
      data-label={index}
      className={cn("flex h-6 items-center gap-2 whitespace-nowrap", !wrap && "absolute top-0")}
      style={wrap ? undefined : { left: Array.isArray(places) ? places[index]?.x : 0 }}
    >
      {held ? <HoldsMarks holds={held.holds} /> : null}
      <span className="sr-only">{take.title}: </span>
      <ListMoney value={formatUsdcBalance(roundDollars(take.value))} pad={false} />
    </div>
  );
  const under = (index: number) => Array.isArray(places) && places[index]?.below === true;
  return (
    <figure ref={figure} className="flex min-w-0 flex-col gap-2.5 text-ui" data-slot="reading">
      <figcaption className="sr-only">Your money, by take</figcaption>
      <div className={cn("min-w-0", wrap ? "flex flex-wrap gap-x-3 gap-y-1" : "relative h-6")}>
        {shown.map((each, index) => (under(index) ? null : label(each, index)))}
      </div>
      {/* Positioned, so each segment's offset is from the bar's own start, as the labels' are. */}
      <div data-bar="" aria-hidden className="relative flex min-w-0 gap-0.5">
        {shown.map(({ take }, index) => (
          <span
            key={take.threadId}
            data-take=""
            className={cn("h-2 min-w-1 basis-0 rounded-full", INKS[index])}
            style={{ flexGrow: Number(take.value / DOLLAR) || 1 }}
          />
        ))}
        {rest > 0n ? (
          <span
            className={cn("h-2 min-w-1 basis-0 rounded-full", REST_INK)}
            style={{ flexGrow: Number(rest / DOLLAR) || 1 }}
          />
        ) : null}
      </div>
      {shown.some((_, index) => under(index)) ? (
        <div className="relative h-6 min-w-0">
          {shown.map((each, index) => (under(index) ? label(each, index) : null))}
        </div>
      ) : null}
      {rest > 0n ? (
        <p className="sr-only">Everything else: {formatUsdcBalance(roundDollars(rest))}</p>
      ) : null}
    </figure>
  );
}

/** Where a label stands: px from the row's start, and over the bar or under it. */
interface LabelPlace {
  readonly x: number;
  readonly below: boolean;
}

/**
 * Where each label stands, read from the labels drawn and the bar's take segments, again
 * whenever either changes size or a label changes rows: `wrap` when they can't all stand by their
 * segments, null until first measured.
 */
function useLabelPlaces(
  figure: RefObject<HTMLElement | null>,
  values: string,
): readonly LabelPlace[] | "wrap" | null {
  const [places, setPlaces] = useState<readonly LabelPlace[] | "wrap" | null>(null);
  const drawn = Array.isArray(places) ? places.map(({ below }) => Number(below)).join() : places;
  useLayoutEffect(() => {
    const root = figure.current;
    const bar = root?.querySelector<HTMLElement>("[data-bar]");
    if (!root || !bar) return undefined;
    const labels = () =>
      [...root.querySelectorAll<HTMLElement>("[data-label]")].toSorted(
        (a, b) => Number(a.dataset.label) - Number(b.dataset.label),
      );
    const measure = () => {
      const spans = [...bar.querySelectorAll<HTMLElement>("[data-take]")].map((segment) => ({
        start: segment.offsetLeft,
        end: segment.offsetLeft + segment.offsetWidth,
      }));
      const widths = labels().map((label) => label.offsetWidth);
      const next = labelPlaces(spans, widths, bar.clientWidth, LABEL_GAP) ?? "wrap";
      setPlaces((was) =>
        was === next ||
        (Array.isArray(was) &&
          Array.isArray(next) &&
          was.length === next.length &&
          was.every((at, i) => at.x === next[i]!.x && at.below === next[i]!.below))
          ? was
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    for (const label of labels()) observer.observe(label);
    return () => observer.disconnect();
  }, [figure, values, drawn]);
  return places;
}

/**
 * Where labels of `widths` stand by their segments (`spans`, px), in a row `row` px wide, at
 * least `gap` apart: each over its segment, from its start where it can be, moved later only to
 * clear the label before it on its row, and only as far as its start still stands over its own
 * segment (`OVER`); earlier only to stay inside the row. One that can't stand over its segment
 * stands under it, by the same rule. Null when one can do neither.
 */
export function labelPlaces(
  spans: readonly { readonly start: number; readonly end: number }[],
  widths: readonly number[],
  row: number,
  gap: number,
): LabelPlace[] | null {
  const ends = { above: -Infinity, below: -Infinity };
  const placed: LabelPlace[] = [];
  for (const [index, width] of widths.entries()) {
    const span = spans[index] ?? { start: 0, end: 0 };
    const from = Math.max(0, Math.min(span.start, row - width));
    const latest = Math.min(row - width, Math.max(from, span.end - OVER));
    const tier = (["above", "below"] as const).find(
      (side) => Math.max(from, ends[side] + gap) <= latest,
    );
    if (!tier) return null;
    const x = Math.max(from, ends[tier] + gap);
    ends[tier] = x + width;
    placed.push({ x, below: tier === "below" });
  }
  return placed;
}

/** To the nearest whole dollar. */
function roundDollars(baseUnits: bigint): bigint {
  return ((baseUnits + DOLLAR / 2n) / DOLLAR) * DOLLAR;
}
