import {
  closedByOwner,
  formatExactUsd,
  type ActionStatus,
  type ActionWire,
  type FailureKind,
  type MovePhase,
} from "@auni/shared";

import { failedStep, type FailedAction } from "../money/failed-step";
import { failureOf, STAYED } from "../money/move-rows";
import type { SheetModel } from "./sheet-model";

/**
 * Where a docked card stands, read from core, and what it leaves in the thread once it has
 * answered (direction.md 2 and 3). Pure, so the fold's every ending is tested:
 *
 *   waiting ──hold──▶ sending ──▶ landed ─────────▶ (N) Bought Nvidia                $1,500
 *      │                 ├─────▶ later (landing) ─▶ (N) Buy Nvidia                   $1,500
 *      │                 │                             Arriving
 *      │                 ├─────▶ unsure ─────────▶ (N) Buy Nvidia                   $1,500
 *      │                 │                             Not confirmed
 *      │                 │                             [Check again] Dismiss
 *      │                 └─────▶ failed ──Close──▶ (N) Didn't buy Nvidia
 *      │                                               Market paused
 *      │                   unsure ──owner closes──▶ (n) Buy Nvidia      (history, faded whole)
 *      │                                               Dismissed
 *      └──Decline──────────────────────────────────▶ (n) Didn't buy Nvidia
 *                                                      Declined
 *
 * Done is said by its verb alone. A move surely not made says so by the verb it was asked with,
 * so it can't pass for one that went, and why right under it, the outcome and its cause read as
 * one; one still going, or that nobody can confirm, leads with the move and says where it stands
 * under it. The column at a receipt's end holds money only: what moved, or what may have and
 * waits on a check, in ink like every figure; a move surely not made ends in none (what was asked
 * is in the owner's own words above it). What ended and asks nothing now (Declined, Dismissed) is
 * history: the same row, faded.
 */

/** One move as core reads it now: an action, or a plan leg. */
export interface LiveMove {
  readonly status: ActionStatus;
  readonly phase?: MovePhase | null;
  readonly error: string | null;
  readonly failureKind: FailureKind | null;
  readonly retryable: boolean;
  /** The owner closed it while it was held: done or failed, never confirmed (closedByOwner). */
  readonly closed: boolean;
}

export type Standing =
  | { readonly kind: "waiting" }
  | { readonly kind: "sending" }
  | { readonly kind: "landed" }
  /** Sent, and lands later: a bridge, money into a venue. */
  | { readonly kind: "later" }
  /** Sent, or may have been, and nothing says yet what it did. */
  | { readonly kind: "unsure"; readonly held: boolean }
  | {
      readonly kind: "failed";
      /** One line, at most 45 characters, for the line held empty above the buttons. */
      readonly reason: string;
      /**
       * The same, as a receipt says it under what didn't happen: a few plain words ("Market
       * paused"); null when nothing more is known than that it didn't go.
       */
      readonly brief: string | null;
      /** Whether the sheet offers Hold to retry: core would run it again as it is. */
      readonly retry: boolean;
      /** A plan's legs (by their moves) that landed all the same: it partly went. */
      readonly landed?: readonly string[];
      /** Core gave up on it, but part of it may have gone out: nobody can say it wasn't sent. */
      readonly maybe?: boolean;
    }
  /**
   * The owner closed it while it was held: nothing confirmed what it did, so it never says it
   * went. Of a plan, what else landed (by their moves), and the names of those closed.
   */
  | {
      readonly kind: "closed";
      readonly landed?: readonly string[];
      readonly names?: readonly string[];
    }
  /** It ended without the owner's tap here: declined elsewhere, replaced, taken back. */
  | { readonly kind: "gone"; readonly how: "declined" | "replaced" | "retracted" };

/** Why a move didn't go, in one line short enough for a phone's sheet. */
const SHORT_REASONS: Readonly<Record<FailureKind | "none", string>> = {
  funds: "There wasn't enough money for it.",
  glitch: "A network blip stopped it.",
  busy: "The venue was busy.",
  price: "The price moved past your limit.",
  rule: "The venue wouldn't take it as it was.",
  unfilled: "No one filled the order.",
  fees: "Its network fee coin hasn't come yet.",
  sent: "Part of it may have gone out.",
  stopped: "Skipped, as its money couldn't move.",
  unshown: "Paused. Auni will put it up again.",
  unknown: "It didn't go through.",
  none: "It didn't go through.",
};

/**
 * Why a move didn't go, as its receipt says it at the end of "Didn't buy Nvidia", where money
 * would be: a few words in the owner's own, never the venue's. None where nothing more is known
 * than that it didn't go, which its words say already.
 */
const BRIEF_REASONS: Readonly<Record<FailureKind | "none", string | null>> = {
  funds: "Not enough money",
  glitch: "Network blip",
  busy: "Busy just now",
  price: "Price moved",
  rule: "Not accepted",
  unfilled: "Not filled",
  fees: "Fee coin on its way",
  sent: "May have gone out",
  stopped: "Money couldn't move",
  unshown: "Paused for now",
  unknown: null,
  none: null,
};

/**
 * A refusal's own words as a receipt's few: "The market is paused." reads "Market paused", the
 * way a headline drops what the eye doesn't need. Null when that is still more than fits beside
 * the move's words on a phone's line: its kind says it then, and the whole refusal is a tap away.
 */
function briefOf(refusal: string): string | null {
  const brief = refusal
    .replace(/\.$/u, "")
    .replace(/^the\s+(\p{L})/iu, (_, first: string) => first.toUpperCase())
    .replace(/\s+(?:is|are)\s+/iu, " ");
  return brief.length <= BRIEF_MAX ? brief : null;
}

/** The most a brief reason says, so it sits at a receipt's end on a phone: "Fee coin on its way". */
export const BRIEF_MAX = 20;

/**
 * The words a contract's builders use that the owner doesn't, as the owner would say them: a
 * swap's "pool" is the market they buy in.
 */
const OWNER_WORDS: readonly (readonly [RegExp, string])[] = [[/\bpool(s?)\b/giu, "market$1"]];

/**
 * What a move's own refusal said, when it reads as words: a simulation core ran first quotes the
 * contract's revert reason ('A simulation showed it would fail ("the pool is paused"), so Auni
 * didn't send it.'), and "The pool is paused." says more than any kind can. A code ("STF") or
 * anything with punctuation in it ("Pausable: paused") isn't for the owner, nor is one too long
 * for a phone's line.
 */
function refusalOf(error: string | null): string | null {
  const quoted = error ? /\("([^"]+)"\)/u.exec(error)?.[1]?.trim() : undefined;
  const said = quoted
    ? OWNER_WORDS.reduce((words, [venue, own]) => words.replace(venue, own), quoted)
    : undefined;
  if (!said || !/^[A-Za-z][A-Za-z' ]{2,42}[A-Za-z]$/u.test(said) || !said.includes(" "))
    return null;
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}.`;
}

/** What the sheet offers once a move didn't go: what the full failure would. */
function offers(move: LiveMove): readonly FailedAction[] {
  return failedStep(failureOf(move, STAYED), null, true).actions;
}

/** A move as core's action says it is now: whether the owner closed it is in its run. */
export function liveMove(action: ActionWire): LiveMove {
  return { ...action, closed: closedByOwner(action.run) };
}

/** Where one move stands. */
export function standingOf(move: LiveMove): Standing {
  if (move.closed) return { kind: "closed" };
  switch (move.status) {
    case "awaiting_permission":
      return { kind: "waiting" };
    case "running":
      if (move.phase === "landing") return { kind: "later" };
      if (move.phase === "unsure" || move.phase === "needs_owner")
        return { kind: "unsure", held: move.phase === "needs_owner" };
      return { kind: "sending" };
    case "done":
      return { kind: "landed" };
    case "failed": {
      const refusal = refusalOf(move.error);
      const kind = move.failureKind ?? "none";
      return {
        kind: "failed",
        reason: refusal ?? SHORT_REASONS[kind],
        brief: (refusal && briefOf(refusal)) ?? BRIEF_REASONS[kind],
        retry: move.retryable && offers(move).includes("retry"),
        ...(move.failureKind === "sent" ? { maybe: true } : {}),
      };
    }
    case "cancelled":
      return { kind: "gone", how: "declined" };
    case "replaced":
      return { kind: "gone", how: "replaced" };
    case "retracted":
      return { kind: "gone", how: "retracted" };
  }
}

/** One of a plan's moves, by name: a leg (a pick, by its move as `key`), or a move funding them. */
type PlanPart = LiveMove & { readonly name: string; readonly key?: string };

/**
 * Where a plan stands, by every move it makes: its legs, and the moves that ready their money
 * first (`funding`, a bridge before the buys). Waiting while any waits; landed once all are done;
 * on its way while any is, but for what is queued behind a funding move held for the owner,
 * which starts only once they check it again or close it, so the plan waits on them; arriving
 * while any lands later; failed once every move has stopped and one didn't go (it names the legs
 * that didn't: "Tesla not bought"; with a move the owner closed beside it, not confirmed); closed
 * once every move has stopped and the owner closed one held.
 */
export function planStanding(
  legs: readonly PlanPart[],
  verbs: Pick<SheetModel, "done">,
  funding: readonly PlanPart[] = [],
): Standing {
  if (legs.length === 0) return { kind: "sending" };
  const moves = [...funding, ...legs];
  if (moves.some((move) => move.status === "awaiting_permission")) return { kind: "waiting" };
  if (moves.every((move) => move.status === "cancelled")) return { kind: "gone", how: "declined" };
  if (moves.some((move) => move.status === "replaced")) return { kind: "gone", how: "replaced" };
  if (moves.some((move) => move.status === "retracted")) return { kind: "gone", how: "retracted" };
  const each = moves.map(standingOf);
  const ofLegs = each.slice(funding.length);
  const held = (s: Standing) => s.kind === "unsure" && s.held;
  if (each.every((s) => s.kind === "landed")) return { kind: "landed" };
  // Nothing queued starts while a move that funds it is held (core's proposal-order.ts).
  const stuck = each.slice(0, funding.length).some(held);
  if (moves.some((move, i) => each[i]?.kind === "sending" && !(stuck && move.phase === "queued")))
    return { kind: "sending" };
  if (each.some((s) => s.kind === "unsure")) return { kind: "unsure", held: each.some(held) };
  // A move still arriving was sent: how the plan ended waits for it.
  if (each.some((s) => s.kind === "later")) return { kind: "later" };
  const failed = moves.filter((_, i) => each[i]?.kind === "failed");
  const failedLegs = legs.filter((_, i) => ofLegs[i]?.kind === "failed");
  const landed = legs.flatMap((leg, i) =>
    ofLegs[i]?.kind === "landed" && leg.key ? [leg.key] : [],
  );
  if (failed.length > 0) {
    const first = each.find((s) => s.kind === "failed");
    const not = verbs.done === "Bought" ? "not bought" : "didn't go";
    const partly =
      failedLegs.length > 0 && failedLegs.length < legs.length
        ? `${failedLegs.map((leg) => leg.name).join(" and ")} ${not}`
        : null;
    return {
      kind: "failed",
      reason: partly ? `${partly}.` : first?.kind === "failed" ? first.reason : SHORT_REASONS.none,
      brief: partly ?? (first?.kind === "failed" ? first.brief : BRIEF_REASONS.none),
      retry: failed.every((move) => move.retryable && offers(move).includes("retry")),
      ...(landed.length > 0 ? { landed } : {}),
      // A move the owner closed beside it may have moved money: nobody can say the plan wasn't sent.
      ...(each.some((s) => (s.kind === "failed" && s.maybe) || s.kind === "closed")
        ? { maybe: true }
        : {}),
    };
  }
  const closed = moves.filter((_, i) => each[i]?.kind === "closed");
  if (closed.length > 0)
    return {
      kind: "closed",
      names: closed.map((move) => move.name),
      ...(landed.length > 0 ? { landed } : {}),
    };
  return { kind: "sending" };
}

/**
 * A receipt in the thread: what happened, and its amount, or, unless it simply went, where it
 * stands. No icon leads it: "Bought" says it went, "Didn't buy" that it didn't, in words.
 */
export interface RowSpec {
  /**
   * What happened: "Bought Nvidia", "Didn't buy Nvidia"; or, while it goes, the move: "Buy
   * Nvidia".
   */
  readonly title: string;
  /**
   * Where it stands ("Arriving", "Not confirmed", "Dismissed"), or, for a move not made, why
   * ("Market paused", "Declined"): at its end where it moved no money, else under its words.
   * Null once it's done.
   */
  readonly status: string | null;
  /**
   * The money it moved, or, while nobody can say yet, what it asked to move (where it stands says
   * so under its words); null where it surely moved none.
   */
  readonly amount: string | null;
  /** Quiet history, the same row faded: it ended, moving nothing it can say, and asks nothing now. */
  readonly muted: boolean;
  /** Auto ran it within the take's budget, with no sheet. */
  readonly auto: boolean;
  /** The one thing to do from the row itself. */
  readonly action: "check" | null;
}

/**
 * What a card leaves in the thread once it has answered, as it stands now. `auto` is a card core
 * ran within Auto's budget without asking, which never shows a sheet.
 */
export function rowOf(model: SheetModel, standing: Standing, auto = false): RowSpec {
  const base = { amount: model.receipt.amount, muted: false, auto, action: null } as const;
  const asked = { ...base, title: model.asked };
  // Where nothing moved, or nobody can say what did and nothing more will, no amount is said.
  const unknown = { ...asked, amount: null };
  // Surely nothing moved (not sent, declined): its words say what didn't happen, and why under
  // them. A verb Auni doesn't know keeps the move's own words, and says how.
  const unmoved = (how: string, why: string | null = how) => {
    const didnt = notDone(model);
    return { ...unknown, title: didnt ?? model.asked, status: didnt ? why : how };
  };
  switch (standing.kind) {
    case "landed":
      return { ...base, title: model.receipt.title, status: null };
    case "sending":
      return { ...asked, status: model.doing };
    case "later":
      return { ...asked, status: "Arriving" };
    case "unsure":
      // How much is in question ends it, on its title's line, as every receipt's figure does
      // (receipts-2 council: under its words, quieter, it read as another kind of row).
      return standing.held
        ? { ...asked, status: "Not confirmed", action: "check" }
        : { ...asked, status: "Checking" };
    case "failed": {
      // Part of it may have gone out: nobody can say it wasn't sent, so it isn't said.
      if (standing.maybe) return { ...unknown, status: "Not confirmed" };
      // A plan that partly went: what landed, its money, and what didn't go.
      const landed = model.legs.filter((leg) => standing.landed?.includes(leg.key));
      if (landed.length > 0)
        return {
          ...base,
          title:
            model.verb === "allow"
              ? model.asked
              : `${model.done} ${listed(landed.map((leg) => leg.name))}`,
          status: standing.reason,
          amount: moneyOf(landed),
        };
      return unmoved("Not sent", standing.brief);
    }
    case "closed": {
      // A plan whose other legs landed says those, their money, and which it can't confirm.
      const landed = model.legs.filter((leg) => standing.landed?.includes(leg.key));
      if (landed.length > 0)
        return {
          ...base,
          title:
            model.verb === "allow"
              ? model.asked
              : `${model.done} ${listed(landed.map((leg) => leg.name))}`,
          status: `${listed(standing.names ?? [])} not confirmed`,
          amount: moneyOf(landed),
        };
      // The owner dismissed it: one quiet line, history now, said in their own act's word.
      return { ...unknown, status: "Dismissed", muted: true };
    }
    case "gone":
      return {
        ...unmoved(
          standing.how === "declined"
            ? "Declined"
            : standing.how === "replaced"
              ? "Updated below"
              : "Taken back",
        ),
        muted: true,
      };
    case "waiting":
      // Only ever drawn where no dock holds it: it still waits on the owner.
      return { ...unknown, status: "Needs you" };
  }
}

/**
 * A move surely not made, said in one line by the verb it was asked with: "Buy Coinbase" reads
 * "Didn't buy Coinbase", "Long BTC" reads "Didn't go long BTC". Null for a move led by no verb
 * Auni knows, whose words can't be turned so.
 */
function notDone({ verb, asked }: Pick<SheetModel, "verb" | "asked">): string | null {
  const [first = "", ...rest] = asked.split(" ");
  if (verb === "allow" || first.toLowerCase() !== verb) return null;
  return `Didn't ${verb === "long" || verb === "short" ? "go " : ""}${[verb, ...rest].join(" ")}`;
}

/** "Nvidia and Tesla". */
function listed(names: readonly string[]): string {
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** What some of a plan's legs moved, one way: what went in, else what came back. */
function moneyOf(legs: SheetModel["legs"]): string | null {
  const decimals = legs[0]?.decimals ?? 6;
  const total = (flow: string) =>
    legs.reduce((sum, leg) => (leg.flow === flow ? sum + BigInt(leg.units) : sum), 0n);
  const units = total("in") > 0n ? total("in") : total("back");
  return units > 0n ? formatExactUsd(units.toString(), decimals) : null;
}

/**
 * Whether the dock still holds a card: while it waits on the owner, and, once allowed here,
 * until its moment has played (sent, landed) or a failure is closed. A card leaving (folding,
 * sinking) is the thread's from that frame.
 */
export function docked(standing: Standing, session: SessionStep | undefined): boolean {
  if (session === "committed") return true;
  if (session === "leaving") return false;
  return standing.kind === "waiting";
}

/**
 * How far the owner's own moment with a card has got on this device: allowed here and still
 * playing out in the dock, or leaving it for the thread.
 */
export type SessionStep = "committed" | "leaving";

/** How long "Bought" stays once its tick has landed, unless the owner moves on first. */
export const HOLD_DONE_MS = 900;
/** The tick never lands sooner than this after the release, so "Buying" is always read. */
export const MIN_FLIGHT_MS = 600;
/** The done mark: the ring closing, then the tick. */
export const RING_MS = 130;
export const TICK_MS = 170;
/** After "Not sent", the bar waits this long before shrinking back to its half. */
export const FAILED_HOLD_MS = 1_200;

/** When the done mark starts, for an answer at `answeredAt` to a release at `releasedAt`. */
export function markStartsAt(releasedAt: number, answeredAt: number): number {
  return Math.max(answeredAt, releasedAt + MIN_FLIGHT_MS - RING_MS - TICK_MS);
}
