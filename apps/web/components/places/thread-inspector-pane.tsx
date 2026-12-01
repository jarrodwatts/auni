"use client";

import { Laptop } from "lucide-react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { SpendingIcon } from "@/components/app/autonomy-picker";
import { useThreads } from "@/components/app/use-threads";
import { useMe } from "@/components/personalization/use-me";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Skeleton } from "@/components/ui/skeleton";
import type { Thread, ThreadState } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { PaneHoldings } from "./pane-holdings";
import { DETAIL_ROW, PaneNotes, PaneRecord, PaneWatches, RowMark } from "./pane-sections";

/**
 * Auto in words: what it has left, once the chat's state says. Until then, or if that read
 * fails, just "Auto": the whole budget in its place would say nothing of it was spent.
 */
export function autoLabel(state: ThreadState | undefined): string {
  return state
    ? `Auto: ${formatUsd(state.freeBudgetUsd)} of ${formatUsd(state.budgetUsd)} left`
    : "Auto";
}

/**
 * Whether a chat has anything for its details card: something it holds, Auto, a watch, notes or
 * a move. One with none has no card, and no toggle for one.
 */
export function hasDetails(thread: Thread, state: ThreadState | undefined): boolean {
  return (
    (state?.holdings.length ?? 0) > 0 ||
    thread.actMode === "within_limits" ||
    thread.watchCount > 0 ||
    Boolean(thread.notes) ||
    thread.moveCount > 0
  );
}

/**
 * A chat's details, as Auni's card: what its take holds, a row each with its logo and value;
 * what Auto has left, as a meter; what it watches; Auni's notes; its moves. Ask first, the way
 * every chat starts, says nothing here: the box's own chip says it and changes it.
 */
export function ThreadInspectorPane({ threadId }: { readonly threadId: Thread["id"] }) {
  const { threads } = useThreads();
  const thread = threads.find(({ id }) => id === threadId);
  if (!thread) return <PaneLoading />;
  return <TakeDetails key={thread.id} thread={thread} />;
}

function TakeDetails({ thread }: { readonly thread: Thread }) {
  const state = useThreadState(thread.id);
  const holdings = state.data?.holdings ?? [];
  const auto = thread.actMode === "within_limits";
  return (
    <div className="flex flex-col p-3">
      {holdings.length > 0 ? (
        <section aria-label="Holdings" className="flex flex-col pb-2">
          <PaneHoldings holdings={holdings} />
        </section>
      ) : null}
      <section aria-label="This take" className="flex flex-col">
        {auto ? <AutoLeft thread={thread} state={state.data} /> : null}
        <PaneWatches threadId={thread.id} />
        <PaneNotes notes={thread.notes} />
        <PaneRecord thread={thread} />
      </section>
      <Sleeps thread={thread} />
    </div>
  );
}

/**
 * What Auto may still spend without asking, shown as what's left of it: the dollars, and an ink
 * meter under its name, a third full for a third left. Changed from the box's own chip.
 *
 *   (z)  Auto                 $1,300
 *        [=====-------------]  of $4,000
 */
function AutoLeft({
  thread,
  state,
}: {
  readonly thread: Thread;
  readonly state: ThreadState | undefined;
}) {
  const budget = Number(state?.budgetUsd ?? thread.budgetUsd);
  // What's left only once the state read says; the whole budget would claim none of it spent.
  const left = state ? Number(state.freeBudgetUsd) : null;
  const share = left !== null && budget > 0 ? Math.max(0, Math.min(1, left / budget)) : 0;
  return (
    <div className={DETAIL_ROW} role="group" aria-label={autoLabel(state)}>
      <RowMark>
        <SpendingIcon auto />
      </RowMark>
      <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-medium">Auto</span>
          {left !== null ? (
            <span className="font-medium tabular-nums">{formatUsd(String(left))}</span>
          ) : null}
        </span>
        <span className="flex items-center gap-2">
          <span className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-hairline">
            <span
              className="absolute inset-y-0 start-0 rounded-full bg-ink"
              style={{ width: `${share * 100}%` }}
            />
          </span>
          <span className="flex-none text-caption text-ink-2 tabular-nums">
            of {formatUsd(String(budget))}
          </span>
        </span>
      </span>
    </div>
  );
}

/**
 * That Auto and watches stop while a computer that sleeps does, saying which: one quiet line,
 * only when it applies, the whole of it opening where to keep it running.
 */
function Sleeps({ thread }: { readonly thread: Thread }) {
  const me = useMe();
  const { openSettings } = useAppDialogs();
  const auto = thread.actMode === "within_limits";
  const watches = thread.watchCount > 0;
  if (me.reach.staysOn.stays || !(auto || watches)) return null;
  const what = auto && watches ? "Auto and watches pause" : auto ? "Auto pauses" : "Watches pause";
  return (
    <button
      type="button"
      onClick={() => openSettings("machine")}
      className={cn(DETAIL_ROW, "text-caption text-ink-2 hover:bg-hover focus-ring-inset max-md:text-ui")}
    >
      <RowMark>
        <Laptop />
      </RowMark>
      <span className="min-w-0 flex-1">
        {what} while {me.reach.machine} sleeps
      </span>
    </button>
  );
}

function PaneLoading() {
  return (
    <div className="flex flex-col gap-2 p-5">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-52" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}
