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
  /** The turn failed, or the owner's words may not have reached Auni. */
  | { readonly kind: "failed" }
  /** A card waits on the owner, docked where `at` is. */
  | { readonly kind: "card"; readonly at?: Element | null }
  /** The owner is holding Allow (or Try again) down. */
  | { readonly kind: "hold"; readonly hold: AuniHoldSource }
  /** A move the owner allowed: on its way, really landed, or not sent; its sheet `at`. */
  | {
      readonly kind: "move";
      readonly moment: "sending" | "landed" | "failed";
      readonly at?: Element | null;
    }
  /** The owner is typing in the box: where its caret is. */
  | { readonly kind: "typing"; readonly caret: () => AuniPoint | null };

/** What the director asks of an `<Auni>`: spread it onto it (`near` is for the place's mark). */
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
  /**
   * What Auni is about now, when that is a card docked on the box: the chat's mark comes down
   * beside it (never on it) while it waits, is held, sends and lands.
   */
  readonly near?: Element;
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
 *   a turn that failed            sorry
 *   a turn thinking, working      thinking; working, reading or doing, a tick each new step
 *   its answer streaming          working still, a small nod as each block lands
 *   the owner typing              listening, eyes on the caret
 *   a card waiting                waiting on you, looking toward it
 *   a move landed, its sheet up   content: done, nothing waits (after glad's moment)
 *   anything else                 idle
 *
 * A card's moods are `near` it: the chat's mark comes down beside the docked card. Asleep is
 * never chosen here: an idle Auni dozes by itself after two minutes with no owner, and wakes
 * when they come back.
 */
export function direct(reports: readonly Report[], lately: Lately = {}): Direction {
  const find = <K extends Report["kind"]>(kind: K) =>
    reports.find((report): report is Extract<Report, { kind: K }> => report.kind === kind);
  const card = find("card");
  const move = find("move");
  const docked = card?.at ?? move?.at ?? null;
  const near = docked ? { near: docked } : {};
  const hold = find("hold");
  if (hold) return { mood: "waiting", hold: hold.hold, ...near };
  if (move?.moment === "failed") return { mood: "sorry", ...near };
  if (lately.landed) return { mood: "glad", ...near };
  if (lately.relief && card) return { mood: "idle", ...near };
  if (move?.moment === "sending") return { mood: "working", task: "do", ...near };
  if (find("failed")) return { mood: "sorry" };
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
  const typing = find("typing");
  if (typing) return { mood: "listening", lookAt: typing.caret };
  if (card)
    return card.at ? { mood: "waiting", lookAt: card.at, near: card.at } : { mood: "waiting" };
  // Money that landed, its sheet still saying so (Add money's, Withdraw's, a card's before it
  // folds): the work is done and nothing waits, so Auni rests content, cheeks up and calm, never
  // idle's glancing about beside "+$250". The same for money out: it's done, not a gain.
  return { mood: move?.moment === "landed" ? "content" : "idle", ...near };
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
    a.near === b.near &&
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
