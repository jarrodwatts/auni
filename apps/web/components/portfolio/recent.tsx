"use client";

import { NOT_CONFIRMED, type ActivityItemWire, type ActivityWire } from "@auni/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { ItemAmount, ItemMark } from "@/components/activity/activity-receipt";
import { useSeeActivity } from "@/components/activity/use-activity";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { MARK, RowEnd } from "./money-rows";
import { stampAt } from "./value-chart-scale";

/** How many moves show before the owner asks for more, and how many more each time. */
const PAGE = 6;

/**
 * Every move, newest first, as rows like the rest of Money's: its mark, what it was and on what
 * day, and what it moved, each opening its receipt, under a heading on the marks' edge. Six show
 * until the owner asks for more.
 */
export function Recent({
  activity,
  onOpen,
}: {
  readonly activity: UseQueryResult<ActivityWire>;
  readonly onOpen: (item: ActivityItemWire) => void;
}) {
  const [count, setCount] = useState(PAGE);
  const fresh = useSeeActivity(activity.data);
  const items = activity.data?.items ?? [];
  return (
    <section aria-label="Recent" className="flex min-w-0 flex-col gap-1">
      {/* Every group's label (Takes, Chats, a settings group, search's): 12/500 in ink-2, on the
          marks' edge, the list's own left edge. */}
      <h2 className="flex min-h-7 items-center px-[18px] text-caption font-medium text-ink-2 sm:px-[22px]">
        Recent
      </h2>
      {activity.isError && !activity.data ? (
        <p className="px-2 text-ui text-ink-2 sm:px-3">
          Couldn&apos;t load your recent moves. Your money is untouched.
        </p>
      ) : !activity.data ? (
        <div className="auni-appear-late">
          {[0, 1, 2].map((key) => (
            <div key={key} className="flex min-h-13 items-center gap-3 px-2 py-2 sm:px-3">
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
        <p className="px-2 text-ui text-ink-2 sm:px-3">No moves yet.</p>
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

function RecentRow({
  item,
  fresh,
  onOpen,
}: {
  readonly item: ActivityItemWire;
  readonly fresh: boolean;
  readonly onOpen: () => void;
}) {
  // What nothing confirmed of a move follows its day, under its name, never beside it: it was
  // sent, and nothing says whether it landed.
  const unconfirmed = item.kind === "move" ? item.unconfirmed : null;
  const day = stampAt(Date.parse(item.at), "day");
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-13 w-full min-w-0 cursor-pointer items-center gap-3 rounded-stage px-2 py-2 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-hover sm:px-3"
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
      {/* Its figure on the list's one edge, the slot a row that opens wears a chevron in kept. */}
      <RowEnd value={<ItemAmount item={item} />} />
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
