// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ThreadDetailsCard.tsx and ThreadDetailsPanel.tsx, commit 50a1a636): the details card's
// frame, rebuilt on a take. MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import { Laptop } from "lucide-react";
import { toast } from "sonner";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { AutonomyPicker, SpendingIcon } from "@/components/app/autonomy-picker";
import { useChangeThread, useThreads } from "@/components/app/use-threads";
import { useMe } from "@/components/personalization/use-me";
import { useThreadState } from "@/components/portfolio/use-portfolio";
import { Skeleton } from "@/components/ui/skeleton";
import type { Thread, ThreadState } from "@/lib/data/views";
import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

import { PaneHoldings } from "./pane-holdings";
import {
  DetailsSection,
  FoldRow,
  MORE_CLASS_NAME,
  PaneNotes,
  PaneRecord,
  PaneWatches,
} from "./pane-sections";

/**
 * A chat's details, T3's details card: what its take holds, a row each, then what it may spend
 * on its own, what it watches, Auni's notes, and its moves. Each row opens in place; nothing is
 * said until it's asked for, as the header already says what the take is worth.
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
  return (
    <>
      {holdings.length > 0 ? (
        <DetailsSection label="Holdings">
          <PaneHoldings holdings={holdings} />
        </DetailsSection>
      ) : null}
      <DetailsSection label="This take">
        <AutoRow thread={thread} state={state.data} />
        <PaneWatches threadId={thread.id} />
        <PaneNotes notes={thread.notes} />
        <PaneRecord thread={thread} />
      </DetailsSection>
    </>
  );
}

/**
 * What the chat may spend without asking. Auto shows what its budget has left, drawn as a bar
 * rather than said; Ask first shows nothing. Opened: the switch between them, the budget, and
 * that watches and Auto stop while a computer that sleeps does.
 */
function AutoRow({
  thread,
  state,
}: {
  readonly thread: Thread;
  readonly state: ThreadState | undefined;
}) {
  const changeThread = useChangeThread();
  const me = useMe();
  const { openSettings } = useAppDialogs();
  const auto = thread.actMode === "within_limits";
  const budget = Number(state?.budgetUsd ?? thread.budgetUsd);
  const sleeps = !me.reach.staysOn.stays && (auto || thread.watchCount > 0);

  return (
    <FoldRow
      icon={<SpendingIcon auto={auto} />}
      label={auto ? "Auto" : "Ask first"}
      // What's left only once the state read says; the whole budget would claim none spent.
      end={auto && state ? <BudgetLeft left={Number(state.freeBudgetUsd)} budget={budget} /> : null}
    >
      <div className={cn(MORE_CLASS_NAME, "flex flex-col items-start gap-2")}>
        <AutonomyPicker
          actMode={thread.actMode}
          budgetUsd={thread.budgetUsd}
          freeBudgetUsd={state?.freeBudgetUsd ?? null}
          threadTitle={thread.title}
          // The card sits at the chat's top, so its menu opens down into the room below.
          side="bottom"
          onChange={(next) =>
            void changeThread(thread.id, next).catch(() =>
              toast.error(
                "Couldn't save your spending setting. Your current setting is unchanged. Try again.",
              ),
            )
          }
        />
        <p>
          {auto
            ? `Buys and sells within ${formatUsd(String(budget))} without asking. Perps, bridges and withdrawals still ask.`
            : "Every move waits for your tap."}
        </p>
        {sleeps ? (
          <p className="flex items-start gap-1.5">
            <Laptop aria-hidden className="mt-0.5 size-3.5 flex-none" />
            <span>
              {auto && thread.watchCount > 0
                ? "Auto and watches pause"
                : auto
                  ? "Auto pauses"
                  : "Watches pause"}{" "}
              while {me.reach.machine} sleeps.{" "}
              <button
                type="button"
                onClick={() => openSettings("machine")}
                className="auni-text-link font-medium"
              >
                Keep running 24/7
              </button>
            </span>
          </p>
        ) : null}
      </div>
    </FoldRow>
  );
}

/**
 * Auto's budget as what's left of it: the dollars, and an ink bar a third full for a third left.
 * The words for anyone who can't see the bar.
 */
export function BudgetLeft({ left, budget }: { readonly left: number; readonly budget: number }) {
  const share = budget > 0 ? Math.max(0, Math.min(1, left / budget)) : 0;
  return (
    <>
      <span className="text-ink">{formatUsd(String(left))}</span>
      <span className="sr-only"> of {formatUsd(String(budget))} left</span>
      <span
        aria-hidden
        className="relative h-1 w-8 flex-none overflow-hidden rounded-full bg-ink/12"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-ink"
          style={{ width: `${share * 100}%` }}
        />
      </span>
    </>
  );
}

function PaneLoading() {
  return (
    <div className="flex flex-col gap-2 p-3">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-52" />
      <Skeleton className="h-4 w-32" />
    </div>
  );
}
