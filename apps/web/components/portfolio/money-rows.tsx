"use client";

import type { ThreadId } from "@auni/shared";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { PlaceLink } from "@/components/places/open-place";
import { ListMoney } from "@/components/ui/money";
import { cn } from "@/lib/utils";

/**
 * Money's one list, as Halo draws it: rows straight on the paper, no stage and no rules, each a
 * mark column, a name and a figure, every figure on the list's one edge, and after it a quiet
 * chevron that says what a press does (2026-12-03 council: rows that looked alike went to a chat
 * or opened in place): right, a way somewhere; down, opens here. A take of one thing is a way to
 * its chat, the whole row. A row of several things opens in place, into a wash card (the card is
 * what says it's open, its chevron turned up): it keeps its marks and its place in the list, a
 * take's second line comes in (the way to its chat under its name, what it made under its worth),
 * and what it holds hangs under its name, its split one bar of segments over the lines in their
 * order, each line wearing its segment's shade under its name:
 *
 *   (nv/t)  AI buildout               $2,932.30 v      shut
 *   (B)     BTC 3x long                 $573.34 >      a take of one thing: its chat
 *
 *  +--------------------------------------------------+
 *  | (nv/t)  AI buildout              $2,932.30 ^     |      open
 *  |         Open chat    +$232.30 since you bought   |
 *  |         ███████████████████████  ████████        |
 *  |         (nv) Nvidia                  $1,984.62   |
 *  |              ━                                   |
 *  |         (t)  Tesla                     $947.68   |
 *  |              ━                                   |
 *  +--------------------------------------------------+
 *
 * Every mark stands 12px in from the row's edge, so a 32px logo is concentric with the open
 * card's corner, and the page's title (`PAGE_BAR`) stands on the same edge on a wide screen.
 */

/**
 * The mark column every row shares, so their names stand on one edge: a single mark at its start,
 * a pair filling it.
 */
export const MARK = "flex w-[42px] flex-none items-center justify-start";

/** A row's height and its sides, the same open or shut: 12px in on both edges. */
const ROW = "flex min-h-13 w-full min-w-0 items-center gap-3 rounded-stage px-3 py-2 text-left";

/**
 * Where what an opened row holds stands: under the name (12px + the mark column + 12px), its
 * figures on the row's figure's edge, clear of the row's chevron (12px + 24px).
 */
const INSIDE = "ps-[66px] pe-9";

/** What a row's press does, after its figure: quiet, a glyph's ink, 16px, 24px of the row. */
export const CUE = "-ms-1 size-4 flex-none text-ink-3";

/** A row's name: whole, on two lines if it must, never cut short. */
const NAME = "line-clamp-2 text-ui font-medium text-pretty text-ink";

/**
 * A row's end: its figure in 500, the strongest figure on its line, its cents set as every list's
 * are (`ListMoney`, the Chats list's too): a worth held whole ("$4,000.00"), a sum moved with the
 * cents it has (`moved`: "$30", as its receipt says it).
 */
export function RowEnd({
  value,
  moved = false,
}: {
  /** A sum ("$2,932.30"), or a figure drawn its own way (a move's signed amount). */
  readonly value?: string | ReactNode;
  readonly moved?: boolean;
}) {
  if (value === undefined || value === null) return null;
  return (
    <span className="flex-none text-right text-ui font-medium whitespace-nowrap text-ink tabular-nums">
      {typeof value === "string" ? <ListMoney value={value} pad={!moved} /> : value}
    </span>
  );
}

/**
 * A row that opens nothing in place: its mark, its name (its tip one hover away, or on a line under
 * it what it holds), its figure. Given `to`, the whole row is the way there, its fill coming up
 * while pointed at (a take of one thing, to its chat), and a screen reader hears where after it.
 */
export function MoneyRow({
  mark,
  name,
  tip,
  sub,
  value,
  to,
}: {
  readonly mark: ReactNode;
  readonly name: string;
  readonly tip?: string;
  readonly sub?: string | null;
  readonly value?: ReactNode;
  readonly to?: { readonly href: string; readonly thread: ThreadId; readonly says: string };
}) {
  const body = (
    <>
      <span className={MARK}>{mark}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <Tip tip={tip}>
          <span className={NAME}>
            {name}
            {tip ? <span className="sr-only">. {tip}</span> : null}
          </span>
        </Tip>
        {sub ? <span className="truncate text-caption text-ink-2">{sub}</span> : null}
      </span>
      <RowEnd value={value} />
      {to ? (
        <>
          <ChevronRight aria-hidden className={CUE} />
          <span className="sr-only">. {to.says}</span>
        </>
      ) : (
        // A row that presses nothing keeps the cue's room, so its figure keeps the list's edge.
        <span aria-hidden className={CUE} />
      )}
    </>
  );
  return to ? (
    <PlaceLink href={to.href} thread={to.thread} className={cn(ROW, PRESSES)}>
      {body}
    </PlaceLink>
  ) : (
    <div className={ROW}>{body}</div>
  );
}

/**
 * A row that opens in place: pressed, it becomes a wash card holding what's inside it (`children`,
 * drawn only once it has first opened), which eases open under its name. A take's row says more
 * on a second line while it's open (`second`): the way to its chat under its name, what it made
 * under its worth. The whole row is the button; the link on its second line stands over it.
 */
export function FoldingRow({
  id,
  open,
  onOpenChange,
  mark,
  name,
  value,
  second,
  children,
}: {
  /** The id of what it opens to. */
  readonly id: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mark: ReactNode;
  readonly name: string;
  readonly value?: string;
  /** Its second line while open: a link on the name's edge, a figure on the figure's. */
  readonly second?: { readonly start: ReactNode; readonly end?: ReactNode };
  readonly children?: ReactNode;
}) {
  return (
    <div
      data-open={open || undefined}
      className="rounded-stage transition-colors duration-200 ease-standard data-open:bg-wash"
    >
      <div className="relative">
        {/* The row's button lies under its words, so the link on its second line can stand over
            it rather than inside it; the row's name and worth name it. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          aria-labelledby={`${id}-name ${id}-value`}
          onClick={() => onOpenChange(!open)}
          className="absolute inset-0 cursor-pointer rounded-stage transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover"
        />
        <div className={cn(ROW, "pointer-events-none relative")}>
          {/* Marks cut from the wash they sit on, where a pair overlaps. */}
          <span className={cn(MARK, open && "[--mark-ring:var(--wash)]")}>{mark}</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-3">
              <span id={`${id}-name`} className={cn(NAME, "min-w-0 flex-1")}>
                {name}
              </span>
              <span id={`${id}-value`} className="flex-none">
                <RowEnd value={value} />
              </span>
              <ChevronDown
                aria-hidden
                className={cn(
                  CUE,
                  "transition-transform duration-200 ease-standard motion-reduce:transition-none",
                  open && "rotate-180",
                )}
              />
            </span>
            {second ? (
              <span
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-200 ease-standard motion-reduce:transition-none",
                  // Its words come in once the line has room; the link's touch reaches past the
                  // line only while it's open.
                  open
                    ? "grid-rows-[1fr] opacity-100 delay-75 *:overflow-visible"
                    : "grid-rows-[0fr] opacity-0",
                )}
              >
                <span
                  // Its figure on the row's figure's edge, clear of the chevron.
                  className="flex min-h-0 items-baseline justify-between gap-3 overflow-hidden pe-6 pt-0.5"
                  inert={!open}
                >
                  <span className="pointer-events-auto">{second.start}</span>
                  <span className="text-right text-caption whitespace-nowrap text-ink-2 tabular-nums">
                    {second.end}
                  </span>
                </span>
              </span>
            ) : null}
          </span>
        </div>
      </div>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {/* Under the row's name: its sides on the name's edge and the figure's. */}
          {children ? (
            <div
              className={cn("flex flex-col pb-2.5 [--mark-ring:var(--wash)] max-md:pb-2", INSIDE)}
            >
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * One line inside an opened row: a mark (a 24px logo, a glyph) on the names' edge, a name with
 * maybe a line under it, and maybe a figure on the figures' edge, a step lighter than the row's.
 * Given `onClick` the whole line presses, its fill reaching a little past its sides.
 */
export function Line({
  mark,
  name,
  sub,
  value,
  quiet = false,
  onClick,
}: {
  readonly mark?: ReactNode;
  readonly name: ReactNode;
  readonly sub?: ReactNode;
  /** A sum ("$1,984.62"), its cents set as a list's are. */
  readonly value?: string;
  /** Words that lead somewhere rather than name a thing: "2 small balances". */
  readonly quiet?: boolean;
  readonly onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex size-6 flex-none items-center justify-center">{mark}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            "line-clamp-2 text-ui text-pretty",
            quiet ? "font-medium text-ink-2" : "text-ink",
          )}
        >
          {name}
        </span>
        {sub ? <span className="truncate text-caption text-ink-2">{sub}</span> : null}
      </span>
      {value === undefined ? null : (
        <ListMoney value={value} className="flex-none text-right text-ui font-normal" />
      )}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(LINE, PRESSES)}>
      {body}
    </button>
  ) : (
    <div className={LINE}>{body}</div>
  );
}

/**
 * How what an opened row holds splits, as one bar under its second line, from the names' edge to
 * the figures': a rounded segment each, 4px apart, in the order its lines go under it (the largest
 * first), the first in ink and each after it lighter (`SPLIT_SHADES`), and each line wears its
 * segment's shade under its name (`Shade`), so which part is which is drawn, not inferred from
 * order. Apart and each rounded, the segments read as parts, never a meter's fill and its empty
 * track; a bar of its own under each line read as unfilled progress (councils, 2026-12-02).
 */
export function SplitBar({ values }: { readonly values: readonly bigint[] }) {
  const total = values.reduce((all, value) => all + value, 0n);
  if (values.length < 2 || total <= 0n) return null;
  return (
    <span aria-hidden className="mt-2.5 mb-1.5 flex h-1.5 gap-1 max-md:mt-2 max-md:mb-1">
      {values.map((value, index) => (
        <span
          key={index}
          className={cn("min-w-1.5 rounded-full", splitShade(index))}
          style={{ flexGrow: Number((value * 1000n) / total) }}
        />
      ))}
    </span>
  );
}

/** Each segment's ink, the largest darkest; past the fourth, the lightest. */
const SPLIT_SHADES = ["bg-ink", "bg-ink-3", "bg-ink/25", "bg-ink/15"] as const;

const splitShade = (index: number) => SPLIT_SHADES[Math.min(index, SPLIT_SHADES.length - 1)];

/**
 * A line's piece of its row's split, under its name, on its edge: the segment's own shape and
 * shade, short (a swatch of the bar, not a status dot before a name). Beside the name, on its
 * line, it read as a dash between the name and its figure (2026-12-03 council).
 */
export function Shade({ index }: { readonly index: number }) {
  return (
    <span aria-hidden className={cn("mt-1 mb-0.5 block h-1 w-4 rounded-full", splitShade(index))} />
  );
}

/**
 * A line inside an opened row, its content on the row's own edges: as tall as a touch, and on a
 * phone, where an opened card must leave the rest of the list in view, 36px with a touch's 44px
 * reach still round it (`auni-touch-target`).
 */
const LINE =
  "auni-touch-target -mx-1.5 flex min-h-11 w-[calc(100%+12px)] min-w-0 items-center gap-3 rounded-field px-1.5 py-1.5 text-left max-md:min-h-9 max-md:py-1";

/** What a line that presses adds: a fill on the wash while pointed at, the keyboard's ring inside. */
const PRESSES =
  "cursor-pointer transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover";

/**
 * The words that lead from an opened take to its chat ("Open chat"): a link in cobalt on its row's
 * second line, under the name, set as the line is (12/16, beside what the take made), a touch's
 * height to press.
 */
export const ROW_LINK =
  "auni-touch-target rounded-full text-caption font-medium text-auni underline-offset-4 focus-ring hover:underline";

/** A line's mark that is a glyph rather than a logo: a plain outline in ink-2, a logo's size. */
export function Glyph({ children }: { readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="grid size-6 flex-none place-items-center text-ink-2 [&>svg]:size-4"
    >
      {children}
    </span>
  );
}

/**
 * Up to two things' logos, the first in front, cut from the surface it sits on (`--mark-ring`,
 * the paper unless a row says otherwise), the second tucked behind it. A pair starts where a
 * single mark does and is a little smaller each, so it weighs about the same:
 *
 *   (32)          a single mark
 *   (26(26)       a pair, 42px wide, on the same left edge, 12px clear of the name
 */
export function LogoStack({
  holdings,
  size = 32,
}: {
  readonly holdings: readonly {
    readonly logoUrl: string | null;
    readonly name?: string | null;
  }[];
  readonly size?: number;
}) {
  const [first, second] = holdings;
  if (!first)
    return <span aria-hidden className="flex-none" style={{ width: size, height: size }} />;
  if (!second) return <AssetLogo holding={first} size={size} />;
  const each = Math.round(size * 0.8125);
  return (
    <span aria-hidden className="flex flex-none items-center">
      <span className="relative z-[1] flex rounded-full ring-2 ring-(--mark-ring,var(--paper))">
        <AssetLogo holding={first} size={each} />
      </span>
      <span className="flex rounded-full" style={{ marginLeft: -Math.round(each * 0.38) }}>
        <AssetLogo holding={second} size={each} />
      </span>
    </span>
  );
}
