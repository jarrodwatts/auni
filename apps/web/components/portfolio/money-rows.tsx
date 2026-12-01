"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { cn } from "@/lib/utils";

/**
 * Money's one list, as Halo draws it: rows straight on the paper, no stage and no rules, each a
 * mark column, a name, and a figure at the end with its change under it. A row that holds more
 * opens in place into a wash card, its lines inside on the same axes as the row:
 *
 *   (logo)  AI buildout                $2,932.30     row: 32px marks centred in 52px
 *                                         +8.6%
 *  +-------------------------------------------+
 *  | (nv)(t) AI buildout          $2,932.30    |    open: one wash card
 *  |   (nv)  Nvidia               $1,984.62    |    lines: 24px marks under the row's,
 *  |         11.36 shares            +10.3%    |    names under its name
 *  |  Oct 21 Bought Nvidia and Tesla  $2,700   |    a move: its day in the mark column
 *  +-------------------------------------------+
 */

/** The mark column every row and line shares, so their names stand on one edge. */
const MARK = "flex w-[52px] flex-none items-center justify-center";

/** A row's height and its sides, the same open or shut. */
const ROW =
  "flex min-h-14 w-full min-w-0 items-center gap-3 rounded-stage px-2 py-2.5 text-left sm:px-3";

/** A row's name: whole, on two lines if it must, never cut short. */
const NAME = "line-clamp-2 text-ui font-medium text-pretty text-ink";

/** A row's figure and its change under it, at the row's end. */
function Figure({ value, note }: { readonly value?: ReactNode; readonly note?: ReactNode }) {
  if (value === undefined && !note) return null;
  return (
    <span className="flex flex-none flex-col items-end text-right tabular-nums">
      {value === undefined ? null : (
        <span className="text-ui font-medium whitespace-nowrap text-ink">{value}</span>
      )}
      {note ? <span className="text-caption text-ink-2">{note}</span> : null}
    </span>
  );
}

/** A row that opens nothing: its mark, its name (its tip one hover away), its figure. */
export function MoneyRow({
  mark,
  name,
  tip,
  value,
  note,
}: {
  readonly mark: ReactNode;
  readonly name: string;
  readonly tip?: string;
  readonly value?: ReactNode;
  readonly note?: ReactNode;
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
      <Figure value={value} note={note} />
    </div>
  );
}

/**
 * A row that opens in place: pressed, it becomes a wash card holding what's inside it (`children`,
 * drawn only once it has first opened), which eases open under it.
 */
export function FoldingRow({
  id,
  open,
  onOpenChange,
  mark,
  name,
  openSub,
  value,
  note,
  children,
}: {
  /** The id of what it opens to. */
  readonly id: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mark: ReactNode;
  readonly name: string;
  /** A line under its name while it's open: what a take of one holding holds. */
  readonly openSub?: ReactNode;
  readonly value?: ReactNode;
  readonly note?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div
      data-open={open || undefined}
      className="group/row rounded-stage transition-colors duration-200 ease-standard data-open:bg-wash"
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
        <span className={MARK}>{mark}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={NAME}>
            {name}
            {/* That it opens, down, after its last word however the name wraps; open, turned up. */}
            <ChevronDown
              aria-hidden
              className="ms-1 inline size-3.5 align-[-2px] text-ink-3 transition-[rotate] duration-150 ease-standard group-data-open/row:rotate-180 motion-reduce:transition-none"
            />
          </span>
          {open && openSub ? (
            <span className="truncate text-caption text-ink-2">{openSub}</span>
          ) : null}
        </span>
        <Figure value={value} note={note} />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <div className="flex flex-col px-1 pb-2 sm:px-1.5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * One line inside an opened row: a mark (a 24px logo, a glyph), a name with maybe a line under
 * it, and maybe a figure with a note under it. Given `onClick` it presses, its fill hugging it,
 * a chevron at its end.
 */
export function Line({
  mark,
  name,
  sub,
  value,
  note,
  quiet = false,
  onClick,
}: {
  readonly mark?: ReactNode;
  readonly name: ReactNode;
  readonly sub?: ReactNode;
  readonly value?: ReactNode;
  readonly note?: ReactNode;
  /** Words that lead somewhere rather than name a thing: "2 earlier moves". */
  readonly quiet?: boolean;
  readonly onClick?: () => void;
}) {
  const body = (
    <>
      <span className={MARK}>{mark}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1">
          <span
            className={cn(
              "line-clamp-2 text-ui text-pretty",
              quiet ? "font-medium text-ink-2" : "text-ink",
            )}
          >
            {name}
          </span>
        </span>
        {sub ? <span className="truncate text-caption text-ink-2">{sub}</span> : null}
      </span>
      <Figure value={value} note={note} />
      {onClick ? <Opens /> : null}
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

/** What says a line opens something: a chevron at its end. */
export function Opens() {
  return <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />;
}

const LINE =
  "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-field px-1 py-1.5 text-left sm:px-1.5";

/** What a line that presses adds: a fill on the wash while pointed at, the keyboard's ring inside. */
export const PRESSES =
  "cursor-pointer transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover";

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
 * Up to two holdings' logos, the largest in front, the second tucked behind it, rimmed in what
 * they sit on (`on`): the paper, or an opened row's wash.
 */
export function LogoStack({
  holdings,
  size = 32,
  on = "paper",
}: {
  readonly holdings: readonly { readonly id: string; readonly logoUrl: string | null }[];
  readonly size?: number;
  readonly on?: "paper" | "wash";
}) {
  const shown = holdings.slice(0, 2);
  return (
    <span className="flex flex-none items-center">
      {shown.map((holding, index) => (
        <span
          key={holding.id}
          className={cn(
            "flex rounded-full",
            index > 0 && "-ml-3 ring-2",
            index > 0 && (on === "wash" ? "ring-wash" : "ring-paper"),
          )}
          style={{ zIndex: shown.length - index }}
        >
          <AssetLogo holding={holding} size={size} />
        </span>
      ))}
    </span>
  );
}
