"use client";

import type { ActivityItemWire } from "@auni/shared";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useMoney } from "@/components/money/money-provider";
import { useMe } from "@/components/personalization/use-me";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import { splitCents } from "@/components/ui/money";
import type { BalanceHistoryPoint } from "@/lib/data/views";
import { formatUsdcBalance } from "@/lib/money";

import { ChartChange } from "./chart-change";
import type { ChartRange } from "./chart-ranges";
import { RollingNumber } from "./rolling-number";
import { ValueChart } from "./value-chart";

/**
 * Money's hero, on one centred axis and as one piece: the total, what the holdings made over the
 * period, the value's line over that period on the list's own edges, and the periods under it
 * (the chosen one on a wash pill), so the figure, its line and its period read together. The total is said once
 * on the page; what it's made of is the list below. Money out and in are the bar's.
 *
 *              $19,149.95
 *            +$88.63 (0.5%)
 *   ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~•
 *             1D (1W) 1M
 */
export function MoneyOverview({
  points,
  ranges,
  range,
  onRangeChange,
  move,
  label,
  moves,
  onOpenMove,
}: {
  readonly points: readonly BalanceHistoryPoint[];
  readonly ranges: readonly ChartRange[];
  readonly range: ChartRange;
  readonly onRangeChange: (range: ChartRange) => void;
  readonly move: { readonly change: bigint; readonly percent: number } | null;
  /** What the move is over: "in the past week". */
  readonly label: string;
  readonly moves: readonly ActivityItemWire[];
  readonly onOpenMove: (item: ActivityItemWire) => void;
}) {
  const { portfolio } = useMoney();
  const latest = points.at(-1)?.totalUsd;
  const total = portfolio
    ? BigInt(portfolio.totalUsd.baseUnits)
    : latest
      ? BigInt(latest.baseUnits)
      : null;
  const partial = portfolio?.partial === true;
  const looking = portfolio?.looking === true;

  return (
    <section aria-label="Account value" className="flex min-w-0 flex-col items-center text-center">
      <h2 className="sr-only">Account value</h2>
      {total === null ? (
        <p className="text-ui text-ink-2">
          Couldn&apos;t load your balance. Your money is untouched.
        </p>
      ) : (
        <p className="text-money-hero text-ink">
          <TotalFigure figure={formatUsdcBalance(total)} />
        </p>
      )}
      <div className="mt-1.5 flex min-h-5 items-center sm:mt-2">
        {/* A total missing a source would show a drop that didn't happen. */}
        {partial ? (
          <p className="text-caption text-ink-2">Some balances couldn&apos;t load</p>
        ) : looking ? (
          <p className="text-caption text-ink-2">Checking your wallet</p>
        ) : move ? (
          <ChartChange move={move} label={label} />
        ) : null}
      </div>
      <ValueChart
        points={points}
        range={range}
        moves={moves}
        onOpenMove={onOpenMove}
        // On the list's own edges: from its marks to its figures. A phone keeps its first
        // screenful for the list, so the line sits closer under the figure there.
        className="mt-1 w-full px-3 sm:mt-3"
      />
      {ranges.length > 1 ? (
        <ChoicePills
          label="Period"
          options={ranges.map((each) => ({ value: each, name: RANGE_NAMES[each] }))}
          value={range}
          onChange={onRangeChange}
          className="mt-1 gap-1 bg-transparent p-0 sm:mt-3"
          pillClassName="flex-none px-4 aria-checked:bg-wash aria-checked:shadow-none sm:px-3.5"
        />
      ) : null}
    </section>
  );
}

/** Each period as its pill says it. */
const RANGE_NAMES: Readonly<Record<ChartRange, string>> = {
  Today: "1D",
  "1W": "1W",
  "1M": "1M",
  "3M": "3M",
  "1Y": "1Y",
  All: "All",
};

/**
 * Money out, then money in, at the bar's end, their arrows a pair: adding money is the ink pill,
 * its arrow down, at the end, and Withdraw the wash one before it, its arrow up, both named at
 * every width. Withdraw waits until the wallet exists, as
 * Settings does, since there is nothing to send from before that. "+" is a new take's alone. On a
 * phone each pill is 4px narrower a side, so both fit between the list's own edges beside the title.
 */
export function MoneyActions({ onWithdraw }: { readonly onWithdraw: () => void }) {
  const { addMoneyHref } = useAppDialogs();
  const { wallets } = useMe();
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        disabled={!wallets?.evm}
        onClick={onWithdraw}
        className={PHONE_PILL}
      >
        <ArrowUp aria-hidden />
        Withdraw
      </Button>
      <Link
        href={addMoneyHref}
        scroll={false}
        className={buttonVariants({ size: "sm", className: PHONE_PILL })}
      >
        <ArrowDown aria-hidden />
        Add money
      </Link>
    </div>
  );
}

/** A bar pill on a phone, where the title and two pills share 334px. */
const PHONE_PILL = "max-md:px-3";

/** The total in Halo's money role: its digits roll, proportional, and its cents are half size at 60%. */
function TotalFigure({ figure }: { readonly figure: string }) {
  const [whole, cents] = splitCents(figure);
  return (
    <span className="inline-flex items-baseline">
      <RollingNumber value={whole} proportional />
      {cents ? <RollingNumber value={cents} proportional className="cents" /> : null}
    </span>
  );
}
