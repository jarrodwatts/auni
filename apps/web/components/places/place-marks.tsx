"use client";

import { appListing, type ModelSelectionWire } from "@auni/shared";
import { ChartPie, MessageSquare } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { AssetLogo, Change } from "@/components/brand/marks";
import { useMe } from "@/components/personalization/use-me";
import { useBrains } from "@/lib/data/brains";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import { cn } from "@/lib/utils";

import type { TakeValue } from "./use-takes";

/**
 * What a chat holds, as its row's mark: one holding's logo, or the two largest sharing the
 * square, one tucked behind the other, so every title starts on one line. A chat that holds
 * nothing shows a plain speech glyph, never initials. `size` is the square's side.
 */
export function RowMarks({
  holds,
  size = 18,
  className,
}: {
  readonly holds: TakeValue["holds"];
  readonly size?: number;
  readonly className?: string;
}) {
  const [first, second] = holds;
  if (!first)
    return (
      <span
        aria-hidden
        className={cn("flex flex-none items-center justify-center text-icon", className)}
        style={{ width: size, height: size }}
      >
        <MessageSquare style={{ width: size - 4, height: size - 4 }} />
      </span>
    );
  if (!second)
    return (
      <span aria-hidden className={cn("flex flex-none", className)}>
        <AssetLogo holding={first} size={size} />
      </span>
    );
  const small = Math.round(size * 0.72);
  return (
    <span
      aria-hidden
      className={cn("relative flex-none", className)}
      style={{ width: size, height: size }}
    >
      <AssetLogo holding={first} size={small} className="absolute top-0 left-0" />
      <AssetLogo
        holding={second}
        size={small}
        className="absolute right-0 bottom-0 ring-1 ring-sidebar"
      />
    </span>
  );
}

/**
 * The AI a chat thinks with, as T3 marks a thread's provider: its own small logo, quiet. The
 * chat's own pick, else the owner's default, else the first AI that is ready.
 */
export function useBrainLogo(): (pick: ModelSelectionWire | null) => string | null {
  const me = useMe();
  const brains = useBrains().data;
  const usable = (brains?.rows ?? [])
    .map(({ row }) => row)
    .filter(({ state }) => state === "ready" || state === "resting");
  const ready = (usable.find(({ state }) => state === "ready") ?? usable[0])?.id;
  return (pick) => {
    const brain = pick?.brain ?? me.defaultModelSelection?.brain ?? ready;
    return brain ? (appListing(brain)?.logo ?? null) : null;
  };
}

export function BrainMark({ logo, size = 14 }: { readonly logo: string; readonly size?: number }) {
  return (
    <Image
      aria-hidden
      alt=""
      src={logo}
      width={size * 2}
      height={size * 2}
      className="flex-none opacity-60"
      style={{ width: size, height: size }}
    />
  );
}

/**
 * A take's worth and its day, side by side: "$2,932.30 ▲1.5%". The change is green or red only
 * as a number, says "today" to a screen reader and on hover, and is absent when a holding's day
 * isn't known.
 */
export function TakeFigures({
  take,
  className,
}: {
  readonly take: Pick<TakeValue, "value" | "change">;
  readonly className?: string;
}) {
  return (
    <span className={cn("flex flex-none items-baseline gap-1.5 tabular-nums", className)}>
      <span className="font-medium text-ink">{formatUsdcBalance(take.value)}</span>
      {take.change === null ? null : (
        <Change pct={changePercent(take.change, take.value)} period="today" />
      )}
    </span>
  );
}

/**
 * A line of core's words about money with its dollar figures in ink, so the numbers read first:
 * "Sell Yes, about **$201** back". Never cut short: a floor without its condition misleads.
 */
export function MoneyWords({ line }: { readonly line: string }) {
  return (
    <>
      {line.split(/(\$[\d,]+(?:\.\d+)?)/u).map((part, at) =>
        at % 2 === 1 ? (
          <span key={at} className="font-medium text-ink tabular-nums">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Money's mark: a plain glyph. */
export function PortfolioMark({
  size = 18,
  className,
}: {
  readonly size?: number;
  readonly className?: string;
}) {
  return (
    <ChartPie
      aria-hidden
      style={{ width: size, height: size }}
      strokeWidth={1.75}
      className={cn("flex-none", className)}
    />
  );
}

/** Something waits on the person: "1 needs your OK" on a card. */
export function TurnTag({ children }: { readonly children: ReactNode }) {
  return (
    <span className="flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-waiting-surface px-1.5 text-caption font-semibold text-waiting tabular-nums">
      {children}
    </span>
  );
}
