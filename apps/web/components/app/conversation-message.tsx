// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineUserMessageRow.tsx and TimelineAssistantRows.tsx, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import "./conversation-message.css";

import type { ThreadId } from "@auni/shared";
import { getToolName } from "ai";
import { CornerDownRight, Pencil, RefreshCw } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import { ConversationCards } from "@/components/app/conversation-cards";
import {
  CopyMessageAction,
  MessageActionsRow,
  MessageRowAction,
  MessageTimestamp,
} from "@/components/app/message-action-row";
import type { AskAgentHandler } from "@/components/cards/ask-agent";
import {
  toolAppId,
  toolInputDetail,
  toolStepStatus,
} from "@/components/conversation/generic-activity-copy";
import { ToolStepIcon } from "@/components/conversation/step-row";
import { TurnBody, type TurnActivity } from "@/components/conversation/turn-body";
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
import { toolResult } from "@/lib/tool-results";
import { cn } from "@/lib/utils";

interface ConversationMessageProps {
  /** On a user message: the question Auni asked just before it, which it answers. */
  readonly answering?: AuniQuestion | null;
  /** The thread it's in, so the watches the agent set up open their sheet. */
  readonly threadId?: ThreadId;
  readonly message: AuniUiMessage;
  readonly isStreaming: boolean;
  /** The turn behind this answer is still running; live work stays open until it ends. */
  readonly pending?: boolean;
  /** Present only on the user message whose exchange may still be edited. */
  readonly onEditMessage?: () => void;
  /** Present only on the answer that may still be regenerated. */
  readonly onRegenerate?: () => void;
  /** Sends a follow-up the user chose from a card straight into the thread. */
  readonly onAskAgent?: AskAgentHandler;
}

export function ConversationMessage({
  answering,
  isStreaming,
  message,
  onAskAgent,
  onEditMessage,
  onRegenerate,
  pending = false,
  threadId,
}: ConversationMessageProps) {
  const text = messageText(message);
  const [showThinking] = useShowThinking();

  if (message.role !== "assistant") {
    const createdAt = message.metadata?.createdAt;
    return (
      // The owner's words, the only bubble in the chat, with their time and actions under it.
      <Message align="end" className="flex-col items-end gap-1 pb-4 data-[align=end]:flex-col">
        {answering?.question ? (
          // What the words answer, quiet over them; picked or typed, an answer is a message.
          <p className="me-1 flex max-w-[80%] min-w-0 items-center gap-1 text-caption text-muted-foreground">
            <CornerDownRight aria-hidden className="size-3 shrink-0" />
            <span className="truncate" dir="auto">
              {answering.question}
            </span>
          </p>
        ) : null}
        {text.length > 0 ? <OwnerWords text={text} /> : null}
        <ConversationCards cards={messageCards(message)} onAskAgent={onAskAgent} />
        {createdAt || text.length > 0 ? (
          <MessageActionsRow align="end" className="w-full max-w-[80%] gap-2 pe-1">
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
  const placedCards = [
    ...transcript.activities.flatMap(({ cards }) => cards),
    ...transcript.trailingCards,
  ];
  const lastCardId = placedCards.at(-1)?.id;
  const { createdAt, failed, fires, stopped, workedMs } = message.metadata ?? {};
  const began = createdAt ? Date.parse(createdAt) : Number.NaN;

  const activities = timeline.map(({ cards, key, madeCards, offset, part }): TurnActivity => {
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
      },
    };
  });

  return (
    <>
      {fires ? <FiredRule fires={fires} createdAt={createdAt} /> : null}
      <Message align="start" className="flex-col pb-4">
        <MessageContent className="gap-0">
          <h3 className="sr-only">Auni</h3>
          <TurnBody
            activities={activities}
            text={text}
            turn={{
              live,
              startedAt: Number.isNaN(began) ? null : began,
              workedMs,
              stopped: stopped === true,
              failed: failed === true,
              createdAt,
            }}
            meta={
              live ? null : (
                <MessageActionsRow align="start" className="-ms-1 mt-1.5 gap-1">
                  <CopyMessageAction text={text} />
                  {onRegenerate ? (
                    <MessageRowAction label="Ask again" onClick={onRegenerate}>
                      <RefreshCw aria-hidden />
                    </MessageRowAction>
                  ) : null}
                  {createdAt ? <MessageTimestamp className="ms-1" createdAt={createdAt} /> : null}
                </MessageActionsRow>
              )
            }
            trailing={
              live ? null : (
                <>
                  {/* What the answer asks of the owner lands under its words once they're in. */}
                  <ConversationCards
                    cards={transcript.trailingCards}
                    onAskAgent={onAskAgent}
                    retried={transcript.retried}
                  />
                  {threadId && transcript.watches.length > 0 ? (
                    <WatchingLine threadId={threadId} automationIds={transcript.watches} />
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

/** How tall the owner's words grow before they fold, with the rest a tap away (T3's max-h-44). */
const FOLDS_PAST_PX = 176;

/**
 * The owner's words in their bubble: 80% of the lane at most, their own line breaks kept. Words
 * taller than 176px fold to that, fading at the foot, with "Show full message" under them.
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

  const folded = long && !open;
  return (
    <>
      <Bubble align="end" variant="muted">
        <BubbleContent className="text-foreground">
          <p
            className={cn(
              "whitespace-pre-wrap",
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
