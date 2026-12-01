import type { ActivityItemWire } from "@auni/shared";

import { formatUsd } from "@/lib/money";

const MINUS = "−";

/** "+$50" in, "−$5.26" out, "$16.50" for a buy, which is neither. */
export function amountText(amount: NonNullable<ActivityItemWire["amount"]>): string {
  const sign = amount.direction === "in" ? "+" : amount.direction === "out" ? MINUS : "";
  return `${sign}${formatUsd(amount.usd)}`;
}

/** Halo sets money in, a gain and a loss alike in ink: the sign says which. */
export const TONE_CLASS_NAME: Readonly<
  Record<NonNullable<ActivityItemWire["amount"]>["tone"], string>
> = {
  gain: "text-ink",
  loss: "text-ink",
  neutral: "text-ink",
};
