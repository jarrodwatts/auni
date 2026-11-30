"use client";

import type { ActivityItemWire, ActivityWire } from "@auni/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { activityGroups, amountText, TONE_CLASS_NAME } from "@/components/activity/activity-groups";
import { ItemMark } from "@/components/activity/activity-receipt";
import { useSeeActivity } from "@/components/activity/use-activity";
import { PageSection } from "@/components/page/page";
import { useMinute } from "@/components/places/use-places";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoicePills } from "@/components/ui/choice-pills";
import { cn } from "@/lib/utils";

import { RECENT_FILTERS, recentOf, type RecentFilter } from "./money-groups";
import { stampAt } from "./value-chart-scale";

/** How many moves show before the owner asks for more, and how many more each time. */
const PAGE = 10;

/**
 * Every move, newest first, under the week or month it happened in, as T3's table rows: its
 * mark, what it was, when, and what it moved, each opening its receipt; narrowed to trades, or
 * to money in and out, by the segments at its head.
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
  const now = useMinute();
  const all = activity.data?.items ?? [];
  const items = recentOf(all, filter);
  return (
    <PageSection
      aria-label="Recent"
      title="Recent"
      end={
        all.length > 0 ? (
          <ChoicePills
            label="Show"
            options={RECENT_FILTERS}
            value={filter}
            onChange={(next) => {
              setFilter(next);
              setCount(PAGE);
            }}
          />
        ) : null
      }
    >
      {activity.isError && !activity.data ? (
        <p className="px-1 text-ui text-muted-foreground">
          Couldn&apos;t load your recent moves. Your money is untouched. Reload to try again.
        </p>
      ) : !activity.data ? (
        <div className="auni-appear-late flex flex-col">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="flex items-center gap-3 border-b border-hairline-soft px-2 py-2.5"
            >
              <Skeleton className="size-5 rounded-full" />
              <span className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-1/5" />
              </span>
              <Skeleton className="h-3.5 w-14" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="px-1 text-ui text-muted-foreground">
          {filter === "all"
            ? "No moves yet."
            : filter === "trades"
              ? "No trades yet."
              : "No money in or out yet."}
        </p>
      ) : (
        <div className="flex flex-col">
          {activityGroups(items.slice(0, count), now).map(({ label, items: rows }, index) => (
            <section key={label} aria-label={label}>
              <h3
                className={cn(
                  "px-2 pb-1.5 text-caption font-medium text-muted-foreground",
                  index === 0 ? "pt-0.5" : "pt-3.5",
                )}
              >
                {label}
              </h3>
              <ul>
                {rows.map((item) => (
                  <li key={item.id}>
                    <RecentRow item={item} fresh={fresh.has(item.id)} onOpen={() => onOpen(item)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {items.length > count ? (
            <button
              type="button"
              onClick={() => setCount(count + PAGE * 2)}
              className="mx-2 mt-2.5 self-start rounded-compact text-ui font-medium text-muted-foreground transition-colors duration-150 focus-ring hover:text-foreground"
            >
              Show more
            </button>
          ) : null}
        </div>
      )}
    </PageSection>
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
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 border-b border-hairline-soft px-2 py-2.5 text-left transition-colors duration-150 ease-standard focus-ring-inset hover:bg-accent/50"
    >
      <ItemMark item={item} size={20} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate text-ui text-ink", fresh && "font-semibold")}>
          {fresh ? <span className="sr-only">New: </span> : null}
          {item.title}
        </span>
        <span className="truncate text-caption text-muted-foreground">
          {stampAt(Date.parse(item.at), "day-time")}
        </span>
      </span>
      {item.amount ? (
        <span
          className={cn(
            "flex-none text-ui whitespace-nowrap tabular-nums",
            TONE_CLASS_NAME[item.amount.tone],
          )}
        >
          {amountText(item.amount)}
        </span>
      ) : null}
    </button>
  );
}
