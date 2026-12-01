"use client";

import { NOT_CONFIRMED, type ActivityItemWire, type ActivityWire } from "@auni/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";

import { ItemAmount, ItemMark } from "@/components/activity/activity-receipt";
import { useSeeActivity } from "@/components/activity/use-activity";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { RECENT_FILTERS, recentOf, type RecentFilter } from "./money-groups";
import { MARK } from "./money-rows";
import { stampAt } from "./value-chart-scale";

/** How many moves show before the owner asks for more, and how many more each time. */
const PAGE = 6;

/** The list's heading, as legible as the rows under it: a section's name, not a caption. */
const HEADING = "text-heading text-ink";

/** The list's label for each filter: Recent is all of them. */
const LABEL: Readonly<Record<RecentFilter, string>> = {
  all: "Recent",
  trades: "Trades",
  transfers: "In and out",
};

/**
 * Every move, newest first, as rows like the rest of Money's: its mark, what it was and on what
 * day, and what it moved, each opening its receipt. Its label
 * is the filter: "Recent" opens a menu that narrows it to trades, or to money in and out.
 */
export function Recent({
  activity,
  onOpen,
}: {
  readonly activity: UseQueryResult<ActivityWire>;
  readonly onOpen: (item: ActivityItemWire) => void;
}) {
  const [filter, setFilter] = useState<RecentFilter>("all");
  const [count, setCount] = useState(PAGE);
  const fresh = useSeeActivity(activity.data);
  const all = activity.data?.items ?? [];
  const items = recentOf(all, filter);
  return (
    <section aria-label="Recent" className="flex min-w-0 flex-col gap-1">
      {/* On the marks' edge, the list's own left edge. */}
      <div className="flex min-h-8 items-center px-[18px] sm:px-[22px]">
        {all.length > 0 ? (
          <FilterMenu
            filter={filter}
            onChange={(next) => {
              setFilter(next);
              setCount(PAGE);
            }}
          />
        ) : (
          <h2 className={HEADING}>Recent</h2>
        )}
      </div>
      {activity.isError && !activity.data ? (
        <p className="px-2 text-ui text-ink-2 sm:px-3">
          Couldn&apos;t load your recent moves. Your money is untouched.
        </p>
      ) : !activity.data ? (
        <div className="auni-appear-late">
          {[0, 1, 2].map((key) => (
            <div key={key} className="flex min-h-15 items-center gap-3 px-2 py-2.5 sm:px-3">
              <span className={MARK}>
                <Skeleton className="size-8 rounded-full" />
              </span>
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-1/5" />
              </span>
              <Skeleton className="h-3.5 w-14" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="px-2 text-ui text-ink-2 sm:px-3">
          {filter === "all"
            ? "No moves yet."
            : filter === "trades"
              ? "No trades yet."
              : "No money in or out yet."}
        </p>
      ) : (
        <>
          <ul className="flex flex-col">
            {items.slice(0, count).map((item) => (
              <li key={item.id}>
                <RecentRow item={item} fresh={fresh.has(item.id)} onOpen={() => onOpen(item)} />
              </li>
            ))}
          </ul>
          {items.length > count ? (
            <button
              type="button"
              onClick={() => setCount(count + PAGE * 2)}
              // A link, in cobalt, on the names' edge: the list's words begin on one line.
              className="ms-[72px] inline-flex min-h-11 items-center self-start rounded-full text-ui font-medium text-auni underline-offset-4 focus-ring hover:underline sm:ms-[76px]"
            >
              Show more
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

/** The list's label, which is its filter: the name of what it shows, a menu of the others. */
function FilterMenu({
  filter,
  onChange,
}: {
  readonly filter: RecentFilter;
  readonly onChange: (filter: RecentFilter) => void;
}) {
  return (
    <DropdownMenu>
      <h2>
        <DropdownMenuTrigger
          className={cn(
            HEADING,
            "group/filter -mx-1.5 inline-flex h-8 items-center gap-1 rounded-full px-1.5 focus-ring",
          )}
        >
          {LABEL[filter]}
          <ChevronDown
            aria-hidden
            className="size-4 text-ink-3 transition-transform duration-150 group-data-[state=open]/filter:rotate-180"
          />
        </DropdownMenuTrigger>
      </h2>
      <DropdownMenuContent align="start">
        {RECENT_FILTERS.map(({ value, name }) => (
          <DropdownMenuItem key={value} onSelect={() => onChange(value)}>
            {name}
            {value === filter ? <Check aria-hidden className="ms-auto" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RecentRow({
  item,
  fresh,
  onOpen,
}: {
  readonly item: ActivityItemWire;
  readonly fresh: boolean;
  readonly onOpen: () => void;
}) {
  // What nothing confirmed of a move follows its day, under its name, never beside it.
  const unconfirmed = item.kind === "move" ? item.unconfirmed : null;
  const day = stampAt(Date.parse(item.at), "day");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-15 w-full min-w-0 cursor-pointer items-center gap-3 rounded-stage px-2 py-2.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover sm:px-3"
    >
      <span className={MARK}>
        <ItemMark item={item} size={32} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("text-ui font-medium text-pretty text-ink", fresh && "font-semibold")}>
          {fresh ? <span className="sr-only">New: </span> : null}
          {item.title}
        </span>
        <span className="text-caption text-pretty text-ink-2">
          {unconfirmed ? `${day}, ${afterDay(unconfirmed)}` : day}
        </span>
      </span>
      <ItemAmount item={item} className="flex-none text-ui font-medium tabular-nums" />
    </button>
  );
}

/**
 * What nothing confirmed of a move, as it reads after its day: "Nov 8, not confirmed" for a move
 * none of which was (whose name already says it was only tried), "Nov 8, Tesla not confirmed".
 */
function afterDay(unconfirmed: string): string {
  return unconfirmed === NOT_CONFIRMED ? "not confirmed" : unconfirmed;
}
