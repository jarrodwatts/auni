"use client";

import type { MessageId, ThreadId } from "@auni/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import {
  HISTORY_FAILURE,
  SEND_FAILURES,
  type ThreadFailure,
} from "@/components/app/thread-failure";
import type { AuniUiMessage } from "@/lib/conversation";
import { threadSession } from "@/lib/data/thread-session";
import { useSustained } from "@/lib/use-sustained";

/** Whether an answer of Auni's has said or done anything yet: words, thinking, a step. */
function saysSomething(message: AuniUiMessage | undefined): boolean {
  return (
    message?.role === "assistant" &&
    message.parts.some(
      (part) =>
        (part.type === "text" && part.text.length > 0) ||
        part.type === "reasoning" ||
        part.type.startsWith("tool-"),
    )
  );
}

/** A thread's conversation as its pane draws it, from the tab's session for it. */
export function useThreadTranscript(threadId: ThreadId) {
  const session = useMemo(() => threadSession(threadId), [threadId]);
  const {
    history,
    messages,
    send: sent,
    turn,
  } = useSyncExternalStore(session.subscribe, session.read, session.read);

  // A turn core started on its own (an action settled, a deposit landed, a watch fired),
  // still before its first words.
  const starting = turn?.stage === "submitted" && !turn.sent ? turn.id : null;
  const queryClient = useQueryClient();
  useEffect(() => {
    // Such a turn is usually a run that just finished: the cards in the thread read it now,
    // so they settle before Auni starts talking about it.
    if (starting) void queryClient.invalidateQueries({ queryKey: ["proposal"] });
  }, [starting, queryClient]);

  // Such a turn is a turn on screen (its "Thinking", Stop, the chat's Auni on it) once it says or
  // does something, or has run a second without: one that only hears how a move went and says
  // nothing is never drawn, so a move sending shows no turn, no Stop and no jump; the move is its
  // sheet's to show (2026-12-03 council: a ghost turn flashed under the sheet as it said
  // "Buying"). Until then the pane reads as no turn running, and the empty answer it has begun is
  // not in the transcript.
  const background = turn && !turn.sent ? turn.id : null;
  const answer = messages.at(-1);
  const says = background !== null && turn?.stage === "streaming" && saysSomething(answer);
  const held = useSustained(background !== null, 1_000, background);
  const unseen = background !== null && !says && !held;
  const shown =
    unseen && turn?.stage === "streaming" && answer?.role === "assistant"
      ? messages.slice(0, -1)
      : messages;

  const failure: ThreadFailure | null =
    history === "failed" ? HISTORY_FAILURE : sent?.failure ? SEND_FAILURES[sent.failure] : null;

  // Sent mid-turn, it is answered once that turn ends, as from any app; an edit stops the turn
  // answering the words it replaces, in core (conversation/send.ts).
  const submitMessage = useCallback(
    async (content: string, messageId?: string, supersedesMessageId?: MessageId) => {
      await session.send(content, { id: messageId, supersedesId: supersedesMessageId });
    },
    [session],
  );

  // Unconfirmed: the same message again, which core stores once. A failed turn
  // is asked again in place of it, and only when the person taps Try again.
  const resend = useCallback(async () => {
    if (!sent) return;
    if (failure?.action === "resend") await submitMessage(sent.text, sent.messageId);
    else await submitMessage(sent.text, undefined, sent.messageId as MessageId);
  }, [failure?.action, sent, submitMessage]);

  return {
    failure,
    historyFailed: history === "failed",
    historyReady: history !== "loading",
    messages: shown,
    retry: failure?.action === "reload" ? session.resync : resend,
    /** Words that never became a turn, handed back so the person still has them. */
    returnedDraft: sent?.failure === "unsent" ? { key: sent.messageId, text: sent.text } : null,
    status: unseen ? ("ready" as const) : (turn?.stage ?? ("ready" as const)),
    backgroundStarting: unseen ? null : starting,
    stop: session.stop,
    submitMessage,
  };
}
