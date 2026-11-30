// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ThreadDetailsSection.tsx and threadDetailsPanelStyles.ts, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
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

/** One of the card's sections, T3's: 8px in, its rows' own padding doing the rest. */
export function DetailsSection({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={label} className="px-2 pt-2 pb-2.5 [&+&]:border-t [&+&]:border-border/65">
      {children}
    </section>
  );
}

/** A row of the card: 32px, a 16px icon or mark, its name, a figure and T3's chevron. */
const ROW =
  "flex h-8 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-ui font-medium whitespace-nowrap text-foreground/80 hover:bg-accent focus-ring-inset aria-expanded:bg-accent max-md:h-11 max-md:text-touch";

/** What a row opens to: quiet words, indented under its name. */
export const MORE_CLASS_NAME = "pr-2.5 pb-2 pl-9 text-caption text-muted-foreground";

/**
 * A row that opens and closes what's under it, T3's details row: `icon`, `label`, `end` (its
 * figure), and a chevron that turns over while open.
 */
export function FoldRow({
  icon,
  label,
  end,
  children,
  defaultOpen = false,
}: {
  readonly icon: ReactNode;
  readonly label: ReactNode;
  readonly end?: ReactNode;
  readonly children: ReactNode;
  readonly defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={ROW}
      >
        <span className="flex size-4 flex-none items-center justify-center text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {end ? (
          <span className="flex flex-none items-center gap-2 text-caption font-medium tabular-nums">
            {end}
          </span>
        ) : null}
        <ChevronDown
          aria-hidden
          className={cn(
            "-mr-1 size-4 flex-none text-muted-foreground transition-transform duration-150 ease-standard motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? <div id={id}>{children}</div> : null}
    </>
  );
}

/** What Auni watches for this chat, a row each; any opens the watch sheet, where they pause or go. */
export function PaneWatches({ threadId }: { readonly threadId: ThreadId }) {
  const [open, setOpen] = useState(false);
  const scope = { threadId };
  const watches = liveWatches(useWatches(scope).data ?? []);
  if (watches.length === 0) return null;
  return (
    <>
      {watches.map((watch) => {
        return (
          <button
            key={watch.id}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
            className={ROW}
          >
            <WatchGlyph
              watch={watch}
              className={cn(
                "size-4 flex-none",
                watch.status === "active" ? "text-primary" : "text-muted-foreground",
              )}
            />
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                watch.status !== "active" && "text-muted-foreground",
              )}
            >
              {watch.description}
            </span>
            <ChevronRight aria-hidden className="-mr-1 size-4 flex-none text-muted-foreground" />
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
    <FoldRow icon={<NotebookText />} label="Notes">
      <div className="pr-2.5 pb-2 pl-9">
        <p
          className={cn(
            "text-caption whitespace-pre-line text-foreground/80",
            long && !all && "line-clamp-6",
          )}
        >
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

/** The take's moves, folded under one row with how many, and all of them a tap away in Money. */
export function PaneRecord({ thread }: { readonly thread: Thread }) {
  const activity = useActivity(thread.id).data;
  const items = activity?.items ?? [];
  if (items.length === 0) return null;
  return (
    <FoldRow icon={<History />} label="Moves" end={items.length}>
      <ul className="pb-1 pl-[26px]">
        {items.slice(0, RECORD_ITEMS).map((item) => (
          <li
            key={item.id}
            className="flex h-7 items-center gap-2 px-2.5 text-caption text-foreground/80"
          >
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <span className="flex-none text-muted-foreground tabular-nums">
              {shortDate(item.at)}
            </span>
            {item.amount ? (
              <span
                className={cn(
                  "flex-none font-medium tabular-nums",
                  TONE_CLASS_NAME[item.amount.tone],
                )}
              >
                {amountText(item.amount)}
              </span>
            ) : null}
          </li>
        ))}
        <li>
          <PlaceLink
            href={`/app?take=${thread.id}`}
            className="flex h-7 items-center gap-1 rounded-control px-2.5 text-caption text-foreground/80 hover:bg-accent focus-ring-inset"
          >
            All moves in this take
            <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />
          </PlaceLink>
        </li>
      </ul>
    </FoldRow>
  );
}
