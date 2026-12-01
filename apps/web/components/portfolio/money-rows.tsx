"use client";

import type { ReactNode } from "react";

import { AssetLogo } from "@/components/brand/marks";
import { Tip } from "@/components/page/page";
import { cn } from "@/lib/utils";

/**
 * Money's one list, as Halo draws it: rows straight on the paper, no stage, no rules and no
 * chevrons, each a mark column, a name, and a figure at the end. A row that holds more opens in
 * place into a wash card. It keeps its marks and its place in the list; what it opens to hangs
 * under its name, each line with its own smaller mark:
 *
 *   (nv/t)  AI buildout                $2,932.30     shut: a 32px mark centred in 52px
 *
 *  +-------------------------------------------+
 *  | (nv/t)  AI buildout          $2,932.30    |     open: one wash card; the row as it was,
 *  |         ======================= ======    |     then under its name what's inside: the
 *  |         (nv) Nvidia          $1,984.62    |     split, each line's 24px mark and worth,
 *  |         (t)  Tesla             $947.68    |     and its chat
 *  |         Open chat                         |
 *  +-------------------------------------------+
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
          {/* Under the row's name: its sides on the name's edge and the figure's. */}
          <div className="flex flex-col ps-[68px] pe-1 pb-2 [--mark-ring:var(--wash)] sm:ps-[70px] sm:pe-1.5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * How what an opened row holds splits, as one thin bar of ink under its name: a segment each, in
 * the order its lines go, the first in full ink and each after it lighter. Its figures are the
 * lines' to say; the bar shows only which is most.
 */
export function SplitBar({ values }: { readonly values: readonly bigint[] }) {
  const total = values.reduce((all, value) => all + value, 0n);
  if (values.length < 2 || total <= 0n) return null;
  return (
    <span aria-hidden className="mx-1 mt-1 mb-1.5 flex h-1 gap-0.5 sm:mx-1.5">
      {values.map((value, index) => (
        <span
          key={index}
          className={cn("min-w-1 rounded-full", SPLIT_INK[Math.min(index, SPLIT_INK.length - 1)])}
          style={{ flexGrow: Number((value * 1000n) / total) }}
        />
      ))}
    </span>
  );
}

/** Each segment's ink, the largest darkest. */
const SPLIT_INK = ["bg-ink", "bg-ink/35", "bg-ink/20", "bg-ink/10"] as const;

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

/** The words that lead from an opened row to somewhere else ("Open chat"): a link, in cobalt. */
export const ROW_LINK =
  "mx-1 inline-flex min-h-11 items-center self-start rounded-full text-ui font-medium text-auni underline-offset-4 focus-ring hover:underline sm:mx-1.5";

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
