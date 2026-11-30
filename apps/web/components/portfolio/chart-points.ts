import type { BalanceHistoryPoint } from "@/lib/data/views";

export interface ChartPoint {
  readonly observedAt: string;
  readonly baseUnits: bigint;
  /** What it had made by then (see BalanceHistoryPoint), in base units. */
  readonly made: bigint;
}

/**
 * A line needs two readings. Today and the week are drawn on a grid, and a
 * month or more is offered only to an older history, so two readings within
 * one day show how that day went.
 */
const MIN_POINTS = 2;

/** What a chart draws from a history, once there are enough readings for a line. */
export function chartPoints(history: readonly BalanceHistoryPoint[]): readonly ChartPoint[] {
  if (history.length < MIN_POINTS) return [];
  return history.map((point) => ({
    observedAt: point.observedAt,
    baseUnits: BigInt(point.totalUsd.baseUnits),
    made: BigInt(point.made.baseUnits),
  }));
}
