import type { ActivityItemWire } from "@auni/shared";

import { formatUsd } from "@/lib/money";

const MINUS = "−";

type Amount = NonNullable<ActivityItemWire["amount"]>;

/**
 * "+$50" in, "−$5.26" out, "$16.50" for a buy, which is neither: a sum moved as every receipt
 * writes one, its cents only when it has some ("$30", "$529.40").
 */
export function amountText(amount: Amount): string {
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

/**
 * What an item moved, the one meaning of a figure in Recent's column and of a move's receipt: its
 * figure, unless that is what a close locked in (`isResult`), whose money moved is what came back,
 * as the close's one step records it ("Closed part of BTC long" brought $529.40 back to the
 * venue's cash). Null when nothing records that: a stop's close says only what it locked in, and a
 * card of several steps sums nothing by itself.
 */
export function movedAmount(item: ActivityItemWire): Amount | null {
  if (!item.amount || !isResult(item)) return item.amount;
  const [only, second] = item.kind === "move" ? item.receipt.steps : [];
  return only?.amountUsd && !second
    ? { usd: only.amountUsd, direction: null, tone: "neutral" }
    : null;
}

/** What a close locked in, signed ("+$29.53", "−$76.51"), said after its day; null for anything else. */
export function resultText(item: ActivityItemWire): string | null {
  return item.amount && isResult(item) ? amountText(item.amount) : null;
}

/** Halo sets money in, a gain and a loss alike in ink: the sign says which. */
export const TONE_CLASS_NAME: Readonly<
  Record<NonNullable<ActivityItemWire["amount"]>["tone"], string>
> = {
  gain: "text-ink",
  loss: "text-ink",
  neutral: "text-ink",
};
