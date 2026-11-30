import { threadActModeSchema, type ThreadActMode, type ThreadId } from "@auni/shared";
import { z } from "zod";

/** The ids a new chat is asked for under: core makes a chat once per pair, however often asked. */
export interface StartIds {
  readonly threadId: ThreadId;
  readonly messageId: string;
}

/** What a new take may spend on its own, as its first message carries it. */
interface StartSpending {
  readonly actMode: ThreadActMode;
  readonly budgetUsd: string;
}

const ASK_FIRST: StartSpending = { actMode: "ask_first", budgetUsd: "0" };

const storageKey = "auni:composer-draft:new:start";

/**
 * The ids to start a chat from these words with. A start whose answer never came may still have
 * made its chat, so its ids stay in this tab (through a reload, beside the draft its words went
 * back to) until one with them is answered: sending the same words again gets that chat back
 * from core, never a second one, whatever the box now says it may spend (the start makes the
 * chat say that once it opens). Other words start a chat of their own. What a start was sent
 * with is kept beside its ids, for the box to show with its words.
 */
export function startIdsFor(text: string, spending: StartSpending = ASK_FIRST): StartIds {
  const kept = readKept();
  if (kept?.text === text) {
    if (!sameSpending(kept.spending, spending)) keep({ ...kept, spending });
    return { threadId: kept.threadId, messageId: kept.messageId };
  }
  const ids: StartIds = {
    threadId: crypto.randomUUID() as ThreadId,
    messageId: crypto.randomUUID(),
  };
  keep({ text, ...ids, spending });
  return ids;
}

function keep(kept: StartIds & { readonly text: string; readonly spending: StartSpending }): void {
  try {
    window.sessionStorage.setItem(
      storageKey,
      JSON.stringify({ ...kept, spending: plain(kept.spending) }),
    );
  } catch {
    // Storage being full or blocked must never stop a chat starting.
  }
}

/**
 * What a start still waiting for its answer was last sent with, while `draft` is its words: the
 * box shows it beside them, never beside other words. Null otherwise.
 */
export function keptStartSpending(draft: string): StartSpending | null {
  const kept = readKept();
  return kept && kept.text === draft.trim() ? kept.spending : null;
}

/** Whether a chat may spend what a start asked for, as core says it now. */
export function spendsAsAsked(
  chat: { readonly actMode: ThreadActMode; readonly budgetUsd: string },
  asked: StartSpending,
): boolean {
  const want = plain(asked);
  return (
    chat.actMode === want.actMode &&
    (want.actMode !== "within_limits" || Number(chat.budgetUsd) === Number(want.budgetUsd))
  );
}

/** Core answered with the chat: these words' next start is a new chat. */
export function forgetStartIds(ids: StartIds): void {
  try {
    if (readKept()?.threadId === ids.threadId) window.sessionStorage.removeItem(storageKey);
  } catch {
    // As above.
  }
}

/** Ask first has no budget, so any it was given is the same Ask first. */
const plain = (spending: StartSpending): StartSpending =>
  spending.actMode === "within_limits" ? spending : ASK_FIRST;

const sameSpending = (a: StartSpending, b: StartSpending) =>
  plain(a).actMode === plain(b).actMode && plain(a).budgetUsd === plain(b).budgetUsd;

const keptSchema = z.object({
  text: z.string(),
  threadId: z.string(),
  messageId: z.string(),
  spending: z.object({ actMode: threadActModeSchema, budgetUsd: z.string() }).default(ASK_FIRST),
});

function readKept():
  (StartIds & { readonly text: string; readonly spending: StartSpending }) | null {
  try {
    const kept = keptSchema.safeParse(
      JSON.parse(window.sessionStorage.getItem(storageKey) ?? "null"),
    );
    return kept.success ? { ...kept.data, threadId: kept.data.threadId as ThreadId } : null;
  } catch {
    // Blocked or unreadable storage holds nothing.
    return null;
  }
}
