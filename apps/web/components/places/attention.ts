import type { Status } from "@/components/motion/status-mark";
import type { Thread } from "@/lib/data/views";

/**
 * What a thread's dot says: a card or a question waits on the person, or Auni
 * answered since they last looked. Null when there's nothing new.
 */
export type PlaceAttention = "waiting" | "unread" | null;

export function attentionOf(thread: Thread | undefined): PlaceAttention {
  if (!thread) return null;
  // A card waits on the person even while Auni writes (a held order wakes it to say so); core
  // calls a question asked only once the answer is done.
  if (thread.waiting || thread.asking) return "waiting";
  return thread.unread ? "unread" : null;
}

/**
 * Money moving in a thread: legs through of all of them, and whether it is still going, all
 * went through, or some didn't.
 */
export interface MoneyProgress {
  readonly done: number;
  readonly total: number;
  readonly status: Extract<Status, "now" | "done" | "failed">;
}

export function moneyProgress(moving: Thread["moving"]): MoneyProgress | null {
  if (!moving) return null;
  const { done, failed, total } = moving;
  const status = done + failed < total ? "now" : failed > 0 ? "failed" : "done";
  return { done, total, status };
}

/**
 * What is happening in a chat, most pressing first, its words for anyone who can't see the row
 * (and in its tooltip). A row draws only some at its end (chat-row.tsx): Auni at work (writing,
 * or money still moving) as its working mark, money that didn't go through as one quiet word, and
 * a card waiting outside Needs you as Auni asking. Money that went through and a reply not yet
 * read are said by the title's ink.
 */
type RowStatusKind = "waiting" | "working" | "landed" | "failed" | "done";

export interface RowStatus {
  readonly kind: RowStatusKind;
  readonly label: string;
  /** While Auni works, when its turn began: the row counts the seconds from it. */
  readonly since?: string;
}

/** A thread's row status, most pressing first. */
export function rowStatus(thread: Thread): RowStatus | null {
  if (attentionOf(thread) === "waiting") return { kind: "waiting", label: "Needs you" };
  const money = moneyProgress(thread.moving);
  if (money?.status === "now")
    return {
      kind: "working",
      label:
        money.total === 1
          ? "Moving your money"
          : `Moving your money, ${money.done} of ${money.total} done`,
    };
  if (thread.state === "running")
    return thread.runningSince
      ? { kind: "working", label: "Working", since: thread.runningSince }
      : { kind: "working", label: "Working" };
  if (money?.status === "failed")
    return {
      kind: "failed",
      label:
        money.done === 0 ? "Didn't go through" : `${money.done} of ${money.total} went through`,
    };
  if (money?.status === "done") return { kind: "landed", label: "Went through" };
  if (thread.unread) return { kind: "done", label: "New reply" };
  return null;
}
