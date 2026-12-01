"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { ListMoney } from "@/components/places/place-marks";
import { cn } from "@/lib/utils";

/**
 * Money's one list, as Halo draws it: rows straight on the paper, no stage and no rules, each a
 * mark column, a name, a figure, and at its end a slot that holds a chevron when the row opens
 * (empty when it doesn't, so every figure on the page ends on one edge). A row that opens does so
 * in place, into a wash card, its chevron turned: it keeps its marks and its place in the list,
 * and what it opens to hangs under its name:
 *
 *   (nv/t)  AI buildout                $2,932.30 v      shut
 *
 *  +--------------------------------------------+
 *  | (nv/t)  AI buildout          $2,932.30 ^   |      open: the row as it was, then under its
 *  |         ======================= ======     |      name the split, each line its segment's
 *  |         | Nvidia             $1,984.62     |      tick and its worth, then what it made and
 *  |         | Tesla                $947.68     |      the way to its chat on one line
 *  |         +$232.30 (8.6%)      Open chat     |
 *  +--------------------------------------------+
 */

/**
 * The mark column every row shares, so their names stand on one edge: every mark starts 10px in,
 * a single one centred in it and a pair reaching on towards the name.
 */
export const MARK = "flex w-[52px] flex-none items-center justify-start ps-2.5";

/** A row's height and its sides, the same open or shut. */
const ROW =
  "flex min-h-13 w-full min-w-0 items-center gap-3 rounded-stage px-2 py-2 text-left sm:px-3";

/** A row's name: whole, on two lines if it must, never cut short. */
const NAME = "line-clamp-2 text-ui font-medium text-pretty text-ink";

/**
 * A row's end: its figure in 500, the strongest figure on its line, its cents set as every list's
 * are (`ListMoney`, the Chats list's too); then the slot a chevron stands in, turned while the
 * row is open, empty for a row that opens nothing.
 */
export function RowEnd({
  value,
  open,
}: {
  /** A sum ("$2,932.30"), or a figure drawn its own way (a move's signed amount). */
  readonly value?: string | ReactNode;
  /** Whether the row opens, and if so whether it is open; undefined for one that doesn't. */
  readonly open?: boolean;
}) {
  return (
    <span className="flex flex-none items-center gap-2">
      {value === undefined ? null : (
        <span className="text-right text-ui font-medium whitespace-nowrap text-ink tabular-nums">
          {typeof value === "string" ? <ListMoney value={value} /> : value}
        </span>
      )}
      <span aria-hidden className="flex w-4 flex-none justify-end text-ink-3">
        {open === undefined ? null : (
          <ChevronDown
            className={cn(
              "size-4 transition-transform duration-200 ease-standard motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        )}
      </span>
    </span>
  );
}

/** A row that opens nothing: its mark, its name (its tip one hover away), its figure. */
export function MoneyRow({
  mark,
  name,
  tip,
  value,
}: {
  readonly mark: ReactNode;
  readonly name: string;
  readonly tip?: string;
  readonly value?: ReactNode;
}) {
  return (
    <div className={ROW}>
      <span className={MARK}>{mark}</span>
      <span className="flex min-w-0 flex-1">
        <Tip tip={tip}>
          <span className={NAME}>
            {name}
            {tip ? <span className="sr-only">. {tip}</span> : null}
          </span>
        </Tip>
      </span>
      <RowEnd value={value} />
    </div>
  );
}

/**
 * A row that opens in place: pressed, it becomes a wash card holding what's inside it (`children`,
 * drawn only once it has first opened), which eases open under its name. A `sub` is a second line
 * under the name while it's open: where a take of one holding keeps its money.
 */
export function FoldingRow({
  id,
  open,
  onOpenChange,
  mark,
  name,
  sub,
  value,
  children,
}: {
  /** The id of what it opens to. */
  readonly id: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mark: ReactNode;
  readonly name: string;
  readonly sub?: ReactNode;
  readonly value?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div
      data-open={open || undefined}
      className="rounded-stage transition-colors duration-200 ease-standard data-open:bg-wash"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => onOpenChange(!open)}
        className={cn(
          ROW,
          "cursor-pointer transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover",
        )}
      >
        {/* Marks cut from the wash they sit on, where a pair overlaps. */}
        <span className={cn(MARK, open && "[--mark-ring:var(--wash)]")}>{mark}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={NAME}>{name}</span>
          {sub ? (
            <span
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-200 ease-standard motion-reduce:transition-none",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <span className="min-h-0 overflow-hidden text-caption text-pretty text-ink-2">
                {sub}
              </span>
            </span>
          ) : null}
        </span>
        <RowEnd value={value} open={open} />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {/* Under the row's name: its sides on the name's edge and the figure's. */}
          <div className="flex flex-col ps-[68px] pe-7 pb-1.5 [--mark-ring:var(--wash)] sm:ps-[70px] sm:pe-[30px]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * How what an opened row holds splits, as one thin bar of ink under its name: a segment each, in
 * the order its lines go, the first in full ink and each after it lighter. Each line under it
 * starts with its segment's tick (`SplitLine`), which says which is which; its figures are the
 * lines' to say.
 */
export function SplitBar({ values }: { readonly values: readonly bigint[] }) {
  const total = values.reduce((all, value) => all + value, 0n);
  if (values.length < 2 || total <= 0n) return null;
  return (
    <span aria-hidden className="mx-1 mt-1 mb-1 flex h-1 gap-0.5 sm:mx-1.5">
      {values.map((value, index) => (
        <span
          key={index}
          className={cn("min-w-1 rounded-full", splitInk(index))}
          style={{ flexGrow: Number((value * 1000n) / total) }}
        />
      ))}
    </span>
  );
}

/** Each segment's ink, the largest darkest; past the fourth, the lightest. */
const SPLIT_INK = ["bg-ink", "bg-ink/35", "bg-ink/20", "bg-ink/10"] as const;
const splitInk = (index: number) => SPLIT_INK[Math.min(index, SPLIT_INK.length - 1)];

/**
 * One part of a split, under its bar: its segment's tick on the bar's own left edge, its name,
 * its worth on the figures' edge. The row above already wears the logos; the tick ties each
 * line to its share of the bar, however many there are.
 */
export function SplitLine({
  index,
  name,
  value,
}: {
  /** Its place in the split, as the bar's segments go. */
  readonly index: number;
  readonly name: ReactNode;
  /** Its worth ("$1,984.62"), its cents set as a list's are. */
  readonly value: string;
}) {
  return (
    <div className={cn(LINE, "gap-2.5")}>
      <span aria-hidden className={cn("h-4 w-[3px] flex-none rounded-full", splitInk(index))} />
      <span className="line-clamp-2 min-w-0 flex-1 text-ui text-pretty text-ink">{name}</span>
      <ListMoney value={value} className="flex-none text-right text-ui font-normal" />
    </div>
  );
}

/**
 * One line inside an opened row: a mark (a 24px logo, a glyph), a name with maybe a line under
 * it, and maybe a figure, a step lighter than the row's. Given `onClick` the whole line presses,
 * its fill hugging it.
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

/** A line inside an opened row: as tall as a touch, its sides inside the row's. */
const LINE =
  "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-field px-1 py-1.5 text-left sm:px-1.5";

/** What a line that presses adds: a fill on the wash while pointed at, the keyboard's ring inside. */
const PRESSES =
  "cursor-pointer transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover";

/**
 * An opened take's last line: what it made, on the names' edge, and the way to its chat at the
 * figures' edge, a link in cobalt with a touch's height of its own.
 */
export function RowFoot({
  made,
  children,
}: {
  readonly made?: ReactNode;
  /** The link. */
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 ps-1 sm:ps-1.5">
      <span className="min-w-0 text-ui text-ink tabular-nums">{made}</span>
      {children}
    </div>
  );
}

/** The words that lead from an opened row to somewhere else ("Open chat"): a link, in cobalt. */
export const ROW_LINK =
  "-me-1 inline-flex min-h-11 flex-none items-center rounded-full px-2 text-ui font-medium text-auni underline-offset-4 focus-ring hover:underline sm:-me-0.5";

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
