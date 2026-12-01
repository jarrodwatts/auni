"use client";

import { ArrowUpRight, Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useMe } from "@/components/personalization/use-me";
import { Button, buttonVariants } from "@/components/ui/button";
import { ChoicePills } from "@/components/ui/choice-pills";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import type { ChartRange } from "./chart-ranges";

/** Each period as its menu row says it, where the header is too narrow for the segments. */
const RANGE_WORDS: Readonly<Record<ChartRange, string>> = {
  Today: "Today",
  "1W": "Past week",
  "1M": "Past month",
  "3M": "Past 3 months",
  "1Y": "Past year",
  All: "All time",
};

/**
 * Money's header controls: the period as segments where the header has room (896px), else the
 * chosen period alone as a wash pill, which opens the others as a menu;
 * then Withdraw and Add money at its end, which on a phone move under the total (`MoneyActions`).
 * The header is the `page-head` container.
 */
export function MoneyHeaderActions({
  ranges,
  range,
  onRangeChange,
  onWithdraw,
}: {
  readonly ranges: readonly ChartRange[];
  readonly range: ChartRange;
  readonly onRangeChange: (range: ChartRange) => void;
  readonly onWithdraw: () => void;
}) {
  const periods = ranges.length > 1;
  return (
    <div className="flex items-center gap-2 @4xl/page-head:gap-3">
      {periods ? (
        <>
          <ChoicePills
            label="Period"
            options={ranges.map((each) => ({ value: each, name: each }))}
            value={range}
            onChange={onRangeChange}
            className="hidden @4xl/page-head:inline-flex"
          />
          <RangeMenu ranges={ranges} range={range} onRangeChange={onRangeChange} />
        </>
      ) : null}
      <MoneyActions
        size="sm"
        onWithdraw={onWithdraw}
        className="flex gap-1 max-sm:hidden @4xl/page-head:gap-2"
      />
    </div>
  );
}

function RangeMenu({
  ranges,
  range,
  onRangeChange,
}: {
  readonly ranges: readonly ChartRange[];
  readonly range: ChartRange;
  readonly onRangeChange: (range: ChartRange) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Period: ${RANGE_WORDS[range]}`}
        className={cn(
          buttonVariants({ variant: "secondary", size: "sm" }),
          "group/range gap-1 ps-3.5 pe-2.5 @4xl/page-head:hidden",
        )}
      >
        {range}
        <ChevronDown
          aria-hidden
          className="size-3.5 text-ink-2 transition-transform duration-150 group-data-[state=open]/range:rotate-180"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {ranges.map((each) => (
          <DropdownMenuItem
            key={each}
            onSelect={() => onRangeChange(each)}
            className={cn(each === range && "bg-ink/8")}
          >
            {RANGE_WORDS[each]}
            {each === range ? <Check aria-hidden className="ms-auto" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Money out, then money in: adding money is the filled one, at the end. Withdraw waits until the
 * wallet exists, as Settings does, since there is nothing to send from before that.
 */
export function MoneyActions({
  size,
  onWithdraw,
  className,
}: {
  readonly size: "sm" | "md";
  readonly onWithdraw: () => void;
  readonly className?: string;
}) {
  const { addMoneyHref } = useAppDialogs();
  const { wallets } = useMe();
  return (
    <div className={className}>
      <Button variant="secondary" size={size} disabled={!wallets?.evm} onClick={onWithdraw}>
        <ArrowUpRight aria-hidden />
        Withdraw
      </Button>
      <Link href={addMoneyHref} scroll={false} className={buttonVariants({ size })}>
        <Plus aria-hidden />
        Add money
      </Link>
    </div>
  );
}
