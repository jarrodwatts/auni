import type { RowStatus } from "@/components/places/attention";

import type { AuniHoldSource, AuniLook, AuniMood, AuniPoint, AuniTask } from "./auni";

/**
 * The director's rules: what Auni shows for what is really true, read from the facts the app's
 * live parts report (director.tsx), so no page picks a mood for a live thing. Pure, so each rule
 * is tested. Auni's face shows what the agent is doing; there is no mood for a gain or a loss.
 */

/** One fact a part of the app reports about a place Auni is in (a chat, a new take). */
export type Report =
  /**
   * The agent's turn, while it runs: no step yet (`thinking`), a step under way (`working`, its
   * `task` reading a page or doing anything else, `step` naming it), or its words streaming
   * (`answering`, `blocks` of them landed so far).
   */
  | {
      readonly kind: "turn";
      readonly phase: "thinking" | "working" | "answering";
      readonly task?: AuniTask;
      readonly step?: string;
      readonly blocks?: number;
    }
  /**
   * What the owner asked for didn't happen: the turn failed, their words may not have reached
   * Auni, or a key they gave was refused.
   */
  | { readonly kind: "failed" }
  /** The owner is putting a secret into a private field: Auni never watches one go in. */
  | { readonly kind: "secret" }
  /**
   * The owner's AI being made ready, while Auni can't think until it is (first run, a chat's ask
   * for one): it waits on the owner to start it (`needed`), Auni installs it, starts its sign-in
   * or checks it (`working`), its code or page is the owner's to use (`yours`), the owner has
   * taken it and Auni waits on the AI's own page (`waiting`), or it can think now (`ready`).
   * `at` is what the owner acts on.
   */
  | {
      readonly kind: "ai";
      readonly phase: "needed" | "working" | "yours" | "waiting" | "ready";
      readonly at?: Element | null;
    }
  /** A card waits on the owner, docked where `at` is: Auni looks toward it. */
  | { readonly kind: "card"; readonly at?: Element | null }
  /** The owner is holding Allow (or Try again) down. */
  | { readonly kind: "hold"; readonly hold: AuniHoldSource }
  /** A move the owner allowed: on its way, really landed, or not sent. */
  | { readonly kind: "move"; readonly moment: "sending" | "landed" | "failed" }
  /** The owner is typing in the box: where its caret is. */
  | { readonly kind: "typing"; readonly caret: () => AuniPoint | null }
  /** The owner is choosing in a sheet the box opened (Spending, the AI): the sheet. */
  | { readonly kind: "choosing"; readonly at: Element };

/** What the director asks of an `<Auni>`: spread it onto it. */
export interface Direction {
  readonly mood: AuniMood;
  readonly task?: AuniTask;
  /** Something new in the same mood: a new step, the answer beginning. */
  readonly beat?: string;
  /** How many blocks of the answer have landed: a small nod as each one does. */
  readonly blocks?: number;
  readonly hold?: AuniHoldSource;
  readonly lookAt?: AuniLook;
  /**
   * The mood the place showed until just now: an Auni that appears in it this moment (a new
   * answer's) starts there and plays the change, as the one it takes over from would have.
   */
  readonly from?: AuniMood;
}

/**
 * How long glad lasts once a move has really landed: the engine's own glad moment (MOTION T12:
 * the hop, its joy marks, and a beat after it settles), then content while its sheet still says
 * so, idle once it has gone (the receipt says the rest). The director keeps it that long even
 * when the sheet that said so folds away sooner, so the moment is never cut short (1.2s took
 * glad away as its marks were still drawn, and the landed sheet spent its life in content, which
 * at 72px reads as idle). It ends a beat before the engine would go back to idle by itself
 * (2.6s), so content follows glad directly, never by way of idle; and no later, so joy never
 * lingers.
 */
export const GLAD_MS = 2_400;

/**
 * Let go before full: Auni settles (idle, a relieved out-breath) for this long, then the card,
 * still waiting, has it wait on the owner again.
 */
export const RELIEF_MS = 700;

/** What a place has been through lately, beyond what its parts say now. */
export interface Lately {
  /** A move here really landed, within GLAD_MS. */
  readonly landed?: boolean;
  /** The owner let go of Allow early, within RELIEF_MS. */
  readonly relief?: boolean;
}

/**
 * A place's mood, most pressing first:
 *
 *   the owner holding Allow       waiting, leaning in, its light rising with the fill
 *   a move not sent               sorry
 *   a move really landed          glad, once (`landed`: within GLAD_MS of it)
 *   let go before full            idle a moment (`relief`), then waiting again
 *   a move on its way             working (the yes is in)
 *   a turn that failed            sorry (or a key refused)
 *   a secret going in             away, its head turned
 *   a turn thinking, working      thinking; working, reading or doing, a tick each new step
 *   its answer streaming          working still, a small nod as each block lands
 *   the owner choosing            listening, eyes on the sheet the box opened
 *   the owner's AI made ready     glad once it can think; working on it; thinking while the
 *                                 owner signs in on its page; else waiting on them, eyes on it
 *   the owner typing              listening, eyes on the caret
 *   a card waiting                waiting on you, looking toward it
 *   a move landed, its sheet up   content: done, nothing waits (after glad's moment)
 *   anything else                 idle
 *
 * The chat's mark shows all of it where it stands, on its answer's first line, beside the card
 * and never on it: waiting, its eyes go to the card; held, it leans in toward the pill. Asleep is
 * never chosen here: an idle Auni dozes by itself after two minutes with no owner, and wakes
 * when they come back.
 */
export function direct(reports: readonly Report[], lately: Lately = {}): Direction {
  const find = <K extends Report["kind"]>(kind: K) =>
    reports.find((report): report is Extract<Report, { kind: K }> => report.kind === kind);
  // A card docked where the owner sees it outranks one waiting in the thread (a held move's
  // receipt, which says nowhere to look).
  const card =
    reports.find((report): report is Extract<Report, { kind: "card" }> =>
      Boolean(report.kind === "card" && report.at),
    ) ?? find("card");
  const move = find("move");
  const hold = find("hold");
  if (hold) return { mood: "waiting", hold: hold.hold };
  if (move?.moment === "failed") return { mood: "sorry" };
  if (lately.landed) return { mood: "glad" };
  if (lately.relief && card) return { mood: "idle" };
  if (move?.moment === "sending") return { mood: "working", task: "do" };
  if (find("failed")) return { mood: "sorry" };
  if (find("secret")) return { mood: "away" };
  const turn = find("turn");
  if (turn?.phase === "thinking") return { mood: "thinking" };
  if (turn?.phase === "working")
    return {
      mood: "working",
      task: turn.task ?? "do",
      ...(turn.step ? { beat: turn.step } : {}),
    };
  if (turn?.phase === "answering")
    return { mood: "working", task: "do", beat: "answer", blocks: turn.blocks ?? 0 };
  const choosing = find("choosing");
  if (choosing) return { mood: "listening", lookAt: choosing.at };
  const ai = find("ai");
  if (ai?.phase === "ready") return { mood: "glad" };
  if (ai?.phase === "working") return { mood: "working", task: "do" };
  if (ai?.phase === "waiting") return { mood: "thinking" };
  if (ai) return ai.at ? { mood: "waiting", lookAt: ai.at } : { mood: "waiting" };
  const typing = find("typing");
  if (typing) return { mood: "listening", lookAt: typing.caret };
  if (card) return card.at ? { mood: "waiting", lookAt: card.at } : { mood: "waiting" };
  // Money that landed, its sheet still saying so (Add money's, Withdraw's, a card's before it
  // folds): the work is done and nothing waits, so Auni rests content, cheeks up and calm, never
  // idle's glancing about beside "+$250". The same for money out: it's done, not a gain.
  return { mood: move?.moment === "landed" ? "content" : "idle" };
}

/**
 * Two directions alike, so a store hands back the same object and nothing redraws: every field
 * the same, sources by identity.
 */
export function sameDirection(a: Direction, b: Direction): boolean {
  return (
    a.mood === b.mood &&
    a.task === b.task &&
    a.beat === b.beat &&
    a.blocks === b.blocks &&
    a.hold === b.hold &&
    a.lookAt === b.lookAt &&
    a.from === b.from
  );
}

/**
 * A chat's row (the sidebar, Chats): Auni at its end only while it works there or a card there
 * waits on the owner; nothing otherwise (the title's ink says the rest).
 */
export function rowMood(status: RowStatus | null): "working" | "waiting" | null {
  if (status?.kind === "working") return "working";
  if (status?.kind === "waiting") return "waiting";
  return null;
}

/** The browser tab's Auni (the favicon): waiting on the owner while any card waits, else here. */
export function tabMood(waiting: number): "waiting" | "idle" {
  return waiting > 0 ? "waiting" : "idle";
}

/** Needs you's own Auni (a phone's tab bar): waiting on the owner while anything waits, else asleep. */
export function needsYouMood(waiting: number): "waiting" | "asleep" {
  return waiting > 0 ? "waiting" : "asleep";
}

/**
 * Health's Auni, from its checks: thinking while they run, sorry when they couldn't, waiting on
 * the owner while one needs them, and when every one passed, glad (the hop, once) for GLAD_MS,
 * then content (`settled`): all caught up, as Needs you is with nothing left, never idle's lifted
 * brow, which over "Everything's working" reads as a question.
 */
export function healthMood(checks: {
  readonly read: boolean;
  readonly failed: boolean;
  readonly needs: number;
  /** Every check has passed for GLAD_MS: the hop is done. */
  readonly settled?: boolean;
}): "thinking" | "sorry" | "waiting" | "glad" | "content" {
  if (!checks.read) return checks.failed ? "sorry" : "thinking";
  if (checks.needs > 0) return "waiting";
  return checks.settled ? "content" : "glad";
}

/** A step that reads a page, a search or a filing: Auni's eyes read in lines while it runs. */
const READING = new Set(["fetch_url", "WebFetch", "WebSearch", "Read", "market_news"]);

/** What working looks at for a tool: reading, or doing. */
export function taskOf(toolName: string): AuniTask {
  return READING.has(toolName) ? "read" : "do";
}

/** How many blocks of an answer have landed: paragraphs ended so far. */
export function blocksOf(text: string): number {
  return text.trim() ? text.trimEnd().split(/\n\s*\n/u).length - 1 : 0;
}
