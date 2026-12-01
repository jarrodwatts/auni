import { StartUnconfirmed } from "@/lib/data/places";
import type { SendFailure } from "@/lib/data/thread-session";

/**
 * Something that didn't work, as the owner reads it: what happened, in a few words, then what it
 * means for their money, then the one thing to do about it.
 */
export interface ThreadFailure {
  /** What happened, in a few words. */
  readonly message: string;
  /** Whether their money moved, and anything else they'd ask next. */
  readonly money?: string;
  /**
   * The one way on: send the same message again (core stores it once),
   * ask again in its place, or read it all again.
   */
  readonly action?: "resend" | "ask_again" | "reload";
  /** Nothing was stored: the bubble goes and the words go back to the composer. */
  readonly returnsDraft?: true;
}

/** What each way on says on its button. */
export const FAILURE_ACTIONS: Record<NonNullable<ThreadFailure["action"]>, string> = {
  resend: "Send again",
  ask_again: "Ask again",
  reload: "Reload",
};

/**
 * What a send that didn't become an answer means for the owner. One that never reached Auni is
 * told on the box its words went back to; one that may not have, under its own bubble; a turn
 * that stopped halfway, at the end of the answer it stopped in.
 */
export const SEND_FAILURES: Record<SendFailure, ThreadFailure> = {
  unsent: {
    message: "Didn't reach Auni",
    money: "Nothing was sent. Your words are back in the box.",
    returnsDraft: true,
  },
  unconfirmed: {
    message: "May not have reached Auni",
    money: "Safe to send again: it won't run twice.",
    action: "resend",
  },
  // The turn may have started a move before it failed, maybe before its card reached the chat:
  // core tells the agent so once it ends (money/actions.ts), so it ends up told here either way.
  turn: {
    message: "Stopped mid-answer",
    money: "Any move it had started carries on, and you'll see how it ends here.",
    action: "ask_again",
  },
};

export const HISTORY_FAILURE: ThreadFailure = {
  message: "Couldn't load this chat",
  action: "reload",
};

/** Where a failure is told: on the box, under the owner's words, in the answer, or as the chat. */
export function failurePlace(failure: ThreadFailure): "box" | "bubble" | "turn" | "chat" {
  if (failure === SEND_FAILURES.unsent) return "box";
  if (failure === SEND_FAILURES.unconfirmed) return "bubble";
  return failure === HISTORY_FAILURE ? "chat" : "turn";
}

/**
 * Why a chat didn't start, for the line under the box its words went back to. Core refused it, or
 * its answers were lost, when it may have started: then only the same words sent again can say.
 */
export function startFailure(error: unknown): string {
  return error instanceof StartUnconfirmed
    ? "Auni couldn't confirm this chat started. Your words are back in the box: send them again to open it."
    : "Auni couldn't start this chat. Your words are back in the box to send again.";
}
