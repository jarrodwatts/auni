"use client";

import { SpendingIcon } from "@/components/app/autonomy-picker";
import { ChatModel, ChatSpending } from "@/components/app/composer-controls";
import { useThreads } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Skeleton } from "@/components/ui/skeleton";
import type { Thread, ThreadState } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";

import { PaneHoldings, PaneWorth } from "./pane-holdings";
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
 * A chat's details: what its take is worth, as its one figure in Halo money (each holding a row
 * under it when there are several); what Auto has left, as a meter; what it watches; Auni's
 * notes; its moves. At its foot, by the box, how the chat runs, as rows of the same column: what
 * it may spend (on Ask first: Auto is the box's own chip), then, quieter, which AI answers here.
 *
 *   (B) BTC 3x long
 *   $573.34              <- 44/300, cents half size
 *   -4.6%                <- 14/20, 60% ink, tight under it
 *   (/) Bitcoin falls below $90,000   >
 *   (h) 6 moves                       v
 *
 *   (hand) Ask first                  >
 *   (b) AI                     Opus   v   <- quiet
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
    <div className="flex flex-1 flex-col p-3">
      {holdings.length > 0 ? (
        <section aria-label="Holdings" className="flex flex-col pb-3">
          <PaneWorth holdings={holdings} />
          {holdings.length > 1 ? <PaneHoldings holdings={holdings} /> : null}
        </section>
      ) : null}
      <section aria-label="This take" className="flex flex-col">
        {auto ? <AutoLeft thread={thread} state={state.data} /> : null}
        <PaneWatches threadId={thread.id} />
        <PaneNotes notes={thread.notes} />
        <PaneRecord thread={thread} />
      </section>
      {/* How the chat runs, at the foot, by the box: rows of the same column. */}
      <section aria-label="How this chat runs" className="mt-auto flex flex-col pt-3">
        {auto || thread.archived ? null : <ChatSpending threadId={thread.id} side="top" />}
        <ChatModel threadId={thread.id} />
      </section>
    </div>
  );
}

/**
 * What Auto may still spend without asking: what's left, over an ink meter of what it has spent,
 * as the box's chip rings its bolt and Spending's sheet draws its bar. Changed from the box's own
 * chip.
 *
 *   (z)  Auto             $1,300 left
 *        [===========------]  of $4,000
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
  const spent = left !== null && budget > 0 ? Math.max(0, Math.min(1, 1 - left / budget)) : 0;
  return (
    // Steps out while Spending's sheet, the same budget, is open (composer.css).
    <div data-auto-left="" className={DETAIL_ROW} role="group" aria-label={autoLabel(state)}>
      <RowMark>
        <SpendingIcon auto />
      </RowMark>
      <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-medium">Auto</span>
          {left !== null ? (
            <span className="font-medium tabular-nums">{formatUsd(String(left))} left</span>
          ) : null}
        </span>
        <span className="flex items-center gap-2">
          <span className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-hairline">
            <span
              className="absolute inset-y-0 start-0 rounded-full bg-ink"
              style={{ width: `${spent * 100}%` }}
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

function PaneLoading() {
  return (
    <div className="flex flex-col gap-2 p-5">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-52" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}
