"use client";

import { APP_LISTINGS } from "@auni/shared";
import { ChartPie, MessageSquare } from "lucide-react";
import type { ReactNode } from "react";

import { AssetLogo, Change, LogoImage, NoMark } from "@/components/brand/marks";
import { SheetMarkFace } from "@/components/cards/dock/move-sheet";
import type { SheetMark } from "@/components/cards/dock/sheet-model";
import { TradeGlyph } from "@/components/integrations/integration-mark";
import { splitCents } from "@/components/ui/money";
import { changePercent, formatUsdcBalance } from "@/lib/money";
import type { Thread } from "@/lib/data/views";
import { cn } from "@/lib/utils";

import { Hint } from "./sidebar-rows";
import type { TakeValue } from "./use-takes";
import type { ChatPlace } from "./use-places";
import { waitingFace } from "./waiting-face";

/**
 * How big each of a pair is in the square one mark takes: the first at its top left, the second
 * at its bottom right, so a pair is never wider than a single and every title after a mark
 * starts on one edge (2026-12-02 council: a pair's wider slot gave single marks twice the gap).
 */
const PAIR_SHARE = 0.65;
const pairSize = (size: number) => Math.round(size * PAIR_SHARE);

/**
 * One mark alone, or two sharing its square (see PAIR_SHARE), the second over a 2px ring of the
 * surface they sit on (`--mark-ring`, the wash unless the row says otherwise; 1.5px when small). `slot` keeps the
 * square for a row with no mark, so its title starts where its list's others do. `draw` makes a
 * mark at the size it's given: a pair's are drawn smaller.
 */
function MarkSquare({
  count,
  draw,
  size,
  slot = false,
  className,
}: {
  readonly count: number;
  readonly draw: (at: number, size: number) => ReactNode;
  readonly size: number;
  readonly slot?: boolean;
  readonly className?: string;
}) {
  if (count === 0)
    return slot ? (
      <span aria-hidden className="flex-none" style={{ width: size, height: size }} />
    ) : null;
  if (count === 1)
    return (
      <span aria-hidden className={cn("flex flex-none", className)}>
        {draw(0, size)}
      </span>
    );
  const each = pairSize(size);
  return (
    <span
      aria-hidden
      className={cn("relative flex-none", className)}
      style={{ width: size, height: size }}
    >
      <span className="absolute top-0 left-0 flex rounded-full">{draw(0, each)}</span>
      <span
        className={cn(
          "absolute right-0 bottom-0 flex rounded-full ring-(--mark-ring,var(--wash))",
          // A small pair's ring would eat the mark behind it.
          size >= 28 ? "ring-2" : "ring-[1.5px]",
        )}
      >
        {draw(1, each)}
      </span>
    </span>
  );
}

/**
 * What a chat holds, as its header's mark: one holding's logo, or the two largest sharing its
 * square. A chat that holds nothing shows a plain speech glyph. `size` is the square's side.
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
  if (holds.length === 0)
    return (
      <span
        aria-hidden
        className={cn("flex flex-none items-center justify-center text-ink-3", className)}
        style={{ width: size, height: size }}
      >
        <MessageSquare style={{ width: size - 4, height: size - 4 }} />
      </span>
    );
  return (
    <MarkSquare
      count={Math.min(2, holds.length)}
      size={size}
      className={className}
      draw={(at, each) => <AssetLogo holding={holds[at]!} size={each} />}
    />
  );
}

/**
 * Whether a list keeps a mark's square before every title: when any of its chats wears a mark.
 * Every row of it then starts its title on one edge, marked or not.
 */
export function slotFor(places: readonly ChatPlace[]): boolean {
  return places.some(hasMarks);
}

/**
 * A chat's marks: the logos of the card waiting in it, as its sheet wears them, else what it
 * holds, one or a pair in one mark's square. None for a chat that holds nothing and asks
 * nothing: its words stand alone, or on its list's edge with `slot`.
 */
export function PlaceMarks({
  place,
  size = 20,
  slot = false,
  className,
}: {
  readonly place: ChatPlace;
  readonly size?: number;
  readonly slot?: boolean;
  readonly className?: string;
}) {
  const { thread, take } = place;
  const sheet = thread.waiting ? waitingFace(thread.waiting).marks : [];
  const holds = take?.holds ?? [];
  const count = Math.min(2, sheet.length > 0 ? sheet.length : holds.length);
  return (
    <MarkSquare
      count={count}
      size={size}
      slot={slot}
      className={className}
      draw={(at, each) =>
        sheet.length > 0 ? (
          <ListMarkFace mark={sheet[at]!} size={each} />
        ) : (
          <AssetLogo holding={holds[at]!} size={each} />
        )
      }
    />
  );
}

/**
 * A waiting card's mark as a list wears it: round, as every logo in a list is. An app's own
 * logo sits on the white plate a holding's does (its glyph on the wash, for a part of Auni), not
 * on the rounded tile its sheet draws it on, which stood out as the one square in a column of
 * circles (2026-12-02 council); one with no logo wears its first letter. The rest as the sheet.
 */
function ListMarkFace({ mark, size }: { readonly mark: SheetMark; readonly size: number }) {
  const id = mark.kind === "app" ? mark.app : mark.kind === "integration" ? mark.integration : null;
  const app = id ? APP_LISTINGS.find((one) => one.id === id) : undefined;
  if (!app) return <SheetMarkFace mark={mark} size={size} />;
  const name = mark.kind === "app" ? mark.name : app.name;
  if (!app.logo) return <NoMark size={size} name={name} />;
  if (app.glyph) return <TradeGlyph src={app.logo} size={size} />;
  return <LogoImage src={app.logo} size={size} fallback={<NoMark size={size} name={name} />} />;
}

/** Whether a chat has a mark to wear (see PlaceMarks). */
export function hasMarks({ thread, take }: ChatPlace): boolean {
  if (thread.waiting && waitingFace(thread.waiting).marks.length > 0) return true;
  return (take?.holds.length ?? 0) > 0;
}

/**
 * A sum of money in a list's column, by Halo's money rule at a list's size: its dollars in 500,
 * its cents always shown ("$4,000.00" under "$2,932.30") and set as every figure's are, half
 * size, 400, at 60% ink (`cents`), all tabular so a column's dollars line up.
 */
export function ListMoney({
  value,
  className,
}: {
  readonly value: string;
  readonly className?: string;
}) {
  const [whole, cents] = splitCents(value);
  const shown = cents || (/\d$/u.test(whole) ? ".00" : "");
  return (
    <span className={cn("font-medium whitespace-nowrap text-ink tabular-nums", className)}>
      {whole}
      {shown ? <span className="cents">{shown}</span> : null}
    </span>
  );
}

/**
 * What a chat waits on the owner for, as one figure in the list's column: the waiting card's big
 * number as its sheet says it (an estimate's "about" is the sheet's to say), or the one thing it
 * names (a routine); a question with no card, "Asks you". A key it asks for has none: the row
 * says it under its title (waitingRow). Core's whole sentence is its tooltip, and what a screen
 * reader hears.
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
  if (face.secret)
    return (
      <span data-waiting-figure="" className={className}>
        <span className="sr-only">{face.says}</span>
      </span>
    );
  return (
    <Hint label={face.says}>
      <span data-waiting-figure="" className={cn("flex min-w-0 items-center", className)}>
        <span aria-hidden data-figure="" className="flex min-w-0 items-baseline">
          {face.money ? (
            <ListMoney value={face.figure} />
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
