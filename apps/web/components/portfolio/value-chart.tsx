// The chart's frame adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/
// components/usage/UsageProviderChart.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3
// Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import type { ActivityItemWire } from "@auni/shared";
import { useMemo, useRef, useState, type PointerEvent } from "react";

import { amountText, TONE_CLASS_NAME } from "@/components/activity/activity-groups";
import type { BalanceHistoryPoint } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { chartPoints } from "./chart-points";
import type { ChartRange } from "./chart-ranges";
import { axisTimes, chartTicks, clockTime, stampAt, tickLabel } from "./value-chart-scale";

/** The drawing's own units: the SVG stretches to its box, its strokes kept 1px and 2px. */
const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 224;
/** Air above the highest tick, so the line's top never touches the box. */
const TOP = 6;

/**
 * Account value over the period, as T3's Usage chart: a column of dollar ticks, their grid lines,
 * the line in the link colour, three dates under it, and a quiet hover line with a glass card
 * saying when and how much. Each move over the period is a bead on the line (Auni's own), which
 * opens its receipt; today is a dot at its end.
 */
export function ValueChart({
  points,
  range,
  moves,
  onOpenMove,
  className,
}: {
  readonly points: readonly BalanceHistoryPoint[];
  readonly range: ChartRange;
  /** Every move the owner has, newest first; those inside the period become beads. */
  readonly moves: readonly ActivityItemWire[];
  readonly onOpenMove: (item: ActivityItemWire) => void;
  readonly className?: string;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const drawn = useMemo(() => chartPoints(points), [points]);

  const geometry = useMemo(() => {
    const first = drawn[0];
    const last = drawn.at(-1);
    if (!first || !last) return null;
    const times = drawn.map(({ observedAt }) => Date.parse(observedAt));
    const values = drawn.map(({ baseUnits }) => Number(baseUnits) / 1e6);
    const start = times[0]!;
    const span = times.at(-1)! - start || 1;
    const scale = chartTicks(Math.min(...values), Math.max(...values));
    const x = (at: number) => ((at - start) / span) * VIEW_WIDTH;
    const y = (value: number) =>
      TOP + (1 - (value - scale.lo) / (scale.hi - scale.lo || 1)) * (VIEW_HEIGHT - TOP - 2);
    const line = times
      .map((at, index) => `${index ? "L" : "M"}${x(at).toFixed(1)} ${y(values[index]!).toFixed(1)}`)
      .join("");
    // The value at a moment between two readings, along the straight line between them.
    const valueAt = (at: number) => {
      const after = times.findIndex((time) => time >= at);
      if (after <= 0) return values[after === 0 ? 0 : values.length - 1]!;
      const share = (at - times[after - 1]!) / (times[after]! - times[after - 1]! || 1);
      return values[after - 1]! + (values[after]! - values[after - 1]!) * share;
    };
    const beads = moves
      .map((item) => ({ item, at: Date.parse(item.at) }))
      .filter(({ at }) => at >= start && at <= times.at(-1)!)
      .map(({ item, at }) => ({ item, at, x: x(at), y: y(valueAt(at)) }));
    return { times, values, scale, x, y, line, beads, start, span };
  }, [drawn, moves]);

  if (!geometry) return null;
  const { times, values, scale, x, y, line, beads } = geometry;
  const [axisStart, axisMiddle, axisEnd] = axisTimes(times);
  const today = range === "Today";
  const xLabels = today
    ? [clockTime(axisStart), clockTime(axisMiddle), "Now"]
    : [axisStart, axisMiddle, axisEnd].map((at) => stampAt(at, "day"));

  // The reading nearest the pointer, or the bead it's close to, which the hover snaps to.
  const reading = hover === null ? null : nearest(times, hover);
  const near =
    hover === null
      ? null
      : (beads.find(({ at }) => Math.abs(at - hover) <= geometry.span / 60) ?? null);
  const shownAt = near?.at ?? (reading === null ? null : times[reading]!);
  const shownValue = near ? null : reading === null ? null : values[reading]!;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHover(geometry.start + share * geometry.span);
  };

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <div className="flex min-w-0 gap-2">
        <div aria-hidden className="relative h-46 w-11 flex-none sm:h-56 sm:w-14">
          {scale.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-micro whitespace-nowrap text-muted-foreground tabular-nums"
              style={{ top: `${(y(tick) / VIEW_HEIGHT) * 100}%` }}
            >
              {tickLabel(tick, scale.step)}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          role="group"
          aria-label="Account value"
          className="relative h-46 min-w-0 flex-1 touch-pan-y sm:h-56"
          onPointerMove={point}
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse") point(event);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <svg
            aria-hidden
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            preserveAspectRatio="none"
            className="block size-full overflow-visible"
          >
            {scale.ticks.map((tick) => (
              <line
                key={tick}
                x1="0"
                x2={VIEW_WIDTH}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-border"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={line}
              fill="none"
              className="stroke-link"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {shownAt === null ? null : (
            <span
              aria-hidden
              className="pointer-events-none absolute top-1.5 bottom-0 w-px bg-muted-foreground"
              style={{ left: `${(x(shownAt) / VIEW_WIDTH) * 100}%` }}
            />
          )}
          {beads.map(({ item, x: at, y: height }) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${item.title}, ${stampAt(Date.parse(item.at), "day-time")}`}
              onClick={() => onOpenMove(item)}
              data-hot={near?.item.id === item.id || undefined}
              className="group/bead absolute z-[2] -mt-[9px] -ml-[9px] grid size-[18px] cursor-pointer place-items-center rounded-full focus-ring"
              style={{
                left: `${(at / VIEW_WIDTH) * 100}%`,
                top: `${(height / VIEW_HEIGHT) * 100}%`,
              }}
            >
              <span className="size-[7px] rounded-full bg-foreground ring-[1.5px] ring-background transition-transform duration-150 ease-standard group-hover/bead:scale-[1.45] group-data-hot/bead:scale-[1.45]" />
            </button>
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute z-[1] -mt-[4.5px] -ml-[4.5px] size-[9px] rounded-full bg-link ring-2 ring-background"
            style={{ left: "100%", top: `${(y(values.at(-1)!) / VIEW_HEIGHT) * 100}%` }}
          />
          {shownAt === null ? null : (
            <HoverCard
              left={x(shownAt) / VIEW_WIDTH}
              stamp={stampAt(shownAt, today ? "time" : range === "1W" ? "day-time" : "day")}
              value={shownValue}
              move={near?.item ?? null}
            />
          )}
        </div>
      </div>
      <div
        aria-hidden
        className="flex justify-between pl-[52px] text-micro text-muted-foreground uppercase tabular-nums sm:pl-16"
      >
        {xLabels.map((label, index) => (
          <span key={index}>{label}</span>
        ))}
      </div>
      <p className="sr-only">
        Account value from {formatUsdcBalance(drawn[0]!.baseUnits)} on{" "}
        {stampAt(times[0]!, "day-time")} to {formatUsdcBalance(drawn.at(-1)!.baseUnits)} now.
      </p>
    </div>
  );
}

/** The index of the reading nearest `at`. */
function nearest(times: readonly number[], at: number): number {
  const after = times.findIndex((time) => time >= at);
  if (after === -1) return times.length - 1;
  if (after === 0) return 0;
  return at - times[after - 1]! < times[after]! - at ? after - 1 : after;
}

/**
 * The glass card that follows the pointer: when, the value then, and the move at a bead. It sits
 * to the right of the hover line, or to its left where it would run off the plot.
 */
function HoverCard({
  left,
  stamp,
  value,
  move,
}: {
  /** Where the hover line is, as a share of the plot's width. */
  readonly left: number;
  readonly stamp: string;
  readonly value: number | null;
  readonly move: ActivityItemWire | null;
}) {
  const flip = left > 0.62;
  return (
    <div
      role="status"
      className="glass pointer-events-none absolute top-2 z-[5] max-w-60 min-w-36 rounded-card border border-hairline-soft bg-popover/84 px-2.5 py-2 text-caption shadow-sheet"
      style={
        flip
          ? { right: `calc(${(1 - left) * 100}% + 12px)` }
          : { left: `calc(${left * 100}% + 12px)` }
      }
    >
      <p className="mb-1 text-muted-foreground">{stamp}</p>
      {value === null ? null : (
        <p className="flex justify-between gap-3 tabular-nums">
          <span className="text-muted-foreground">Account value</span>
          <span className="text-ink">{formatUsdcBalance(BigInt(Math.round(value * 1e6)))}</span>
        </p>
      )}
      {move ? (
        <p
          className={cn(
            "flex justify-between gap-3 tabular-nums",
            value !== null && "mt-1 border-t border-border pt-1",
          )}
        >
          <span className="truncate text-ink">{move.title}</span>
          {move.amount ? (
            <span className={TONE_CLASS_NAME[move.amount.tone]}>{amountText(move.amount)}</span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
