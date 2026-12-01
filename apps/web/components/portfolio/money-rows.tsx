"use client";

import type { ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { cn } from "@/lib/utils";

/**
 * Money's one list, as Halo draws it: rows straight on the paper, no stage, no rules and no
 * chevrons, each a mark column, a name, and a figure at the end. A row that holds more opens in
 * place into a wash card; its own marks step aside and each line inside carries its own, under
 * where they stood, so no logo shows twice:
 *
 *   (nv)(t)  AI buildout                $2,932.30     shut: 32px marks centred in 52px
 *
 *  +-------------------------------------------+
 *  |         AI buildout          $2,932.30    |     open: one wash card; the name and its
 *  |   (nv)  Nvidia               $1,984.62    |     total in 500, each line in 400, its
 *  |   (t)   Tesla                  $947.68    |     24px mark under the row's
 *  |         Open chat                         |
 *  +-------------------------------------------+
 */

/** The mark column every row and line shares, so their names stand on one edge. */
const MARK = "flex w-[52px] flex-none items-center justify-center";

/** A row's height and its sides, the same open or shut. */
const ROW =
  "flex min-h-14 w-full min-w-0 items-center gap-3 rounded-stage px-2 py-2.5 text-left sm:px-3";

/** A row's name: whole, on two lines if it must, never cut short. */
const NAME = "line-clamp-2 text-ui font-medium text-pretty text-ink";

/** A row's figure at its end, in 500: the strongest figure on its line. */
function Figure({ value }: { readonly value?: ReactNode }) {
  if (value === undefined) return null;
  return (
    <span className="flex-none text-right text-ui font-medium whitespace-nowrap text-ink tabular-nums">
      {value}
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
      <Figure value={value} />
    </div>
  );
}

/**
 * A row that opens in place: pressed, it becomes a wash card holding what's inside it (`children`,
 * drawn only once it has first opened), which eases open under it, and its marks fade out for the
 * lines inside to carry.
 */
export function FoldingRow({
  id,
  open,
  onOpenChange,
  mark,
  name,
  value,
  children,
}: {
  /** The id of what it opens to. */
  readonly id: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly mark: ReactNode;
  readonly name: string;
  readonly value?: ReactNode;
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
        <span
          className={cn(
            MARK,
            "transition-[opacity,scale] duration-200 ease-standard group-data-open/row:scale-90 group-data-open/row:opacity-0 motion-reduce:transition-none",
          )}
        >
          {mark}
        </span>
        <span className={cn(NAME, "min-w-0 flex-1")}>{name}</span>
        <Figure value={value} />
      </button>
      <div
        id={id}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-standard motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {/* Marks cut from the wash they sit on, where a pair overlaps. */}
          <div className="flex flex-col px-1 pb-2 [--mark-ring:var(--wash)] sm:px-1.5">
            {children}
          </div>
        </div>
      </div>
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
  readonly value?: ReactNode;
  /** Words that lead somewhere rather than name a thing: "2 earlier moves". */
  readonly quiet?: boolean;
  readonly onClick?: () => void;
}) {
  const body = (
    <>
      <span className={MARK}>{mark}</span>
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
        <span className="flex-none text-right text-ui whitespace-nowrap text-ink tabular-nums">
          {value}
        </span>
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
 * Up to two holdings' logos, the largest in front, the second tucked behind it, rimmed in the
 * paper they sit on.
 */
export function LogoStack({
  holdings,
  size = 32,
}: {
  readonly holdings: readonly {
    readonly id: string;
    readonly logoUrl: string | null;
    readonly name?: string | null;
  }[];
  readonly size?: number;
}) {
  const shown = holdings.slice(0, 2);
  return (
    <span className="flex flex-none items-center">
      {shown.map((holding, index) => (
        <span
          key={holding.id}
          className={cn("flex rounded-full", index > 0 && "-ml-3 ring-2 ring-paper")}
          style={{ zIndex: shown.length - index }}
        >
          <AssetLogo holding={holding} size={size} />
        </span>
      ))}
    </span>
  );
}
