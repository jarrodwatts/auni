// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineUserMessageRow.tsx and TimelineAssistantRows.tsx, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import "./conversation-message.css";

import {
  askSummary,
  type AskCardWire,
  type AutomationRuleId,
  type CardWire,
  type ThreadId,
} from "@auni/shared";
import { useQueries } from "@tanstack/react-query";
import { getToolName } from "ai";
import { CornerDownRight, Pencil, RefreshCw } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import { ConversationCards } from "@/components/app/conversation-cards";
import { TakesSplit } from "@/components/app/conversation-message-reading";
import type { ThreadFailure } from "@/components/app/thread-failure";
import { SentFailure, ThreadFailureNotice } from "@/components/app/thread-failure-notice";
import {
  CopyMessageAction,
  MessageActionsRow,
  MessageRowAction,
  MessageTimestamp,
} from "@/components/app/message-action-row";
import type { AskAgentHandler } from "@/components/cards/ask-agent";
import { doneTitle } from "@/components/cards/ask-face";
import {
  looksAtMoney,
  toolAppId,
  toolInputDetail,
  toolStepStatus,
} from "@/components/conversation/generic-activity-copy";
import { taskOf } from "@/components/brand/direction";
import { ToolStepIcon } from "@/components/conversation/step-row";
import { CARD_CLASS_NAME, TurnBody, type TurnActivity } from "@/components/conversation/turn-body";
import { Button } from "@/components/ui/button";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent } from "@/components/ui/message";
import {
  messageCards,
  messageText,
  type AuniQuestion,
  type AuniUiMessage,
} from "@/lib/conversation";
import { useShowThinking } from "@/components/places/stored-state";
import { FiredRule } from "@/components/watching/fired-rule";
import { WatchingLine } from "@/components/watching/watching-line";
import { messageTranscript } from "@/lib/message-transcript";
import { stepSites } from "@/lib/sources";
import { toolActivityTitle } from "@/lib/tool-copy";
import { actionKey, readAction } from "@/lib/data/actions";
import { portfolioReading, toolResult } from "@/lib/tool-results";
import { cn } from "@/lib/utils";

/** A failure the message is where of: the words that may not have arrived, the turn that stopped. */
export interface MessageFailure {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  /** No Auni of the chat's comes to it (nothing of Auni's above): it draws its own. */
  readonly alone?: boolean;
}

interface ConversationMessageProps {
  /** On a user message: the question Auni asked just before it, which it answers. */
  readonly answering?: AuniQuestion | null;
  /** The thread it's in, so the watches the agent set up open their sheet. */
  readonly threadId?: ThreadId;
  readonly message: AuniUiMessage;
  readonly isStreaming: boolean;
  /** The turn behind this answer is still running; live work stays open until it ends. */
  readonly pending?: boolean;
  /** The chat's latest answer: its Auni is the chat's own, live (TurnFacts.newest). */
  readonly newest?: boolean;
  /** Present only on the user message whose exchange may still be edited. */
  readonly onEditMessage?: () => void;
  /** Present only on the answer that may still be regenerated. */
  readonly onRegenerate?: () => void;
  /** Sends a follow-up the user chose from a card straight into the thread. */
  readonly onAskAgent?: AskAgentHandler;
  /** What went wrong with it, told on it. */
  readonly failure?: MessageFailure | null;
}

export function ConversationMessage({
  answering,
  failure = null,
  isStreaming,
  message,
  onAskAgent,
  onEditMessage,
  onRegenerate,
  pending = false,
  newest = false,
  threadId,
}: ConversationMessageProps) {
  const text = messageText(message);
  const [showThinking] = useShowThinking();
  // The asks drawn as what they set up once they went (keptAsSetUp), read live: a card in the
  // thread is how it was when it was made.
  const landed = useLanded(messageCards(message).filter(keepsAsSetUp));

  if (message.role !== "assistant") {
    const createdAt = message.metadata?.createdAt;
    return (
      // The owner's words, the only bubble in the chat. Their time and actions hang under it while
      // pointed at, in the room before the answer, so showing them moves nothing; words that may
      // not have reached Auni say so there instead, as a phone says a message didn't send, with
      // more room under them than an answer's end: a sheet docked on the box below is the next
      // thing, and Auni's sorry face there is about these words, never about the card.
      <Message
        align="end"
        className={cn(
          "flex-col items-end gap-1 data-[align=end]:flex-col",
          failure ? "pb-20" : "pb-8",
        )}
      >
        {answering?.question ? (
          // What the words answer, quiet over them; picked or typed, an answer is a message.
          <p className="me-1 flex max-w-[80%] min-w-0 items-center gap-1 text-caption text-ink-2">
            <CornerDownRight aria-hidden className="size-3 shrink-0" />
            <span className="truncate" dir="auto">
              {answering.question}
            </span>
          </p>
        ) : null}
        {text.length > 0 ? <OwnerWords text={text} /> : null}
        <ConversationCards cards={messageCards(message)} onAskAgent={onAskAgent} />
        {failure ? (
          <SentFailure failure={failure.failure} onRetry={failure.onRetry} alone={failure.alone} />
        ) : createdAt || text.length > 0 ? (
          <MessageActionsRow align="end" className="absolute end-1 bottom-1.5 gap-2">
            {createdAt ? <MessageTimestamp createdAt={createdAt} /> : null}
            <span className="flex items-center gap-0.5">
              {onEditMessage ? (
                <MessageRowAction label="Edit message" onClick={onEditMessage}>
                  <Pencil aria-hidden />
                </MessageRowAction>
              ) : null}
              {text.length > 0 ? <CopyMessageAction text={text} /> : null}
            </span>
          </MessageActionsRow>
        ) : null}
      </Message>
    );
  }

  const live = isStreaming || pending;
  const transcript = messageTranscript(message);
  const timeline = transcript.activities.filter(({ part }) =>
    part.type === "data-reasoning" ? showThinking : true,
  );
  const { hidden, routine } = keptAsSetUp(
    [...transcript.activities.flatMap(({ cards }) => cards), ...transcript.trailingCards],
    landed ?? new Set(),
    transcript.watches,
  );
  const shown = (cards: readonly CardWire[]) => cards.filter(({ id }) => !hidden.has(id));
  const trailingCards = shown(transcript.trailingCards);
  const placedCards = [
    ...transcript.activities.flatMap(({ cards }) => shown(cards)),
    ...trailingCards,
  ];
  const lastCardId = placedCards.at(-1)?.id;
  const { createdAt, failed, fires, stopped, workedMs } = message.metadata ?? {};
  // Watches wait while whether they are a routine's is still being read.
  const watches = landed ? transcript.watches : [];
  // An answer to the owner (their words, or a watch of theirs firing) whose only look was at
  // their money opens with how it is split (TakesSplit). One core started about a move (held,
  // landed) is about that move, which its receipt shows: its look stays in its step.
  const asked = message.metadata?.origin === "human" || fires !== undefined;
  const reading = !live && text.length > 0 && asked && onlyReadMoney(timeline);

  const activities = timeline.map(({ cards: made, key, madeCards, offset, part }): TurnActivity => {
    const cards = shown(made);
    const placed =
      cards.length > 0 ? (
        <ConversationCards
          cards={cards}
          retried={transcript.retried}
          // A card something later followed up on offers no follow-up of its own.
          onAskAgent={cards.some(({ id }) => id === lastCardId) ? onAskAgent : undefined}
        />
      ) : undefined;
    if (part.type === "data-reasoning")
      return { key, offset, thought: part.data.text, cards: placed };
    // A step that put up a card says nothing once done: the card is what it did.
    if (madeCards && part.state === "output-available") return { key, offset, cards: placed };
    const toolName = getToolName(part);
    const appId = toolAppId(toolName);
    const status = toolStepStatus(part.state, live);
    const done = part.state === "output-available";
    return {
      key,
      offset,
      cards: placed,
      step: {
        key,
        iconKey: appId ? `app:${appId}` : `tool:${toolName}`,
        icon: <ToolStepIcon toolName={toolName} />,
        status,
        title: toolActivityTitle(toolName, part.state),
        detail: status === "failed" ? null : toolInputDetail(toolName, part.input),
        found: done ? toolResult(toolName, part.output) : null,
        sites: done ? stepSites(toolName, part.input, part.output) : [],
        reads: taskOf(toolName) === "read",
        own: looksAtMoney(toolName),
      },
    };
  });

  return (
    <>
      {fires ? <FiredRule fires={fires} createdAt={createdAt} /> : null}
      {/* A turn that ended short ends on its way on (Ask again), which keeps clear of a sheet
          docked on the box below, as words that may not have reached Auni do. */}
      <Message align="start" className={cn("flex-col", failure ? "pb-14" : "pb-8")}>
        <MessageContent className="gap-0">
          <h3 className="sr-only">Auni</h3>
          <TurnBody
            activities={activities}
            lead={reading ? <TakesSplit /> : null}
            text={text}
            turn={{
              live,
              workedMs,
              stopped: stopped === true,
              failed: failed === true || failure !== null,
              newest,
            }}
            ending={
              failure ? (
                <ThreadFailureNotice failure={failure.failure} onRetry={failure.onRetry} />
              ) : null
            }
            meta={
              live ? null : (
                <MessageActionsRow align="start" className="gap-0.5">
                  <CopyMessageAction text={text} />
                  {onRegenerate ? (
                    <MessageRowAction label="Ask again" onClick={onRegenerate}>
                      <RefreshCw aria-hidden />
                    </MessageRowAction>
                  ) : null}
                  {createdAt ? <MessageTimestamp className="ms-1.5" createdAt={createdAt} /> : null}
                </MessageActionsRow>
              )
            }
            trailing={
              live ? null : (
                <>
                  {/* What the answer asks of the owner lands under its words once they're in. */}
                  {trailingCards.length > 0 ? (
                    <div className={cn(CARD_CLASS_NAME, "flex flex-col gap-2")}>
                      <ConversationCards
                        cards={trailingCards}
                        onAskAgent={onAskAgent}
                        retried={transcript.retried}
                      />
                    </div>
                  ) : null}
                  {/* What Auni now keeps sits on the cards' edge (on a phone, out under Auni with
                      the receipts, so the answer keeps one edge for its words and one for what
                      they made): a small thing the words made, never the answer's whole width. */}
                  {threadId && watches.length > 0 ? (
                    <div className={CARD_CLASS_NAME}>
                      <WatchingLine
                        threadId={threadId}
                        automationIds={watches}
                        {...(routine ? { routine } : {})}
                      />
                    </div>
                  ) : null}
                </>
              )
            }
          />
        </MessageContent>
      </Message>
    </>
  );
}

/**
 * The asks an answer had allowed that are drawn as what they set up, never also as a receipt of
 * the asking, so the thing shows once: Auto granted is the box's Auto chip (and the details'
 * budget), and a routine saved with the clock watch that runs it is that watch's chip, named for
 * the routine, with when it runs. Any other ask, or one that didn't go, keeps its receipt.
 */
function keptAsSetUp(
  cards: readonly CardWire[],
  landed: ReadonlySet<string>,
  watches: readonly AutomationRuleId[],
): { readonly hidden: ReadonlySet<string>; readonly routine: string | null } {
  const hidden = new Set<string>();
  let routine: string | null = null;
  for (const card of cards) {
    if (!keepsAsSetUp(card) || !landed.has(card.id)) continue;
    if (card.ask === "set_thread_autonomy") hidden.add(card.id);
    if (card.ask === "save_routine" && watches.length > 0) {
      hidden.add(card.id);
      const summary = askSummary(card.summary);
      routine = doneTitle(summary) ?? summary;
    }
  }
  return { hidden, routine };
}

/** An ask that, once it went, is drawn as what it set up (see keptAsSetUp). */
function keepsAsSetUp(card: CardWire): card is AskCardWire {
  return card.kind === "ask" && (card.ask === "set_thread_autonomy" || card.ask === "save_routine");
}

/** Which of these asks went, as core says now (the receipt's own live read, shared). */
function useLanded(asks: readonly AskCardWire[]): ReadonlySet<string> | null {
  const reads = useQueries({
    queries: asks.map(({ actionReference }) => ({
      queryKey: actionKey(actionReference),
      queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
        readAction(actionReference, signal),
    })),
  });
  // Until each is read, nothing is drawn of them either way (their receipts wait too).
  if (reads.some(({ isPending }) => isPending)) return null;
  return new Set(
    asks.flatMap((ask, index) => (reads[index]?.data?.status === "done" ? [ask.id] : [])),
  );
}

/**
 * Whether a turn's only look was at the owner's money: every step it took read the portfolio, and
 * none put up a card. False for a turn that looked anywhere else, or nowhere.
 */
function onlyReadMoney(timeline: ReturnType<typeof messageTranscript>["activities"]): boolean {
  let read = false;
  for (const { madeCards, part } of timeline) {
    if (part.type === "data-reasoning") continue;
    if (madeCards || part.state !== "output-available") return false;
    if (!portfolioReading(getToolName(part), part.output)) return false;
    read = true;
  }
  return read;
}

/** How tall the owner's words grow before they fold, with the rest a tap away. */
const FOLDS_PAST_PX = 176;

/**
 * Words on more than one line as wide as their longest line: a box of words wrapped at its
 * widest stays that wide, so a bubble round them would keep the room of the word that went to
 * the next line. Drawn first at the width they're given, then held to their lines.
 */
function hugLines(words: HTMLElement): void {
  words.style.width = "";
  const range = document.createRange();
  range.selectNodeContents(words);
  const lines = [...range.getClientRects()];
  if (lines.length < 2) return;
  const left = Math.min(...lines.map((line) => line.left));
  const right = Math.max(...lines.map((line) => line.right));
  words.style.width = `${Math.ceil(right - left) + 1}px`;
}

/**
 * The owner's words in their bubble: 80% of the lane at most, their own line breaks kept, wrapped
 * to leave no word alone on a last line ("went."), and once wrapped the bubble ends where its
 * longest line does, never where the word that didn't fit would have (hugLines). Words taller
 * than 176px fold to that, fading at the foot, with "Show full message" under them. Words that
 * may not have reached Auni stay whole ink: the line under them carries the doubt.
 */
function OwnerWords({ text }: { readonly text: string }) {
  const words = useRef<HTMLParagraphElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const element = words.current;
    if (!element) return undefined;
    const measure = () => setLong(element.scrollHeight > FOLDS_PAST_PX + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  // Read again whenever the lane the bubble is in changes width (never its own, which this sets).
  useLayoutEffect(() => {
    const element = words.current;
    const lane = element?.closest('[data-slot="bubble"]')?.parentElement;
    if (!element || !lane) return undefined;
    const hug = () => hugLines(element);
    hug();
    const observer = new ResizeObserver(hug);
    observer.observe(lane);
    return () => observer.disconnect();
  }, [text]);

  const folded = long && !open;
  return (
    <>
      <Bubble align="end" variant="muted">
        <BubbleContent className="text-ink">
          <p
            className={cn(
              "whitespace-pre-wrap text-pretty",
              folded && "auni-folded-words max-h-44 overflow-hidden",
            )}
            dir="auto"
            ref={words}
          >
            {text}
          </p>
        </BubbleContent>
      </Bubble>
      {long ? (
        <Button
          className="me-1"
          onClick={() => setOpen((was) => !was)}
          size="xs"
          type="button"
          variant="ghost"
        >
          {open ? "Show less" : "Show full message"}
        </Button>
      ) : null}
    </>
  );
}
