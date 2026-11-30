"use client";

import {
  filledUsd,
  type ActionCardWire,
  type ActionPlanCardWire,
  type AskCardWire,
} from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Clock3, X, Zap } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import type { AskAgentHandler } from "@/components/cards/ask-agent";
import { Button } from "@/components/ui/button";
import { actionKey, retryAction, RUNNING_POLL_MS, useLiveAction } from "@/lib/data/actions";
import { getProposal } from "@/lib/data/proposals";
import { cn } from "@/lib/utils";

import { withFilled } from "../money/action-card-content";
import { FailedActions, MoveList } from "../money/move-list";
import { failureOf, moveRows, planLeg, STAYED } from "../money/move-rows";
import { withLive } from "../money/plan-legs";
import { useFailed, useProposalFailed } from "../money/use-failed";
import { useDockRow } from "./dock-board";
import { Marks } from "./move-sheet";
import { planStanding, rowOf, standingOf, type RowSpec, type Standing } from "./settle";
import { sheetOf, type SheetModel } from "./sheet-model";

/**
 * A money card in the thread, once it has answered (direction.md 3): one row, its receipt.
 * While it waits on the owner it is the dock's, and the thread draws nothing for it; once
 * folded, it reads as T3 reads a finished step:
 *
 *   ✓ (N) Bought Nvidia                        $1,500
 *   ◌ (N) Buy Nvidia   Arriving                $1,500
 *     (N) Buy Nvidia   Declined
 *
 * Its details are one tap away: what it filled, or why it didn't go and what can help.
 */
export function MoveReceipt({
  card,
  onAskAgent,
}: {
  readonly card: ActionCardWire | ActionPlanCardWire | AskCardWire;
  readonly onAskAgent?: AskAgentHandler | undefined;
}) {
  if (card.kind === "action_plan") return <PlanReceipt card={card} onAskAgent={onAskAgent} />;
  return <ActionReceipt card={card} onAskAgent={onAskAgent} />;
}

/** One move or one ask, read live. */
function ActionReceipt({
  card,
  onAskAgent,
}: {
  readonly card: ActionCardWire | AskCardWire;
  readonly onAskAgent: AskAgentHandler | undefined;
}) {
  const dock = useDockRow(card.id);
  const live = useLiveAction(card.actionReference);
  const action = live.data;
  // Core can't be asked now: it reads as its card said, so it isn't lost from the thread.
  const standing: Standing | null = action
    ? standingOf(action)
    : live.isError
      ? standingOf({
          status: card.status,
          phase: null,
          error: card.kind === "action" ? card.error : null,
          failureKind: null,
          retryable: false,
        })
      : null;
  // Once it fills, it says what it really moved rather than what the card priced.
  const shown = card.kind === "action" && action ? withFilled(card, filledUsd(action.run)) : card;
  const model = sheetOf(shown);
  const held = action?.status === "running" && action.phase === "needs_owner";
  const failed = useFailed(
    action && (action.status === "failed" || held)
      ? [{ key: card.actionReference, failure: failureOf({ ...action, held }, STAYED) }]
      : [],
    actionKey(card.actionReference),
    () => retryAction(card.actionReference, action?.attempts ?? 1),
    onAskAgent,
  );
  if (!standing || dock.held) return null;
  // Waiting with a dock around: the dock has it.
  if (standing.kind === "waiting" && dock.inDock) return null;
  const spec = rowOf(model, standing, auto(card));
  const step = failed.steps.get(card.actionReference);
  const filled = action?.run.filled;
  const detail =
    standing.kind === "landed" && card.kind === "action"
      ? (filled ?? card.card.receipt.detail)
      : null;
  const onAct = failed.act({
    key: card.actionReference,
    label: model.asked,
    reason: step?.reason ?? "",
  });
  return (
    <ReceiptRow
      id={card.id}
      rowRef={dock.ref}
      landing={dock.landing}
      model={model}
      spec={spec}
      act={
        spec.action === "check"
          ? {
              label: "Check again",
              busy: failed.busy === "check",
              onClick: () => onAct("check"),
            }
          : null
      }
      more={
        step ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-caption text-pretty text-muted-foreground">
              {failed.problem ?? step.reason}
            </p>
            <FailedActions
              actions={step.actions.filter((action) => spec.action !== action)}
              busy={failed.busy}
              onAct={onAct}
            />
          </div>
        ) : detail ? (
          <p className="text-caption text-muted-foreground">{detail}</p>
        ) : null
      }
    />
  );
}

/** A plan's legs, read live, as one row that opens to each. */
function PlanReceipt({
  card,
  onAskAgent,
}: {
  readonly card: ActionPlanCardWire;
  readonly onAskAgent: AskAgentHandler | undefined;
}) {
  const dock = useDockRow(card.id);
  const queryKey = ["proposal", card.proposalId];
  const live = useQuery({
    queryKey,
    queryFn: ({ signal }) => getProposal(card.proposalId, signal),
    refetchInterval: (query) =>
      query.state.data?.legs.some((leg) => leg.status === "running" && !leg.held)
        ? RUNNING_POLL_MS
        : false,
  });
  const model = sheetOf(card);
  const legs = card.legs.map((leg) => withLive(planLeg(leg), live.data?.legs));
  const moves = card.moves.map((move) => withLive(move, live.data?.legs));
  const rows = moveRows(moves, legs);
  const failed = useProposalFailed(card.proposalId, queryKey, live.data, rows, onAskAgent);
  if ((!live.data && !live.isError) || dock.held) return null;
  const standing = planStanding(
    card.legs.map((leg, index) => ({
      ...legs[index]!,
      name: model.legs[index]?.name ?? leg.summary,
    })),
    model,
  );
  if (standing.kind === "waiting" && dock.inDock) return null;
  const spec = rowOf(
    model,
    standing,
    card.legs.every((leg) => leg.status !== "awaiting_permission"),
  );
  const settled = standing.kind !== "waiting" && standing.kind !== "sending";
  return (
    <ReceiptRow
      id={card.id}
      rowRef={dock.ref}
      landing={dock.landing}
      model={model}
      spec={spec}
      more={
        standing.kind === "gone" ? null : <MoveList rows={rows} failed={settled ? failed : null} />
      }
    />
  );
}

/** Whether core ran this without asking, within its take's Auto budget: no sheet ever showed. */
function auto(card: ActionCardWire | AskCardWire): boolean {
  return card.kind === "action" && card.status !== "awaiting_permission";
}

/** The row itself: what it is, where it stands, its amount, and what opens under it. */
function ReceiptRow({
  act = null,
  id,
  landing,
  model,
  more,
  rowRef,
  spec,
}: {
  /** The one thing to do from the row itself: a held move's Check again. */
  readonly act?: {
    readonly label: string;
    readonly busy: boolean;
    readonly onClick: () => void;
  } | null;
  readonly id: string;
  /** Folding in: drawn unseen until the amount lands on it. */
  readonly landing: boolean;
  readonly model: SheetModel;
  readonly more: ReactNode;
  readonly rowRef: (element: HTMLElement | null) => void;
  readonly spec: RowSpec;
}) {
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const opens = more !== null;
  const words = (
    <>
      <RowIcon icon={spec.icon} />
      <span className={cn("flex", spec.muted && "opacity-55 grayscale")}>
        <Marks marks={model.marks} size={18} />
      </span>
      <span className="min-w-0 truncate">{spec.title}</span>
      {spec.auto ? (
        <span title="Auto" className="flex flex-none text-muted-foreground">
          <Zap aria-hidden className="size-3.5" />
          <span className="sr-only">Auto</span>
        </span>
      ) : null}
      {spec.status ? (
        <span className="flex-none whitespace-nowrap text-muted-foreground">{spec.status}</span>
      ) : null}
      <span className="ms-auto flex flex-none items-center gap-2.5">
        {spec.amount ? (
          <span
            data-part="amount"
            className={cn("font-semibold tabular-nums", landing && "invisible")}
          >
            {spec.amount}
          </span>
        ) : null}
        {opens ? (
          <ChevronRight
            aria-hidden
            className={cn(
              "size-3.5 text-muted-foreground transition-transform duration-150",
              open && "rotate-90",
            )}
          />
        ) : null}
      </span>
    </>
  );
  const line = cn(
    "flex min-h-8 w-full min-w-0 items-center gap-2 rounded-control px-1 text-reading text-ink",
    spec.muted && "text-muted-foreground",
  );
  return (
    <div ref={rowRef} data-receipt={id} className={cn("my-1 min-w-0", landing && "opacity-0")}>
      <div className="flex min-w-0 items-center gap-2">
        {opens ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={moreId}
            onClick={() => setOpen(!open)}
            className={cn(line, "text-left hover:bg-accent focus-ring-inset")}
          >
            {words}
          </button>
        ) : (
          <div className={line}>{words}</div>
        )}
        {act ? (
          <Button
            size="xs"
            variant="secondary"
            pill
            disabled={act.busy}
            onClick={act.onClick}
            data-check-status=""
            className="flex-none"
          >
            {act.busy ? "Checking" : act.label}
          </Button>
        ) : null}
      </div>
      {open && more ? (
        <div id={moreId} className="mt-1 mb-2 ps-7 pe-1">
          {more}
        </div>
      ) : null}
    </div>
  );
}

function RowIcon({ icon }: { readonly icon: RowSpec["icon"] }) {
  if (icon === "none") return null;
  if (icon === "check")
    return <Check aria-hidden className="size-4 flex-none text-success" strokeWidth={2.4} />;
  if (icon === "cross")
    return <X aria-hidden className="size-4 flex-none text-negative" strokeWidth={2.4} />;
  if (icon === "clock")
    return <Clock3 aria-hidden className="size-4 flex-none text-muted-foreground" />;
  return (
    <svg
      aria-hidden
      viewBox="0 0 18 18"
      className="auni-dock-spin size-4 flex-none text-muted-foreground"
      data-spinning=""
    >
      <circle
        cx="9"
        cy="9"
        r="6.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity=".25"
        strokeWidth="2"
      />
      <path
        d="M9 2.5a6.5 6.5 0 0 1 6.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
