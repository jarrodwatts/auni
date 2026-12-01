"use client";

import type { ActivityItemWire } from "@auni/shared";
import { useMemo, useRef, useState, type PointerEvent } from "react";

import { ItemValue } from "@/components/activity/activity-receipt";
import type { BalanceHistoryPoint } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import { chartPoints } from "./chart-points";
import type { ChartRange } from "./chart-ranges";
import { nearestWithin, smoothPath, stampAt, valueBounds } from "./value-chart-scale";

/** The drawing's own units: the SVG stretches to its box, its stroke kept 2px. */
const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 224;

/**
 * Account value over the period, as one ink line and nothing else: no axis, no grid, the line
 * smoothed through every reading and filling its box, and now as a dot at its end. Pointing along it shows when and how much on a
 * small floating card; near a move it snaps to it, its bead shows, and a press opens its
 * receipt. The beads wait unseen until then (and for a keyboard, each one as it's reached), so
 * the line at rest carries no marks to explain.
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
    const { lo, hi } = valueBounds(Math.min(...values), Math.max(...values));
    const x = (at: number) => ((at - start) / span) * VIEW_WIDTH;
    const y = (value: number) => (1 - (value - lo) / (hi - lo || 1)) * VIEW_HEIGHT;
    const line = smoothPath(times.map((at, index) => [x(at), y(values[index]!)] as const));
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
    return { times, values, x, y, line, beads, start, span };
  }, [drawn, moves]);

  if (!geometry) return null;
  const { times, values, x, y, line, beads } = geometry;

  // The reading nearest the pointer, or the bead it's close to, which the hover snaps to.
  const reading = hover === null ? null : nearest(times, hover);
  const near = hover === null ? null : nearestWithin(beads, hover, geometry.span / 60);
  const shownAt = near?.at ?? (reading === null ? null : times[reading]!);
  const shownValue = near ? null : reading === null ? null : values[reading]!;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHover(geometry.start + share * geometry.span);
  };

  return (
    <div className={cn("min-w-0", className)}>
      <div
        ref={plot}
        role="group"
        aria-label="Account value"
        // Its end stands a dot's half in, so the dot's edge meets the figures' edge below.
        className="relative me-[5px] h-32 min-w-0 touch-pan-y sm:h-40"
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
          <path
            d={line}
            fill="none"
            className="stroke-ink"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {shownAt === null ? null : (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-px bg-hairline"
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
            className="group/bead absolute z-[2] -mt-[11px] -ml-[11px] grid size-[22px] cursor-pointer place-items-center rounded-full focus-ring"
            style={{
              left: `${(at / VIEW_WIDTH) * 100}%`,
              top: `${(height / VIEW_HEIGHT) * 100}%`,
            }}
          >
            <span className="size-2 scale-50 rounded-full bg-ink opacity-0 ring-2 ring-paper transition-[opacity,scale] duration-150 ease-standard group-focus-visible/bead:scale-100 group-focus-visible/bead:opacity-100 group-data-hot/bead:scale-100 group-data-hot/bead:opacity-100" />
          </button>
        ))}
        <span
          aria-hidden
          className="pointer-events-none absolute z-[1] -mt-[5px] -ml-[5px] size-[10px] rounded-full bg-ink"
          style={{ left: "100%", top: `${(y(values.at(-1)!) / VIEW_HEIGHT) * 100}%` }}
        />
        {shownAt === null ? null : (
          <HoverCard
            left={x(shownAt) / VIEW_WIDTH}
            stamp={stampAt(
              shownAt,
              range === "Today" ? "time" : range === "1W" ? "day-time" : "day",
            )}
            value={shownValue}
            move={near?.item ?? null}
          />
        )}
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
 * The card that follows the pointer: the value then over when, or the move at a bead. It sits to
 * the right of the hover line, or to its left where it would run off the plot.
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
      className="pointer-events-none absolute -top-2 z-[5] max-w-60 rounded-field bg-sheet px-3 py-2 shadow-float"
      style={
        flip
          ? { right: `calc(${(1 - left) * 100}% + 10px)` }
          : { left: `calc(${left * 100}% + 10px)` }
      }
    >
      {value === null ? null : (
        <p className="text-ui font-medium whitespace-nowrap text-ink tabular-nums">
          {formatUsdcBalance(BigInt(Math.round(value * 1e6)))}
        </p>
      )}
      {move ? (
        <p className="flex items-baseline gap-3 text-ui font-medium text-ink tabular-nums">
          <span className="min-w-0 truncate">{move.title}</span>
          <ItemValue item={move} className="max-w-32 flex-none" />
        </p>
      ) : null}
      <p className="text-caption whitespace-nowrap text-ink-2">{stamp}</p>
    </div>
  );
}
