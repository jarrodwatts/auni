"use client";

import type { ThreadId } from "@auni/shared";

import { useActivity } from "@/components/activity/use-activity";
import { useThread } from "@/components/app/use-threads";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Skeleton } from "@/components/ui/skeleton";
import { liveWatches, useWatches } from "@/components/watching/use-watches";
import type { Thread } from "@/lib/data/views";

import { PaneHoldings, PaneWorth } from "./pane-holdings";
import { PaneNotes, PaneRecord, PaneWatches } from "./pane-sections";

/**
 * A chat's details: what its take is, and nothing of how the chat runs. What its take is worth,
 * as its one figure in Halo money (each holding a row under it when there are several); what it
 * watches; Auni's notes; its moves, rows of one column at one rhythm. What the chat may spend and
 * which AI answers are the box's two chips, as in a new take's box: each setting has one home
 * (composer-controls.tsx).
 *
 *   (B) BTC 3x long
 *   $573.34              <- 44/300, cents half size
 *   -4.6% today          <- 14/20, 60% ink, tight under it
 *   (o) Bitcoin falls below $90,000   >
 *   (h) 6 moves                       v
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
    </div>
  );
}

/**
 * Whether a chat's take has anything for its details to show: something held, a watch, Auni's
 * notes or a move. A chat with none has no details to open, never an empty card; one whose parts
 * are still being read has none yet, so its toggle comes once there is something under it.
 */
export function useHasDetails(threadId: ThreadId, thread: Thread | undefined): boolean {
  const holdings = useThreadState(thread ? threadId : undefined).data?.holdings;
  const watches = useWatches({ threadId }).data;
  const moves = useActivity(threadId).data?.items;
  if (!thread) return false;
  return Boolean(
    thread.notes ||
    (holdings && holdings.length > 0) ||
    (watches && liveWatches(watches).length > 0) ||
    (moves && moves.length > 0),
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
