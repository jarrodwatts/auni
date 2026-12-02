import type { ActivityItemWire } from "@auni/shared";

import { formatUsd } from "@/lib/money";

const MINUS = "−";

/** "+$50" in, "−$5.26" out, "$16.50" for a buy, which is neither. */
export function amountText(amount: NonNullable<ActivityItemWire["amount"]>): string {
  const sign = amount.direction === "in" ? "+" : amount.direction === "out" ? MINUS : "";
  return `${sign}${formatUsd(amount.usd)}`;
}

/**
 * Whether an item's figure is what a position locked in as it closed ("−$76.51"), not money it
 * moved: core signs a move's figure only for a close's result (its money out is plain in tone,
 * and it never moves $0.00), and a venue's own trade on a position carries its result, where a
 * payout or an arrival carries money in.
 */
export function isResult(item: ActivityItemWire): boolean {
  if (!item.amount) return false;
  if (item.kind === "outside") return item.decision;
  return item.kind === "move" && (item.amount.tone !== "neutral" || Number(item.amount.usd) === 0);
}

/** Halo sets money in, a gain and a loss alike in ink: the sign says which. */
export const TONE_CLASS_NAME: Readonly<
  Record<NonNullable<ActivityItemWire["amount"]>["tone"], string>
> = {
  gain: "text-ink",
  loss: "text-ink",
  neutral: "text-ink",
};
