"use client";

import {
  appListing,
  filledUsd,
  servableImage,
  SOLANA_BRING_FIELD,
  type ActionCardWire,
  type ActionPlanCardWire,
  type AskCardWire,
} from "@auni/shared";
import { useQuery } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { useAppDialogs } from "@/components/app/app-dialogs";
import type { Report } from "@/components/brand/direction";
import { useAuniReport } from "@/components/brand/director";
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
import {
  captionOf,
  landsIn,
  marketName,
  sheetOf,
  type SheetMark,
  type SheetModel,
} from "./sheet-model";

/**
 * A money card in the thread, once it has answered (direction.md 3): its receipt. While it waits
 * on the owner it is the dock's, and the thread draws nothing for it; once folded, it is the
 * sheet in miniature, a wash stub with its logos, its past tense and its amount:
 *
 *   (N) Bought Nvidia                     $1,500
 *   (N) Buy Nvidia                        $1,500
 *       Arriving                                   (where it stands, under its words)
 *   (C) Didn't buy Coinbase                        (nothing moved: no figure)
 *       Market paused                              (why, under what didn't happen)
 *   (E) Set ETH take-profit at $3,050              (a price: no money moved)
 *   (B) Closed part of BTC long          $529.40   (the money a close brought back)
 *   (K) Staked with Kintsu                $16.19
 *       40 MON                                     (a coin moved, under its words)
 *
 * Its name and its figure are Money's Recent's for the same move: the column is only ever money
 * moved, with no ".00" on a whole sum, and what a close locked in is under its words.
 * Its details are one tap away: what its figure is ("Came back to your exchange cash"), what it
 * filled, or why it didn't go and what can help.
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
  const model = withArt(named(card, priced));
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
  // Held for the owner to check or dismiss, it waits on them as a docked card does: the chat's
  // Auni waits on them too, beside its answer, never on this row.
  useAuniReport(standing?.kind === "unsure" && standing.held && !dock.held ? WAITS : null);
  if (!standing || dock.held) return null;
  // Waiting with a dock around: the dock has it.
  if (standing.kind === "waiting" && dock.inDock) return null;
  const moved = rowOf(model, standing, auto(card));
  // A coin moved as itself says it under its words, its dollars in the column as every receipt's.
  const coin = standing.kind === "landed" && card.kind === "action" ? coinMoved(card) : null;
  const spec = coin ? { ...moved, status: coin.sent } : moved;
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
  // What its figure is, said first among its details, so a column of them reads again plainly.
  const means =
    standing.kind === "landed" && card.kind === "action" && spec.amount !== null
      ? figureMeans(card)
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
        ) : means || detail || wishes.length > 0 ? (
          <div className="flex flex-col gap-2">
            {means || detail ? (
              <div className="flex flex-col text-ui text-pretty text-ink-2">
                {means ? <p className="text-ink">{means}</p> : null}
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

/** What a move held for the owner tells the director: something here waits on them. */
const WAITS: Report = { kind: "card" };

/**
 * What a landed move's figure is, in a few words, first among its details: money it paid in, or
 * money that came back, and to where when its card says ("Came back to your exchange cash"), so
 * a column of figures reads again plainly ($1,000 in, $529.40 back). Null for money carried
 * between the owner's own places, whose words say from where already ("Brought back from" an
 * exchange).
 */
function figureMeans(card: ActionCardWire): string | null {
  if (card.flow === "in") return "Paid in";
  if (card.flow !== "back") return null;
  const lands = landsIn(card);
  return lands ? `Came ${lands}` : "Came back";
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
 * in its details. A coin moved as itself is named without it, its dollars at its end as every
 * receipt's are, and the coin under its words (coinMoved).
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
  if (coin) return { ...model, receipt: { ...model.receipt, title: coin.title } };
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
 * A move that moved a coin, not dollars, whose receipt names it ("Staked 40 MON with Kintsu"):
 * its title without the coin ("Staked with Kintsu") and the coin it sent ("40 MON"), which its
 * row says under its words, its dollars in the column as every receipt's and Money's are
 * (2026-12-03 council: "40 MON" stood where every other receipt says dollars). Null for a move of
 * dollars or a dollar coin, and for one whose receipt doesn't name what it sent.
 */
function coinMoved(card: ActionCardWire): { readonly title: string; readonly sent: string } | null {
  const sent = card.card.figures.find((figure) => figure.role === "pays")?.value;
  const coin = sent && /^[\d.,]+ ([A-Za-z][\w.]*)$/u.exec(sent)?.[1];
  const { title, amount } = card.card.receipt;
  if (!sent || !coin || /^usd/iu.test(coin) || amount !== "spent" || !title.includes(` ${sent}`))
    return null;
  return { title: title.replace(` ${sent}`, ""), sent };
}

/**
 * One move's marks, the coin it gave and the app it went to, or its one logo. A letter disc stands
 * in for art Auni has none of, and beside a mark that has art it only crowds it (Monad's coin under
 * Kintsu's "K" read as two avatars): the receipt wears the marks with art, and its words name the
 * rest. Where none has art, it wears them all.
 */
function withArt(model: SheetModel): SheetModel {
  const art = model.marks.filter(hasArt);
  return art.length > 0 && art.length < model.marks.length ? { ...model, marks: art } : model;
}

/** Whether a mark draws as art (a logo, an app's mark, a glyph), not as a letter disc. */
function hasArt(mark: SheetMark): boolean {
  if (mark.kind === "initials") return false;
  if (mark.kind === "image") return servableImage(mark.src) || hasArt(mark.fallback);
  return true;
}

/**
 * A move's receipt: its marks at full strength, as the words say what didn't happen (faded, a
 * mark read as "disabled", or as a coloured status prefix: receipts-2 council), the whole row
 * faded once it is history.
 */
function ReceiptRow({
  model,
  spec,
  ...row
}: Omit<QuietRowProps, "mark" | "title" | "status" | "amount" | "muted" | "auto"> & {
  readonly model: SheetModel;
  readonly spec: RowSpec;
}) {
  // A change to Auni that took (a routine, Auto, a key) is a thing it keeps, not money that
  // moved: as wide as its name and a step smaller, as a watch is, never a ledger line with no
  // amount.
  const fitted = model.kind === "ask" && spec.amount === null && spec.status === null;
  return (
    <QuietRow
      {...row}
      mark={<ReceiptMarks marks={model.marks} size={fitted ? KEPT_MARK : MARK} />}
      title={spec.title}
      status={spec.status}
      amount={spec.amount}
      muted={spec.muted}
      auto={spec.auto}
      fitted={fitted}
    />
  );
}

/**
 * What a move is about, as its sheet showed it: one logo, or a plan's overlapping by 12px, each
 * after the first cut from the one before it by a ring of the stub's own wash, so two logos never
 * run into each other and a pair leaves the words room for one line on a phone. Each is
 * positioned, so a ring is drawn over the logo it overlaps.
 */
function ReceiptMarks({
  marks,
  size,
}: {
  readonly marks: readonly SheetMark[];
  readonly size: number;
}) {
  return (
    <span aria-hidden data-marks="" className="flex flex-none">
      {marks.map((mark, index) => (
        <span
          key={index}
          className={cn("relative flex rounded-full", index > 0 && "-ms-3 ring-2 ring-wash")}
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

/** A receipt's mark: big enough to read a logo at a glance, small enough to sit beside words. */
const MARK = 28;
/** The mark of something Auni keeps (a routine saved): a step down, as its words are. */
const KEPT_MARK = 20;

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
  /**
   * Where it stands, or why not: "Arriving", "Market paused", "Dismissed": under its words, so
   * what happened and why read as one, and the end holds money only. Nothing once done.
   */
  readonly status?: ReactNode;
  /** Money, and nothing else: what it moved, or what may have moved and waits on a check. */
  readonly amount?: ReactNode;
  /** Quiet history, the same row faded: it ended, and asks nothing now. */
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
   * As wide as what it says and a step smaller, as a watch's stub is, not the answer's whole
   * width: something Auni keeps, not a move.
   */
  readonly fitted?: boolean;
  readonly rowRef?: (element: HTMLElement | null) => void;
}

/**
 * Something that happened, as a receipt in the thread: a small wash stub, the sheet it folded
 * from in miniature, as wide on a desk as on a phone (24rem at most), so its words and its money
 * sit together and a column of them reads as one ledger. Its logo, what it is, and at its end
 * its money, on the words' first line; under its words where it stands or why, when there is
 * more to say than its verb, and what the owner can do about it, at the words' own edge; its
 * details one tap away, anywhere on it, which no chevron says (none in the thread does: a tint
 * on hover, the focus ring). History is the same row, faded. A move's receipt is one; so is
 * money that came in, or a venue's own act.
 *
 *   ╭──────────────────────────────────────────╮
 *   │ (N(T)  Bought Nvidia and Tesla   $2,700 │
 *   ╰──────────────────────────────────────────╯
 *   ╭──────────────────────────────────────────╮
 *   │ (c)  Didn't buy Coinbase                 │
 *   │      Market paused                       │
 *   ╰──────────────────────────────────────────╯
 *   ╭──────────────────────────────────────────╮
 *   │      Sell "Fed cut rates in      $24.73 │
 *   │ (P)  December"                           │
 *   │      Not confirmed                       │
 *   │      [Check again]  Dismiss              │
 *   ╰──────────────────────────────────────────╯
 */
export function QuietRow({
  act = null,
  id,
  landing = false,
  mark,
  title,
  status = null,
  amount = null,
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
  const under = status !== null;
  // With nothing at its end, its words take the room the money would.
  const bare = !amount && !(act && !under);
  const words = cn(
    "col-start-2 row-start-1 min-w-0 py-0.5 text-start text-pretty",
    fitted ? "text-ui" : "text-body",
    muted ? "text-ink-2" : "text-ink",
    bare && "col-span-2",
  );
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
            // 14px in on a phone, 16 on a computer, and 2px less between mark and words there: a
            // phone's line keeps its words whole ("Bought Nvidia and Tesla" beside its money).
            "relative grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2.5 px-3.5 sm:gap-x-3 sm:px-4",
            fitted ? "py-2.5" : "py-3.5",
          )}
        >
          <span
            className={cn(
              "col-start-1 row-start-1 flex items-center",
              fitted ? "h-6" : "h-7",
              // Its mark stands by what happened and why, on their middle: one axis.
              under && "row-span-2 self-center",
              muted && "opacity-45",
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
              aria-describedby={status !== null ? statusId : undefined}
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
            <span className="col-start-3 row-start-1 flex items-baseline py-0.5 text-body">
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
            </span>
          ) : null}
          {status !== null ? (
            <p
              id={statusId}
              className="col-span-2 col-start-2 row-start-2 min-w-0 text-ui text-pretty text-ink-2"
            >
              {status}
            </p>
          ) : null}
          {act && under ? (
            // What to do about where it stands: under its words, at their own edge, the main
            // thing first, so the stub reads down one left edge.
            <div className="col-span-2 col-start-2 row-start-3 flex pt-3">
              <RowAct act={act} />
            </div>
          ) : act ? (
            <span className="col-start-3 row-start-1 flex items-center">
              <RowAct act={act} />
            </span>
          ) : null}
        </div>
        {open && more ? (
          <div
            id={moreId}
            className={cn(
              "pe-3.5 pb-4 sm:pe-4",
              wide ? "ps-3.5 sm:ps-4" : fitted ? "ps-11.5 sm:ps-12" : "ps-13.5 sm:ps-14",
            )}
          >
            {more}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A receipt's money as every list sets it (`ListMoney`): the dollars and the `$` as digits, the
 * cents half size and lighter ("$529" then ".40"), as it moved, never padded. A coin moved as
 * itself is its count, its name a step quieter beside it ("40" then "MON").
 */
function Amount({ value }: { readonly value: string }) {
  const coin = /^([\d.,]+) (\S+)$/u.exec(value);
  if (coin)
    return (
      <>
        {coin[1]} <span className="font-normal text-ink-2">{coin[2]}</span>
      </>
    );
  const [whole, cents] = splitCents(value);
  return (
    <>
      {whole}
      {cents ? <span className="cents">{cents}</span> : null}
    </>
  );
}

/**
 * The one thing to do from a receipt itself, above the tap that opens it: an ink pill first, the
 * other way after it as ink words, a choice of its own. A row's pill at every width, a step
 * bigger on a phone, where a touch lands on 44px.
 */
function RowAct({ act }: { readonly act: NonNullable<QuietRowProps["act"]> }) {
  return (
    <span className="relative z-10 flex flex-none items-center gap-1">
      <Button
        size="sm"
        variant="primary"
        disabled={act.busy}
        onClick={act.onClick}
        data-check-status={act.checks ? "" : undefined}
      >
        {act.busy ? (act.doing ?? act.label) : act.label}
      </Button>
      {act.other ? (
        <Button size="sm" variant="ghost" disabled={act.busy} onClick={act.other.onClick}>
          {act.other.label}
        </Button>
      ) : null}
    </span>
  );
}
