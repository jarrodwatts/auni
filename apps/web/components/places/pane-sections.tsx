"use client";

import type { ThreadId } from "@auni/shared";
import { ChevronDown, ChevronRight, History, NotebookText } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { amountText, TONE_CLASS_NAME } from "@/components/activity/activity-groups";
import { useActivity } from "@/components/activity/use-activity";
import { liveWatches, useWatches } from "@/components/watching/use-watches";
import { WatchGlyph } from "@/components/watching/watch-icon";
import { WatchSheet } from "@/components/watching/watch-sheet";
import { shortDate } from "@/lib/dates";
import type { Thread } from "@/lib/data/views";
import { cn } from "@/lib/utils";

import { PlaceLink } from "./open-place";

/**
 * A row of the details card: 44px (48 on a phone), its mark in a 28px column, its name, and what
 * it says at its end. Rounded as the card is, 12px in from its edge, so the two curves are one.
 */
export const DETAIL_ROW =
  "flex min-h-11 w-full min-w-0 items-center gap-3 rounded-stage px-3 py-2 text-start text-ui text-ink max-md:min-h-12 max-md:text-body";

/** A row's mark, centred in the 28px column every row shares, so names line up down the card. */
export function RowMark({ children }: { readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-7 flex-none items-center justify-center text-ink-2 [&_svg]:size-4"
    >
      {children}
    </span>
  );
}

/** What a row opens to: quiet words, lined up under its name. */
const MORE_CLASS_NAME = "ps-[52px] pe-3 pb-3 text-caption text-ink-2";

/**
 * A row that opens what's under it: `mark`, `label`, `end` (its figure), and a turning chevron.
 * `quiet`, a setting the owner rarely changes: its name in quiet words, not a row's ink. Open,
 * what it holds lies on the card itself, as a sheet's list does (never a block of wash inside
 * the card), and `end` steps out: the choice it named is ticked in the list now.
 */
export function FoldRow({
  mark,
  label,
  end,
  quiet = false,
  children,
}: {
  readonly mark: ReactNode;
  readonly label: ReactNode;
  readonly end?: ReactNode;
  readonly quiet?: boolean;
  readonly children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="rounded-stage">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cn(
          DETAIL_ROW,
          "hover:bg-hover focus-ring-inset",
          quiet ? "text-ink-2" : "font-medium",
        )}
      >
        <RowMark>{mark}</RowMark>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {end !== undefined && !open ? (
          <span className="flex-none text-ink-2 tabular-nums">{end}</span>
        ) : null}
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 flex-none text-ink-3 transition-transform duration-150 ease-standard motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? <div id={id}>{children}</div> : null}
    </div>
  );
}

/**
 * What Auni watches for this chat, a row each: the mark of what it watches and what for, one
 * line; the mark says it is a watch, so only a paused one says more. Any opens the watch sheet,
 * where they pause or go. A long watch wraps to two lines rather than losing its end.
 *
 *   (/)  Bitcoin falls below $90,000   >
 */
export function PaneWatches({ threadId }: { readonly threadId: ThreadId }) {
  const [open, setOpen] = useState(false);
  const scope = { threadId };
  const watches = liveWatches(useWatches(scope).data ?? []);
  if (watches.length === 0) return null;
  return (
    <>
      {watches.map((watch) => {
        const on = watch.status === "active";
        return (
          <button
            key={watch.id}
            type="button"
            aria-haspopup="dialog"
            aria-label={`${on ? "Watching" : "Paused"}: ${watch.description}`}
            onClick={() => setOpen(true)}
            className={cn(DETAIL_ROW, "hover:bg-hover focus-ring-inset")}
          >
            <RowMark>
              <WatchGlyph watch={watch} className={on ? "text-ink-2" : "text-ink-3"} />
            </RowMark>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn("line-clamp-2 font-medium", !on && "text-ink-2")}>
                {watch.description}
              </span>
              {on ? null : <span className="text-caption text-ink-2">Paused</span>}
            </span>
            <ChevronRight aria-hidden className="size-4 flex-none text-ink-3" />
          </button>
        );
      })}
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Working notes Auni keeps for this chat, folded under one row. */
export function PaneNotes({ notes }: { readonly notes: string | null }) {
  const [all, setAll] = useState(false);
  if (!notes) return null;
  const long = notes.length > 280 || notes.split("\n").length > 6;
  return (
    <FoldRow mark={<NotebookText />} label="Notes">
      <div className={MORE_CLASS_NAME}>
        <p className={cn("whitespace-pre-line text-ink", long && !all && "line-clamp-6")}>
          {notes}
        </p>
        {long ? (
          <button
            type="button"
            onClick={() => setAll(!all)}
            className="auni-text-link mt-1 text-caption"
          >
            {all ? "Show less" : "Show all"}
          </button>
        ) : null}
      </div>
    </FoldRow>
  );
}

/** Recent moves the record shows before pointing to all of them. */
const RECORD_ITEMS = 5;

/**
 * The take's moves, folded under one row that says how many, and all of them a tap away in Money.
 *
 *   (h)  6 moves   v
 */
export function PaneRecord({ thread }: { readonly thread: Thread }) {
  const activity = useActivity(thread.id).data;
  const items = activity?.items ?? [];
  if (items.length === 0) return null;
  return (
    <FoldRow mark={<History />} label={items.length === 1 ? "1 move" : `${items.length} moves`}>
      <ul className="ps-[52px] pe-3 pb-2">
        {items.slice(0, RECORD_ITEMS).map((item) => (
          <li key={item.id} className="flex h-8 items-center gap-2 text-caption text-ink">
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            {item.amount ? (
              <span
                className={cn(
                  "flex-none font-medium tabular-nums",
                  TONE_CLASS_NAME[item.amount.tone],
                )}
              >
                {amountText(item.amount)}
              </span>
            ) : (
              <span className="flex-none text-ink-2 tabular-nums">{shortDate(item.at)}</span>
            )}
          </li>
        ))}
        <li>
          <PlaceLink
            href={`/app?take=${thread.id}`}
            className="auni-text-link flex h-8 items-center gap-1 text-caption font-medium"
          >
            All moves
            <ChevronRight aria-hidden className="size-3.5" />
          </PlaceLink>
        </li>
      </ul>
    </FoldRow>
  );
}
