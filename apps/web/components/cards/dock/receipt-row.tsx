"use client";

import {
  appListing,
  filledUsd,
  SOLANA_BRING_FIELD,
  type ActionCardWire,
  type ActionPlanCardWire,
  type AskCardWire,
} from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import { useAppWishes } from "@/components/cards/app-wishes";
import type { AskAgentHandler } from "@/components/cards/ask-agent";
import { LogoImage } from "@/components/brand/marks";
import { FeedbackOffer } from "@/components/cards/feedback-card";
import { Button } from "@/components/ui/button";
import { splitCents } from "@/components/ui/money";
import { actionKey, retryAction, RUNNING_POLL_MS, useLiveAction } from "@/lib/data/actions";
import { getProposal } from "@/lib/data/proposals";
import { cn } from "@/lib/utils";

import { withFilled } from "../money/action-card-content";
import { reportable } from "../money/failed-step";
import { FailedActions, MoveList } from "../money/move-list";
import { failureOf, moveRows, planLeg, STAYED } from "../money/move-rows";
import { withLive } from "../money/plan-legs";
import { useFailed, useProposalFailed } from "../money/use-failed";
import { useDockRow } from "./dock-board";
import { SheetMarkFace } from "./move-sheet";
import { liveMove, planStanding, rowOf, standingOf, type RowSpec, type Standing } from "./settle";
import { captionOf, marketName, sheetOf, type SheetMark, type SheetModel } from "./sheet-model";

/**
 * A money card in the thread, once it has answered (direction.md 3): its receipt. While it waits
 * on the owner it is the dock's, and the thread draws nothing for it; once folded, it is the
 * sheet in miniature, a wash stub with its logos, its past tense and its amount:
 *
 *   (N) Bought Nvidia                     $1,500
 *   (N) Buy Nvidia / Arriving             $1,500
 *   (N) Didn't buy Nvidia / Declined                (nothing moved: no figure)
 *   (E) Set ETH take-profit at $3,050               (a price: no money moved)
 *   (B) Closed 50% of BTC long       $529.40 back   (a close's money, never its gain)
 *   (K) Staked with Kintsu                 40 MON   (a coin moved, as the owner asked it)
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
  const { openSettings, openReport } = useAppDialogs();
  // A move through an app Auni has none for holds the offer to ask for one (app-wishes.ts).
  const wishes = useAppWishes(card.kind === "action" ? (card.card.logo?.name ?? null) : null);
  const action = live.data;
  // Core can't be asked now: it reads as its card said, so it isn't lost from the thread.
  const standing: Standing | null = action
    ? standingOf(liveMove(action))
    : live.isError
      ? standingOf({
          status: card.status,
          phase: null,
          error: card.kind === "action" ? card.error : null,
          failureKind: null,
          retryable: false,
          closed: false,
        })
      : null;
  // Once it fills, it says what it really moved rather than what the card priced.
  const shown = card.kind === "action" && action ? withFilled(card, filledUsd(action.run)) : card;
  const priced = sheetOf(shown);
  const model = named(card, priced);
  const held = action?.status === "running" && action.phase === "needs_owner";
  // One the owner closed is over: what it can't confirm is said, with nothing more to do.
  const closed = standing?.kind === "closed";
  const failed = useFailed(
    action && !closed && (action.status === "failed" || held)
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
  // Written up for Auni's maintainers, which the owner posts themselves: only a failure that may
  // be Auni's fault or an app's.
  const report = action?.status === "failed" && !closed && reportable(action.failureKind);
  const filled = action?.run.filled;
  // Closed, core's own words say what is known of it: that its money moved, or not even that.
  const detail =
    standing.kind === "landed" && card.kind === "action"
      ? (filled ?? card.card.receipt.detail)
      : closed
        ? action?.error
        : null;
  // A coin it moved stands in its column; what that was worth then is here.
  const worth =
    standing.kind === "landed" && card.kind === "action" && coinMoved(card) && priced.hero.money
      ? `Worth ${priced.hero.value} at the time`
      : null;
  // A key brought into the wallet isn't in the backup the owner saved before it.
  const backUp =
    standing.kind === "landed" && card.kind === "ask" && card.field === SOLANA_BRING_FIELD;
  const onAct = failed.act({
    key: card.actionReference,
    label: model.asked,
    reason: step?.reason ?? "",
  });
  // Dismissing a held move asks once, in its own line: Keep checking, or Dismiss.
  const confirming = spec.action === "check" && step?.actions.includes("keep") === true;
  return (
    <ReceiptRow
      id={card.id}
      rowRef={dock.ref}
      landing={dock.landing}
      model={model}
      spec={confirming ? { ...spec, status: "Stop checking on it?" } : spec}
      back={spec.amount !== null && card.kind === "action" && cameBack(card)}
      act={
        confirming
          ? {
              label: "Dismiss",
              doing: "Dismissing",
              busy: failed.busy === "close",
              onClick: () => onAct("close"),
              other: { label: "Keep checking", onClick: () => onAct("keep") },
            }
          : spec.action === "check"
            ? {
                label: "Check again",
                doing: "Checking",
                busy: failed.busy === "check",
                onClick: () => onAct("check"),
                checks: true,
                other: { label: "Dismiss", onClick: () => onAct("close") },
              }
            : backUp
              ? { label: "Back up", onClick: () => openSettings("wallet") }
              : null
      }
      more={
        step ? (
          <div className="flex flex-col gap-2.5">
            <p className="text-ui text-pretty text-ink-2">{failed.problem ?? step.reason}</p>
            <div className="flex flex-wrap items-center gap-2">
              <FailedActions
                // A held move's Check again and Dismiss are on its row already.
                actions={step.actions.filter(
                  (action) =>
                    spec.action !== action &&
                    !(spec.action === "check" && (action === "close" || action === "keep")),
                )}
                busy={failed.busy}
                onAct={onAct}
                lead={spec.action === null}
              />
              {report ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openReport({ action: card.actionReference })}
                >
                  Report a problem
                </Button>
              ) : null}
            </div>
          </div>
        ) : detail || worth || wishes.length > 0 ? (
          <div className="flex flex-col gap-2">
            {worth || detail ? (
              <div className="flex flex-col text-ui text-pretty text-ink-2">
                {worth ? <p className="tabular-nums">{worth}</p> : null}
                {detail ? <p>{detail}</p> : null}
              </div>
            ) : null}
            {wishes.map((wish) => (
              <FeedbackOffer key={wish.id} card={wish} inside />
            ))}
          </div>
        ) : backUp ? (
          <p className="text-ui text-ink-2">Your last backup doesn&apos;t have this key.</p>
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
  // Once a leg fills, it says what it really moved rather than what the card priced.
  const model = named(
    card,
    sheetOf({ ...card, legs: card.legs.map((leg) => withLive(leg, live.data?.legs)) }),
  );
  const legs = card.legs.map((leg) => withLive(planLeg(leg), live.data?.legs));
  const moves = card.moves.map((move) => withLive(move, live.data?.legs));
  const rows = moveRows(moves, legs);
  const failed = useProposalFailed(card.proposalId, queryKey, live.data, rows, onAskAgent);
  if ((!live.data && !live.isError) || dock.held) return null;
  const standing = planStanding(
    card.legs.map((leg, index) => ({
      ...legs[index]!,
      name: model.legs[index]?.name ?? leg.summary,
      key: leg.actionReference,
    })),
    model,
    moves,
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

/**
 * A move as its receipt names it, which has the room a sheet's caption doesn't: a bet by its
 * whole market, set in quotes so its verb reads as the verb ('Sell "Fed cut rates in December"',
 * where the sheet cuts it to "Sell Fed cut…, Yes"), and a plan of one move by that move's own
 * words ("Opened 3x BTC long"). Cash carried between the owner's own places (a venue's cash
 * brought home, a withdrawal) ends in the amount the owner allowed to move, as its sheet did,
 * though its card's receipt names none because a fee takes a little on the way; what landed is
 * in its details. A coin moved as itself ends in that coin (coinMoved).
 */
function named(
  card: ActionCardWire | ActionPlanCardWire | AskCardWire,
  model: SheetModel,
): SheetModel {
  if (card.kind === "action_plan") {
    const only = card.legs.length === 1 ? card.legs[0] : undefined;
    if (!only) return model;
    return {
      ...model,
      asked: captionOf(only.card.title),
      receipt: { ...model.receipt, title: only.card.receipt.title },
    };
  }
  if (card.kind !== "action") return model;
  const { pick, title } = card.card;
  const coin = coinMoved(card);
  if (coin) return { ...model, receipt: coin };
  if (!pick)
    return card.flow === "move" && model.hero.money && model.receipt.amount === null
      ? { ...model, receipt: { ...model.receipt, amount: model.hero.value } }
      : model;
  // The side it took ("Yes") is in its details and the take's holdings: at rest, the market alone
  // keeps a receipt to one line on a phone.
  const market = `\u201c${marketName(pick.name)}\u201d`;
  const verb = captionOf(title).split(" ")[0] ?? "";
  return {
    ...model,
    asked: `${verb} ${market}`,
    receipt: { ...model.receipt, title: `${pick.verbs?.done ?? model.done} ${market}` },
  };
}

/**
 * What a move moved when that was a coin, not dollars, and its receipt names it: a stake of 40
 * MON ends in "40 MON", as the owner asked it, and its words no longer say it ("Staked with
 * Kintsu"); what that was worth is one tap away. Null for a move of dollars or a dollar coin,
 * whose column is dollars, and for one whose receipt doesn't name what it sent.
 */
function coinMoved(card: ActionCardWire): SheetModel["receipt"] | null {
  const sent = card.card.figures.find((figure) => figure.role === "pays")?.value;
  const coin = sent && /^[\d.,]+ ([A-Za-z][\w.]*)$/u.exec(sent)?.[1];
  const { title, amount } = card.card.receipt;
  if (!sent || !coin || /^usd/iu.test(coin) || amount !== "spent" || !title.includes(` ${sent}`))
    return null;
  return { title: title.replace(` ${sent}`, ""), amount: sent };
}

/**
 * Whether a move's money came back from a position: one whose sheet showed what it had gained
 * or lost (a close), so its figure says "back" after it and is never read as that gain.
 */
function cameBack(card: ActionCardWire): boolean {
  return card.flow === "back" && card.card.figures.some((figure) => figure.tone !== undefined);
}

/** A move's receipt: its marks, greyed once it ended without moving anything. */
function ReceiptRow({
  model,
  spec,
  ...row
}: Omit<QuietRowProps, "mark" | "title" | "status" | "amount" | "ended" | "muted" | "auto"> & {
  readonly model: SheetModel;
  readonly spec: RowSpec;
}) {
  // A change to Auni that took (a routine, Auto, a key) is a thing it keeps, not money that
  // moved: as wide as its name and a step smaller, as a watch is, never a ledger line with no
  // amount.
  const fitted =
    model.kind === "ask" && spec.amount === null && spec.status === null && !spec.ended;
  return (
    <QuietRow
      {...row}
      mark={
        <ReceiptMarks
          marks={model.marks}
          muted={spec.muted}
          size={spec.ended || fitted ? HISTORY_MARK : MARK}
        />
      }
      title={spec.title}
      status={spec.status}
      amount={spec.amount}
      ended={spec.ended}
      muted={spec.muted}
      auto={spec.auto}
      fitted={fitted}
    />
  );
}

/**
 * What a move is about, as its sheet showed it: one logo, or a plan's overlapping, each after
 * the first cut from the one before it by a ring of the stub's own wash, so two logos never run
 * into each other. Each is positioned, so a ring is drawn over the logo it overlaps.
 */
function ReceiptMarks({
  marks,
  muted,
  size,
}: {
  readonly marks: readonly SheetMark[];
  readonly muted: boolean;
  readonly size: number;
}) {
  return (
    <span aria-hidden className={cn("flex flex-none", muted && "opacity-55 grayscale")}>
      {marks.map((mark, index) => (
        <span
          key={index}
          className={cn("relative flex rounded-full", index > 0 && "-ms-2.5 ring-2 ring-wash")}
        >
          <ReceiptMark mark={mark} size={size} />
        </span>
      ))}
    </span>
  );
}

/**
 * One mark, round, as every logo in the thread is: an app's own logo on the plate every logo
 * sits on, not the tinted tile its sheet draws, which stood out as the one square in a column of
 * rounds.
 */
function ReceiptMark({ mark, size }: { readonly mark: SheetMark; readonly size: number }) {
  const app =
    mark.kind === "app" ? mark.app : mark.kind === "integration" ? mark.integration : null;
  const listing = app ? appListing(app) : undefined;
  const face = <SheetMarkFace mark={mark} size={size} />;
  return listing?.logo && !listing.glyph ? (
    <LogoImage fallback={face} size={size} src={listing.logo} />
  ) : (
    face
  );
}

/**
 * A receipt's mark: a logo read at a glance that never outweighs the words beside it, as the
 * sheet it folded from drew its split's (a pair at 28px led the row, move-sheet-2 r2).
 */
const MARK = 20;
/** A line of history's mark (one the owner dismissed): a step down, as its words are. */
const HISTORY_MARK = 16;

interface QuietRowProps {
  /** The one thing to do from the row itself: a held move's Check again, Back up. */
  readonly act?: {
    readonly label: string;
    readonly busy?: boolean;
    readonly onClick: () => void;
    /** What it says while it works: "Checking". */
    readonly doing?: string;
    /** Checks a held move's status: a link to the move's status lands on it. */
    readonly checks?: boolean;
    /** The other way, in words beside it: Dismiss. */
    readonly other?: { readonly label: string; readonly onClick: () => void };
  } | null;
  readonly id?: string;
  /** Folding in: drawn unseen until the amount lands on it. */
  readonly landing?: boolean;
  /** What it is about: a logo, or the glyph of what kind of thing it is. */
  readonly mark: ReactNode;
  readonly title: ReactNode;
  /** Where it stands, or why not, under its title: "Arriving", "Declined". Nothing once done. */
  readonly status?: ReactNode;
  /** The money it moved, and nothing else: no price, nothing asked that didn't move. */
  readonly amount?: ReactNode;
  /** Its money came back from a position: "back" after it, so it never reads as a gain. */
  readonly back?: boolean;
  /** A word in the amount's place, where no amount is known: "Dismissed". */
  readonly ended?: string | null;
  /** Quiet: it ended without moving anything. */
  readonly muted?: boolean;
  /** Auto ran it within the take's budget. */
  readonly auto?: boolean;
  /** What opens under it, one tap away; null for nothing. */
  readonly more: ReactNode;
  /** Open from the first draw: what it holds is what the owner came for. */
  readonly startOpen?: boolean;
  /** What opens spans the whole stub, its own edge on the logo's, rather than sitting under the words. */
  readonly wide?: boolean;
  /**
   * As wide as what it says and a step smaller, as a line of history is, not the answer's whole
   * width: something Auni keeps, not a move.
   */
  readonly fitted?: boolean;
  readonly rowRef?: (element: HTMLElement | null) => void;
}

/**
 * Something that happened, as a receipt in the thread: a small wash stub, the sheet it folded
 * from in miniature, as wide on a desk as on a phone (24rem at most), so its words and its money
 * sit together and a column of them reads as one ledger. Its logo, what it is, its money; under
 * that, only when it didn't simply go, where it stands, the logo and the money centred on both
 * lines; what can be done about it on a row of its own at its foot, at its end; and its details
 * one tap away, anywhere on it. A move's receipt is one; so is money that came in, or a venue's
 * own act.
 *
 *   ╭──────────────────────────────────────╮
 *   │ (N)(T)  Bought Nvidia and Tesla  $2,700 │
 *   ╰──────────────────────────────────────╯
 *   ╭──────────────────────────────────────╮
 *   │      Sell "Fed cut rates in December" │
 *   │ (P)                                  │
 *   │      Not confirmed                   │
 *   │                Dismiss [Check again] │
 *   ╰──────────────────────────────────────╯
 */
export function QuietRow({
  act = null,
  id,
  landing = false,
  mark,
  title,
  status = null,
  amount = null,
  back = false,
  ended = null,
  muted = false,
  auto = false,
  more,
  startOpen = false,
  wide = false,
  fitted = false,
  rowRef,
}: QuietRowProps) {
  const [open, setOpen] = useState(startOpen);
  const moreId = useId();
  const statusId = useId();
  const opens = more !== null;
  const named = (
    <>
      {title}
      {auto ? (
        <span title="Auto" className="ms-1.5 inline-flex align-[-2px] text-ink-2">
          <Zap aria-hidden className="size-3.5" />
          <span className="sr-only">Auto</span>
        </span>
      ) : null}
    </>
  );
  // A line of history (it ended in a word, not an amount) is a step smaller, so it never
  // competes with a live receipt after it; so is something Auni keeps.
  const history = (ended !== null && amount === null && status === null) || fitted;
  const two = status !== null;
  // With nothing at its end, its words take the room the money would.
  const bare = !amount && !ended && !(act && !two);
  const words = cn(
    "col-start-2 row-start-1 min-w-0 py-0.5 text-start text-pretty",
    history ? "text-ui" : "text-body",
    muted ? "text-ink-2" : "text-ink",
    bare && "col-span-2",
  );
  // What a row of two lines has at either end sits on their middle, so it has one axis.
  const ends = two ? "row-span-2 self-center" : "";
  return (
    <div
      ref={rowRef}
      data-receipt={id}
      className={cn(
        "my-1 min-w-0",
        // A ledger's width; something Auni keeps, as wide as its name.
        fitted ? "w-fit max-w-full" : "w-full max-w-sm",
        landing && "opacity-0",
      )}
    >
      <div
        className={cn(
          "rounded-field bg-wash transition-colors duration-150 ease-standard",
          opens &&
            "pointer-fine:has-[[data-toggle]:hover]:bg-ink/8 has-[[data-toggle]:focus-visible]:outline-2 has-[[data-toggle]:focus-visible]:outline-offset-1 has-[[data-toggle]:focus-visible]:outline-auni",
        )}
      >
        <div
          className={cn(
            // A phone's column is narrow: 2px less either side of the words lets a line like
            // "Bought Nvidia and Tesla" stand on one line beside its money, as on a computer.
            "relative grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2.5 px-4 sm:gap-x-3",
            history ? "py-2.5" : "py-3.5",
          )}
        >
          <span
            className={cn(
              "col-start-1 row-start-1 flex items-center",
              history ? "h-6" : "h-7",
              ends,
            )}
          >
            {mark}
          </span>
          {opens ? (
            <button
              type="button"
              data-toggle=""
              aria-expanded={open}
              aria-controls={moreId}
              aria-describedby={two || ended ? statusId : undefined}
              onClick={() => setOpen(!open)}
              className={cn(
                words,
                "cursor-pointer outline-none after:absolute after:inset-0 after:rounded-field",
              )}
            >
              {named}
            </button>
          ) : (
            <span className={words}>{named}</span>
          )}
          {amount ? (
            <span
              className={cn(
                "col-start-3 row-start-1 flex items-baseline gap-1.5 py-0.5 text-body sm:ps-1",
                ends,
              )}
            >
              <span
                data-part="amount"
                className={cn(
                  "inline-block font-medium tabular-nums",
                  muted ? "text-ink-2" : "text-ink",
                  landing && "invisible",
                )}
              >
                {typeof amount === "string" ? <Amount value={amount} /> : amount}
              </span>
              {back ? <span className="text-ui text-ink-2">back</span> : null}
            </span>
          ) : ended ? (
            <span
              id={two ? undefined : statusId}
              className="col-start-3 row-start-1 self-center ps-1 text-ui text-ink-2"
            >
              {ended}
            </span>
          ) : null}
          {two ? (
            <p
              id={statusId}
              className={cn(
                "col-start-2 row-start-2 min-w-0 text-ui text-pretty text-ink-2",
                bare && "col-span-2",
              )}
            >
              {status}
            </p>
          ) : null}
          {act && two ? (
            // What to do about where it stands: a row of its own at the stub's foot, at its end,
            // the words above it never crowded by the buttons.
            <div className="col-span-2 col-start-2 row-start-3 flex justify-end pt-3">
              <RowAct act={act} roomy />
            </div>
          ) : act ? (
            <span className="col-start-3 row-start-1 flex items-center">
              <RowAct act={act} />
            </span>
          ) : null}
        </div>
        {open && more ? (
          <div id={moreId} className={cn("pe-4 pb-4", wide ? "ps-4" : history ? "ps-12" : "ps-14")}>
            {more}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A receipt's money as every list sets it (`ListMoney`): the dollars and the `$` as digits, the
 * cents half size and lighter ("$529" then ".40"), as it moved, never padded.
 */
export function Amount({ value }: { readonly value: string }) {
  const [whole, cents] = splitCents(value);
  return (
    <>
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </>
  );
}

/**
 * The one thing to do from a receipt itself, above the tap that opens it: an ink pill, with the
 * other way beside it as ink words, a choice of its own. In a row of its own (`roomy`), each is
 * a phone's full 44px, and a row's 32 on a wide screen; beside a title, a row's pill at every
 * width, where a touch still lands on 44px.
 */
function RowAct({
  act,
  roomy = false,
}: {
  readonly act: NonNullable<QuietRowProps["act"]>;
  readonly roomy?: boolean;
}) {
  const size = roomy ? "h-11 px-5 sm:h-8 sm:px-3.5" : "h-8 px-3.5 text-ui";
  return (
    <span className="relative z-10 flex flex-none items-center gap-1">
      {act.other ? (
        <Button
          size="sm"
          variant="ghost"
          disabled={act.busy}
          onClick={act.other.onClick}
          className={size}
        >
          {act.other.label}
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="primary"
        disabled={act.busy}
        onClick={act.onClick}
        data-check-status={act.checks ? "" : undefined}
        className={size}
      >
        {act.busy ? (act.doing ?? act.label) : act.label}
      </Button>
    </span>
  );
}
