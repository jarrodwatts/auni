"use client";

import { SpendingChoices, SpendingIcon, spendingLabel } from "@/components/app/autonomy-picker";
import { ChatModel, useChatSpending } from "@/components/app/composer-controls";
import { useThread } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Skeleton } from "@/components/ui/skeleton";
import type { Thread, ThreadState } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";

import { PaneHoldings, PaneWorth } from "./pane-holdings";
import { FoldRow, PaneNotes, PaneRecord, PaneWatches } from "./pane-sections";

/**
 * What Auto has left, in words, once the chat's state says. Until then, or if that read fails,
 * nothing: the whole budget in its place would say nothing of it was spent.
 */
export function autoLeft(state: ThreadState | undefined): string | null {
  return state ? `${formatUsd(state.freeBudgetUsd)} left` : null;
}

/**
 * A chat's details: what its take is worth, as its one figure in Halo money (each holding a row
 * under it when there are several); what it watches; Auni's notes; its moves; then, a step
 * apart, how the chat runs, rows like the rest: what it may spend on its own, and which AI
 * answers here. Each folds open to the same choices the box's chips open (SpendingChoices,
 * ModelChoices), so the agent's "from this take's details" is always true.
 *
 *   (B) BTC 3x long
 *   $573.34              <- 44/300, cents half size
 *   -4.6% today          <- 14/20, 60% ink, tight under it
 *   (/) Bitcoin falls below $90,000   >
 *   (h) 6 moves                       v
 *
 *   (z) Auto            $1,300 left   v     <- or (hand) Ask first   v
 *   (b) AI                     Opus   v
 */
export function ThreadInspectorPane({ threadId }: { readonly threadId: Thread["id"] }) {
  const thread = useThread(threadId);
  if (!thread) return <PaneLoading />;
  return <TakeDetails key={thread.id} thread={thread} />;
}

function TakeDetails({ thread }: { readonly thread: Thread }) {
  const state = useThreadState(thread.id);
  const holdings = state.data?.holdings ?? [];
  return (
    <div className="flex flex-col p-3">
      {holdings.length > 0 ? (
        <section aria-label="Holdings" className="flex flex-col pb-3">
          <PaneWorth holdings={holdings} />
          {holdings.length > 1 ? <PaneHoldings holdings={holdings} /> : null}
        </section>
      ) : null}
      <section aria-label="This take" className="flex flex-col">
        <PaneWatches threadId={thread.id} />
        <PaneNotes notes={thread.notes} />
        <PaneRecord thread={thread} />
      </section>
      {/* How the chat runs, a step apart from what the take is: rows of the same column. */}
      <section aria-label="How this chat runs" className="flex flex-col pt-3">
        {thread.archived ? null : <SpendingRow thread={thread} state={state.data} />}
        <ChatModel threadId={thread.id} />
      </section>
    </div>
  );
}

/**
 * What the chat may spend on its own, as a row: its mark and its word, and on Auto what is left
 * at its end. Open, the same choices as the box's chip, on the card itself. The figure steps out
 * while the box's own sheet is open, which says it (composer.css).
 */
function SpendingRow({
  thread,
  state,
}: {
  readonly thread: Thread;
  readonly state: ThreadState | undefined;
}) {
  const spending = useChatSpending(thread.id);
  if (!spending) return null;
  const auto = spending.actMode === "within_limits";
  const left = auto ? autoLeft(state) : null;
  return (
    <FoldRow
      mark={<SpendingIcon auto={auto} />}
      label={spendingLabel(spending)}
      end={left === null ? undefined : <span data-auto-left="">{left}</span>}
    >
      <div className={auto ? "px-3" : "px-3 pb-3"}>
        <SpendingChoices {...spending} />
      </div>
    </FoldRow>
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
