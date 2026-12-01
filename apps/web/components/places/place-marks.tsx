"use client";

import { ChartPie, MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

import { AssetLogo, Change } from "@/components/brand/marks";
import { SheetMarkFace } from "@/components/cards/dock/move-sheet";
import { splitCents } from "@/components/ui/money";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import type { Thread } from "@/lib/data/views";
import { cn } from "@/lib/utils";

import { Hint } from "./sidebar-rows";
import type { TakeValue } from "./use-takes";
import type { ChatPlace } from "./use-places";
import { waitingFace } from "./waiting-face";

/**
 * What a chat holds, as its header's mark: one holding's logo, or the two largest sharing the
 * square, one tucked behind the other. A chat that holds nothing shows a plain speech glyph.
 * `size` is the square's side.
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
        className={cn("flex flex-none items-center justify-center text-ink-3", className)}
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
      <span className="absolute top-0 left-0 flex">
        <AssetLogo holding={first} size={small} />
      </span>
      <span className="absolute right-0 bottom-0 flex rounded-full ring-1 ring-wash">
        <AssetLogo holding={second} size={small} />
      </span>
    </span>
  );
}

/**
 * How many marks wide a list's mark column is: a pair's while any row wears two, one mark's while
 * any wears one, else none. Every row of the list keeps that width, marked or not.
 */
export type MarkSlot = 0 | 1 | 2;

/** The mark column a list of chats needs (see MarkSlot). */
export function slotFor(places: readonly ChatPlace[]): MarkSlot {
  return places.reduce<MarkSlot>((most, place) => Math.max(most, markCount(place)) as MarkSlot, 0);
}

/**
 * Two marks side by side, the second overlapping the first by a third with a 2px ring of the
 * surface it sits on (`--mark-ring`, the wash unless the row says otherwise), as Halo draws a
 * take's pair; or one mark alone. `slot` keeps the list's mark column, a single mark at its
 * start, so every mark in a list starts on one edge and the words after them on another.
 */
function MarkPair({
  marks,
  size = 20,
  slot = 0,
  className,
}: {
  /** Each drawn `size` px. */
  readonly marks: readonly ReactNode[];
  readonly size?: number;
  readonly slot?: MarkSlot;
  readonly className?: string;
}) {
  const [first, second] = marks;
  const overlap = Math.round(size * 0.3);
  const width = slot === 2 ? size * 2 - overlap : slot === 1 ? size : undefined;
  if (!first) return width ? <span aria-hidden className="flex-none" style={{ width }} /> : null;
  return (
    <span
      aria-hidden
      className={cn("flex flex-none items-center", className)}
      style={width ? { width } : undefined}
    >
      <span className="flex rounded-full">{first}</span>
      {second ? (
        <span
          className="flex rounded-full ring-2 ring-(--mark-ring,var(--wash))"
          style={{ marginLeft: -overlap }}
        >
          {second}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A chat's marks: the logos of the card waiting in it, as its sheet wears them, else what it
 * holds. None for a chat that holds nothing and asks nothing: its words stand alone.
 */
export function PlaceMarks({
  place,
  size = 20,
  slot = 0,
  limit = 2,
  className,
}: {
  readonly place: ChatPlace;
  readonly size?: number;
  readonly slot?: MarkSlot;
  /** One mark, or a pair. */
  readonly limit?: 1 | 2;
  readonly className?: string;
}) {
  const { thread, take } = place;
  const sheet = thread.waiting ? waitingFace(thread.waiting).marks : [];
  const marks =
    sheet.length > 0
      ? sheet.slice(0, limit).map((mark, at) => <SheetMarkFace key={at} mark={mark} size={size} />)
      : (take?.holds ?? [])
          .slice(0, limit)
          .map((holding) => <AssetLogo key={holding.id} holding={holding} size={size} />);
  return <MarkPair marks={marks} size={size} slot={slot} className={className} />;
}

/** How many marks a chat wears, of two (see PlaceMarks). */
function markCount({ thread, take }: ChatPlace): MarkSlot {
  const sheet = thread.waiting ? waitingFace(thread.waiting).marks.length : 0;
  return Math.min(2, sheet > 0 ? sheet : (take?.holds.length ?? 0)) as MarkSlot;
}

/** Whether a chat has a mark to wear (see PlaceMarks). */
export function hasMarks({ thread, take }: ChatPlace): boolean {
  if (thread.waiting && waitingFace(thread.waiting).marks.length > 0) return true;
  return (take?.holds.length ?? 0) > 0;
}

/**
 * A sum of money in a list's column, as Halo sets a value at a list's size: plain words in 500,
 * tabular, always with its cents ("$4,000.00" under "$2,932.30"), so a column's dollars line up.
 * Half-size cents are the hero figure's alone.
 */
export function ListMoney({
  value,
  className,
}: {
  readonly value: string;
  readonly className?: string;
}) {
  const [whole, cents] = splitCents(value);
  return (
    <span className={cn("font-medium whitespace-nowrap text-ink tabular-nums", className)}>
      {whole}
      {cents || (/\d$/u.test(whole) ? ".00" : "")}
    </span>
  );
}

/**
 * What a chat waits on the owner for, as one figure: the waiting card's big number as its sheet
 * says it (an estimate's "about" is the sheet's to say), the key it asks for as the thing to do
 * ("Add Elfa key", a small ink pill: the row opens its field), or the one thing it names (a
 * routine); a question with no card, "Asks you". Core's whole sentence is its tooltip, and what
 * a screen reader hears.
 */
export function WaitingFigure({
  thread,
  className,
}: {
  readonly thread: Thread;
  readonly className?: string;
}) {
  if (!thread.waiting) return <span className={cn("text-ink-2", className)}>Asks you</span>;
  const face = waitingFace(thread.waiting);
  return (
    <Hint label={face.says}>
      <span data-waiting-figure="" className={cn("flex min-w-0 items-center", className)}>
        <span aria-hidden data-figure="" className="flex min-w-0 items-baseline">
          {face.money ? (
            <ListMoney value={face.figure} />
          ) : face.secret ? (
            <span className="flex h-8 items-center rounded-full bg-ink px-3.5 text-ui font-medium whitespace-nowrap text-paper">
              Add {face.figure}
            </span>
          ) : (
            <span className="truncate font-normal text-ink-2">{face.figure}</span>
          )}
        </span>
        <span className="sr-only">{face.says}</span>
      </span>
    </Hint>
  );
}

/**
 * A take's worth and its day, side by side: "$2,932.30 +1.5%". The change is ink-2 words with
 * their sign, says "today" to a screen reader and on hover, and is absent when a holding's day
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
