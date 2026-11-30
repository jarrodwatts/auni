"use client";

import { appListing, type ModelSelectionWire } from "@auni/shared";
import { ChartPie, MessageCircleQuestion, MessageSquare } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

import { AssetLogo, Change } from "@/components/brand/marks";
import { SheetMarkFace } from "@/components/cards/dock/move-sheet";
import type { SheetMark } from "@/components/cards/dock/sheet-model";
import { useMe } from "@/components/personalization/use-me";
import { useFallbackBrain } from "@/lib/data/brains";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import type { Thread } from "@/lib/data/views";
import { cn } from "@/lib/utils";

import { Hint } from "./sidebar-rows";
import type { TakeValue } from "./use-takes";
import { waitingFace } from "./waiting-face";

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
  return (
    <SharedSquare
      size={size}
      className={className}
      first={(side) => <AssetLogo holding={first} size={side} />}
      second={second ? (side) => <AssetLogo holding={second} size={side} /> : null}
    />
  );
}

/**
 * What a waiting card wears, in its chat's row: the logos its sheet shows, the first two sharing
 * the square as a chat's holdings do. With none, what the chat holds.
 */
export function WaitingMarks({
  marks,
  holds,
  size = 18,
  className,
}: {
  readonly marks: readonly SheetMark[];
  readonly holds: TakeValue["holds"];
  readonly size?: number;
  readonly className?: string;
}) {
  const [first, second] = marks;
  if (!first) return <RowMarks holds={holds} size={size} className={className} />;
  return (
    <SharedSquare
      size={size}
      className={className}
      first={(side) => <SheetMarkFace mark={first} size={side} />}
      second={second ? (side) => <SheetMarkFace mark={second} size={side} /> : null}
    />
  );
}

/** One mark filling the square, or two sharing it, the second tucked under the first. */
function SharedSquare({
  first,
  second,
  size,
  className,
}: {
  readonly first: (size: number) => ReactNode;
  readonly second: ((size: number) => ReactNode) | null;
  readonly size: number;
  readonly className?: string | undefined;
}) {
  if (!second)
    return (
      <span aria-hidden className={cn("flex flex-none", className)}>
        {first(size)}
      </span>
    );
  const small = Math.round(size * 0.72);
  return (
    <span
      aria-hidden
      className={cn("relative flex-none", className)}
      style={{ width: size, height: size }}
    >
      <span className="absolute top-0 left-0 flex">{first(small)}</span>
      <span className="absolute right-0 bottom-0 flex rounded-full ring-1 ring-sidebar">
        {second(small)}
      </span>
    </span>
  );
}

/**
 * What a chat waits on the owner for, in one figure: the waiting card's big number as its sheet
 * says it ("about $573.34"), core's whole sentence one hover away and read aloud. A question
 * with no card reads "Asks you".
 */
export function WaitingLine({ thread }: { readonly thread: Thread }) {
  if (!thread.waiting)
    return (
      <span className="flex min-w-0 items-center gap-1">
        <MessageCircleQuestion aria-hidden className="size-3.5 flex-none text-icon" />
        <span className="truncate">Asks you</span>
      </span>
    );
  const face = waitingFace(thread.waiting);
  return (
    <Hint label={face.says}>
      <span data-waiting-figure="" className="flex min-w-0 items-baseline gap-1 tabular-nums">
        <span aria-hidden className="flex min-w-0 items-baseline gap-1">
          {face.qualifier ? <span className="flex-none">{face.qualifier}</span> : null}
          <span className="truncate font-medium text-ink">{face.figure}</span>
        </span>
        <span className="sr-only">{face.says}</span>
      </span>
    </Hint>
  );
}

/**
 * The AI a chat thinks with, as T3 marks a thread's provider: its own small logo, quiet. The
 * chat's own pick, else the owner's default, else the first AI that is ready.
 */
export function useBrainLogo(): (pick: ModelSelectionWire | null) => string | null {
  const me = useMe();
  const fallback = useFallbackBrain();
  return (pick) => {
    const brain = pick?.brain ?? me.defaultModelSelection?.brain ?? fallback;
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
