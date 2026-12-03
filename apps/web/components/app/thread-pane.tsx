"use client";

import type { MessageId, ThreadId } from "@auni/shared";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { requestComposerFocus } from "@/components/app/composer";
import { COMPOSER_DOCK_CLASS_NAME, ComposerStandin } from "@/components/app/composer-shell";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { TRANSCRIPT_COLUMN_CLASS_NAME } from "@/components/app/conversation-history-preview";
import { ConversationMessage, type MessageFailure } from "@/components/app/conversation-message";
import { DayRule, dayLabel } from "@/components/app/day-rule";
import { EmptyThread } from "@/components/app/empty-thread";
import { ChatComposer } from "@/components/app/composer-controls";
import { useThreads } from "@/components/app/use-threads";
import { failurePlace } from "@/components/app/thread-failure";
import { ChatLoadFailure, ThreadFailureNotice } from "@/components/app/thread-failure-notice";
import { AuniScope, useAuniReport } from "@/components/brand/director";
import { TurnBody } from "@/components/conversation/turn-body";
import { answersNothing, useHeldOffers } from "@/components/cards/app-wishes";
import { useThreadTranscript } from "@/components/app/use-thread-transcript";
import { BrainNeeded, useNoBrainYet } from "@/components/first-run/brain-needed";
import { SpareKey } from "@/components/first-run/spare-key";
import { TimelineSkeleton } from "@/components/ui/skeleton";
import { cardsToDock } from "@/components/cards/dock/dock-cards";
import { DockBoardProvider } from "@/components/cards/dock/dock-board";
import { MoneyDock } from "@/components/cards/dock/money-dock";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
  ConversationViewportFollow,
} from "@/components/ai-elements/conversation";
import { BoxLead } from "@/components/app/box-lead";
import { moneyProgress } from "@/components/places/attention";
import {
  answeredQuestion,
  createOptimisticUserMessage,
  editableExchange,
  messageQuestion,
  pendingAnswer,
  turnKeys,
  visibleThreadMessages,
} from "@/lib/conversation";
import { useSustained } from "@/lib/use-sustained";
import { cn } from "@/lib/utils";
import type { StickToBottomContext } from "use-stick-to-bottom";

/**
 * A place's one conversation, split by day: the transcript and the reply
 * box. The place around it draws the header and the money. It is one of Auni's places (an
 * AuniScope): what happens in it (the turn, a card, the hold, the owner typing) is its Auni's
 * mood, worn by the chat's one Auni (ThreadMarks), in the latest answer's margin.
 */
export function ThreadPane({
  threadId,
  placeholder,
}: {
  readonly threadId: ThreadId;
  readonly placeholder: string;
}) {
  return (
    <AuniScope id={`thread:${threadId}`}>
      <Conversing threadId={threadId} placeholder={placeholder} />
    </AuniScope>
  );
}

function Conversing({
  threadId,
  placeholder,
}: {
  readonly threadId: ThreadId;
  readonly placeholder: string;
}) {
  const search = useSearchParams();
  const linkedCard = search.get("status") ?? search.get("card");
  const { launch, settle: settleLaunch } = useConversationLaunch();
  const { readThread, refreshThreads, threads } = useThreads();
  const thread = threads.find(({ id }) => id === threadId);
  const money = moneyProgress(thread?.moving ?? null);
  const {
    failure,
    historyFailed,
    historyReady,
    messages,
    retry,
    returnedDraft,
    status,
    stop,
    submitMessage: sendTranscriptMessage,
    backgroundStarting,
  } = useThreadTranscript(threadId);
  // Read once the answer can be on screen; a history that fails to load leaves it unread.
  useReadWhileOpen(
    threadId,
    historyReady && !historyFailed && (thread?.unread ?? false),
    readThread,
  );
  const conversation = useRef<StickToBottomContext>(null);
  const [editing, setEditing] = useState<{
    readonly userMessageId: string;
    readonly text: string;
  } | null>(null);

  const initialLaunch = launch?.thread?.id === threadId ? launch : null;
  // A chat opened before its messages are here holds its frame: Auni, thinking, where the words
  // will be (TimelineSkeleton), and the box's still copy in its place, with no words in it (a box
  // that asks for words it can't send yet asks the owner whether to type). As the messages land
  // the words fade in and the live box takes the copy's place, so only its words appear. Only
  // the first read: a chat read again later keeps its box.
  const [firstRead, setFirstRead] = useState<"waiting" | "landing" | "here">(
    historyReady || initialLaunch ? "here" : "waiting",
  );
  if (firstRead === "waiting" && historyReady) setFirstRead("landing");
  const landing =
    firstRead === "landing" && "animate-in fade-in-0 duration-300 motion-reduce:animate-none";
  const persistedVisibleMessages = visibleThreadMessages(messages);
  const visibleMessages =
    persistedVisibleMessages.length > 0
      ? persistedVisibleMessages
      : initialLaunch
        ? [
            createOptimisticUserMessage(initialLaunch.messageId, initialLaunch.prompt, {
              sentAt: initialLaunch.startedAt,
            }),
          ]
        : [];

  const trailingMessage = visibleMessages.at(-1);

  const submitMessage = useCallback(
    async (...args: Parameters<typeof sendTranscriptMessage>) => {
      const [content, providedId, supersedesMessageId] = args;
      // Sending takes the reader to the end, wherever they had scrolled.
      void conversation.current?.scrollToBottom("instant");
      await sendTranscriptMessage(content, providedId ?? crypto.randomUUID(), supersedesMessageId);
    },
    [sendTranscriptMessage],
  );

  // The launch stage hands the chat over once its words are here, or once its turn has failed:
  // the failure is told here (the stage has nowhere to say it), and Auni is sorry on its line.
  // A chat that already shows more than the stage (its answer, or how it failed: its page came
  // after its turn moved on) takes over at once, never under the stage's fading copy.
  useEffect(() => {
    if (initialLaunch && (failure || messages.some(({ id }) => id === initialLaunch.messageId))) {
      settleLaunch(threadId, failure !== null || messages.at(-1)?.id !== initialLaunch.messageId);
    }
  }, [failure, initialLaunch, messages, settleLaunch, threadId]);

  const busy = status === "submitted" || status === "streaming";
  // With no AI to think with, a message's answer can only ask for one: it's drawn so from the send.
  const brainless = useNoBrainYet();
  // The answer a running turn will give, drawn from the send so its first words land in
  // a place that already exists: a quiet thinking line, then any steps, then words.
  // A turn core started before this visit heard it: only the thread's row says so. Held
  // a moment first, since that row also trails behind a turn this visit just watched end.
  const joinedLate = useSustained(
    status === "ready" &&
      thread?.state === "running" &&
      trailingMessage?.role !== "user" &&
      !backgroundStarting,
    1_000,
  );
  // Its "Working for 12s" counts from the owner's send, or from when core says the turn began.
  const answerToCome =
    trailingMessage?.role === "user" && (busy || initialLaunch || thread?.state === "running")
      ? pendingAnswer(trailingMessage)
      : (status === "ready" && (backgroundStarting || joinedLate)) ||
          (busy && trailingMessage?.metadata?.posted)
        ? pendingAnswer(null, thread?.runningSince)
        : null;
  const turns = answerToCome ? [...visibleMessages, answerToCome] : visibleMessages;
  // An answer and the stand-in drawn before it share a key, so the first words land in
  // the same component: its clock, folds and steps carry straight on.
  const keys = turnKeys(turns);
  // A turn Auni starts by itself (a move landed, a watch fired) is read from its start: the
  // follow stops at its beginning, with the end of what the owner was looking at still above
  // it, where following to the end would open a tall card on its last line. It holds until
  // the owner scrolls on or the next turn begins; the history as it loads is never held.
  const newest = keys.at(-1);
  const [newestSeen, setNewestSeen] = useState<string>();
  const [readFromStart, setReadFromStart] = useState<string>();
  if (historyReady && newest !== newestSeen) {
    const turn = turns.at(-1);
    const ownTurn = turn?.role === "assistant" && turn.metadata?.origin !== "human";
    setNewestSeen(newest);
    setReadFromStart(newestSeen !== undefined && ownTurn ? newest : undefined);
  }
  const readOn = useCallback(() => setReadFromStart(undefined), []);
  // A turn starting picks the end back up for a reader resting there; one who scrolled
  // away or opened something keeps their place.
  const turnLive = busy || Boolean(answerToCome);
  useEffect(() => {
    const view = conversation.current;
    if (turnLive && view?.isAtBottom) void view.scrollToBottom();
  }, [turnLive]);
  // A row whose live update was lost would keep saying "running" after the turn ended.
  useEffect(() => {
    if (!busy) return undefined;
    return () => void refreshThreads();
  }, [busy, refreshThreads]);
  const regenerable = busy ? null : editableExchange(visibleMessages);
  // Only a message still shown may be replaced; an edit left behind is dropped.
  const editingMessageId =
    editing && visibleMessages.some(({ id }) => id === editing.userMessageId)
      ? (editing.userMessageId as MessageId)
      : undefined;
  // Answered the moment anything follows it; an edit rewinds past it. Closed, it stays down
  // until the next question, and the words below still answer it.
  const [closedQuestionId, setClosedQuestionId] = useState<string | null>(null);
  // An answer saying no AI could think asks for one itself (BrainNeeded), not with a docked Try again.
  const question =
    busy || editingMessageId || trailingMessage?.metadata?.noBrain
      ? null
      : messageQuestion(trailingMessage);
  // Signed in, the message that found no AI goes again in its own place.
  const askAgainWithBrain = () => {
    if (regenerable)
      void submitMessage(
        regenerable.text,
        crypto.randomUUID(),
        regenerable.userMessageId as MessageId,
      );
  };
  const openQuestion = question?.id === closedQuestionId ? null : question;
  // With no AI to think, the ask for one is the way on, not a Try again. Anything else is told
  // where it happened: words that didn't reach Auni on the box they went back to (over any
  // question they answered, BoxLead), words that may not have under their own bubble, a turn
  // that stopped at the end of its answer, and a chat that couldn't be read as the chat itself.
  const shownFailure = failure && !trailingMessage?.metadata?.noBrain ? failure : null;
  const place = shownFailure ? failurePlace(shownFailure) : null;
  const told: MessageFailure | null = shownFailure
    ? { failure: shownFailure, onRetry: () => void retry() }
    : null;
  const boxFailure = place === "box" ? shownFailure : null;
  // A turn that stopped before saying anything has no answer to end: it ends on its own.
  const failedBeforeWords = place === "turn" && trailingMessage?.role === "user";
  // Anything told as failed, wherever it's told, is Auni's to be sorry for: the chat's one Auni
  // comes to where it is told (TurnMark), even to words under their own bubble.
  useAuniReport(shownFailure ? { kind: "failed" } : null);
  // The latest answer wears the chat's one Auni (an answer that ended before its words is drawn
  // on its own, below the turns, and wears it then). What core posted outside any turn (a move's
  // receipt, money arriving) is no answer of Auni's: the Auni stays where it is, never let go.
  // Nor is one that shows nothing, its only card drawn in a receipt above it (app-wishes.ts).
  const held = useHeldOffers();
  const newestAnswer = failedBeforeWords
    ? null
    : (turns.findLast(
        (message) =>
          message.role === "assistant" &&
          !message.metadata?.posted &&
          !answersNothing(message, held),
      )?.id ?? null);
  // Sending takes the reader to the end, once the words are on the page and again once what
  // became of them is (a failure told under them): the follow can lose a send whose words and
  // failure land in one frame, leaving both under the dock.
  const sent = trailingMessage?.role === "user" ? trailingMessage.id : null;
  useLayoutEffect(() => {
    if (sent) void conversation.current?.scrollToBottom("instant");
  }, [sent, place]);
  const askAgent = useCallback(
    async (prompt: string) => {
      if (busy) return false;
      await submitMessage(prompt);
      return true;
    },
    [busy, submitMessage],
  );

  // The money moment: a card waiting on the owner docks above the composer, not in
  // the thread; a message's cards join it once its words are all there.
  // Only an answer whose words are still arriving holds its cards back: a turn that has merely
  // started (Auni hearing how an allowed move went) leaves the card it answers in the dock.
  const writing =
    status === "streaming" && trailingMessage?.role === "assistant" ? trailingMessage : null;
  const dockCards = cardsToDock(turns, writing);
  // The owner has said more since the last card was made, and Auni is on it (or that answer
  // ended short): what it is doing now is the thing on screen, the cards one line each.
  const lastAsk = turns.findLastIndex(({ role }) => role === "user");
  const lastCard = turns.findLastIndex((turn) => cardsToDock([turn], null).length > 0);
  const stepDown = (turnLive || place === "turn") && lastAsk > lastCard;
  // The dock steps down for the answer to what the owner just said: that answer, and how it
  // ended if it stopped short, is the thing on screen, so the end of the chat is, once the dock
  // has its new room. The browser's own clamp of the scroll as the room shrinks would otherwise
  // read as the reader scrolling away, and the answer would grow unfollowed under the dock. A
  // turn Auni began itself keeps its start.
  useLayoutEffect(() => {
    if (stepDown && readFromStart === undefined)
      void conversation.current?.scrollToBottom("instant");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only stepping down moves it
  }, [stepDown, place]);
  const [pane, setPane] = useState<HTMLElement | null>(null);
  const [docked, setDocked] = useState<"move" | "ask" | null>(null);
  const dockThread = useCallback(
    () => ({
      viewport: conversation.current?.scrollRef.current ?? null,
      content: conversation.current?.contentRef.current ?? null,
    }),
    [],
  );

  // Keep resizing instant through the first history layout so opening an
  // uncached thread lands on its newest message instead of scrolling through older ones.
  const [smoothFollow, setSmoothFollow] = useState(historyReady);
  useEffect(() => {
    if (!historyReady || smoothFollow) return undefined;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setSmoothFollow(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [historyReady, smoothFollow]);

  return (
    <DockBoardProvider>
      <section ref={setPane} className="flex min-h-0 min-w-0 flex-1 flex-col" data-dock-pane="">
        <div className="relative flex min-h-0 flex-1 flex-col px-0 sm:px-5 sm:pb-4 lg:px-8 lg:pb-5">
          <Conversation
            contextRef={conversation}
            // Opening a thread lands on its end at once; only a live answer glides.
            resize={smoothFollow ? "smooth" : "instant"}
          >
            <ConversationContent
              className={cn(TRANSCRIPT_COLUMN_CLASS_NAME, landing)}
              data-timeline-loading={!historyReady || undefined}
              onReadOn={readOn}
            >
              {/* The chat's shape while its messages first load, once the wait is real. */}
              {!historyReady ? <TimelineSkeleton /> : null}
              {place === "chat" && told ? (
                <ChatLoadFailure failure={told.failure} onRetry={told.onRetry} />
              ) : visibleMessages.length === 0 &&
                historyReady &&
                !busy &&
                !answerToCome &&
                thread?.state !== "running" ? (
                <EmptyThread />
              ) : null}

              {turns.map((message, index) => {
                const standIn = message === answerToCome;
                // Money arriving, say, is no answer: a turn starting meanwhile is told by its own.
                const live =
                  standIn ||
                  (busy && message.id === trailingMessage?.id && !message.metadata?.posted);
                return (
                  <div
                    key={keys[index]}
                    className="min-w-0"
                    data-slot="conversation-turn"
                    data-owner-turn={message.role === "user" || undefined}
                    data-read-from-start={keys[index] === readFromStart || undefined}
                  >
                    {/* A watch's answer opens on its own rule, which says the day. */}
                    <DayRule
                      label={message.metadata?.fires ? null : dayLabel(message, turns[index - 1])}
                    />
                    {message.metadata?.noBrain ||
                    (standIn && brainless && message.metadata?.origin === "human") ? (
                      <BrainNeeded
                        latest={!busy && message.id === trailingMessage?.id}
                        onReady={askAgainWithBrain}
                      />
                    ) : (
                      <ConversationMessage
                        answering={answeredQuestion(turns, index)}
                        failure={
                          told &&
                          message.id === trailingMessage?.id &&
                          place === (message.role === "user" ? "bubble" : "turn")
                            ? // With no answer of Auni's above to bring the chat's Auni down,
                              // words that may not have reached it draw their own.
                              { ...told, alone: newestAnswer === null }
                            : null
                        }
                        threadId={threadId}
                        isStreaming={
                          status === "streaming" &&
                          message.role === "assistant" &&
                          index === visibleMessages.length - 1
                        }
                        message={message}
                        pending={live}
                        newest={message.id === newestAnswer}
                        onAskAgent={askAgent}
                        onEditMessage={
                          regenerable && !failure && message.id === regenerable.userMessageId
                            ? () => setEditing(regenerable)
                            : undefined
                        }
                        onRegenerate={
                          regenerable && !failure && index === visibleMessages.length - 1
                            ? () =>
                                void submitMessage(
                                  regenerable.text,
                                  crypto.randomUUID(),
                                  regenerable.userMessageId as MessageId,
                                )
                            : undefined
                        }
                      />
                    )}
                  </div>
                );
              })}
              {failedBeforeWords && told ? (
                <div className="pb-8">
                  <TurnBody
                    ending={<ThreadFailureNotice failure={told.failure} onRetry={told.onRetry} />}
                    text=""
                    turn={{ live: false, failed: true, newest: true }}
                  />
                </div>
              ) : null}
              {/* Money in, Auni offers the spare key here, wherever the owner is talking to it. */}
              {historyReady && !turnLive ? <SpareKey /> : null}
              {/* Room at the thread's foot for the whole dock, less 32px of the last turn's own
                  end: at the end of the thread its last turn's words stand 16px over the sheet,
                  one block with it (Auni is on their first line, not in the gap), however it
                  ends and however tall the sheet grows, so opening its details pushes the thread
                  up. */}
              <div
                aria-hidden
                data-dock-room=""
                className="h-[max(0px,calc(var(--money-dock,0px)-32px))] flex-none"
              />
            </ConversationContent>
            <ConversationViewportFollow />
            <ConversationScrollButton
              moving={money?.status === "now" ? money : null}
              onReadOn={readOn}
              style={{ bottom: "calc(0.5rem + var(--money-dock, 0px))" }}
            />
          </Conversation>

          <div className={COMPOSER_DOCK_CLASS_NAME}>
            {firstRead === "waiting" ? (
              <ComposerStandin />
            ) : (
              <ChatComposer
                threadId={threadId}
                // A card docked on the box is the thing to decide: the box is only words and Send.
                quiet={docked !== null}
                // The box starts afresh with the returned or edited words under the cursor; the
                // money sheet docked on it carries on.
                resetKey={editing?.userMessageId ?? returnedDraft?.key ?? threadId}
                // A waiting money card rises from behind the box's top edge (the money moment).
                dock={
                  <MoneyDock
                    cards={dockCards}
                    threadId={threadId}
                    pane={pane}
                    thread={dockThread}
                    linked={linkedCard}
                    stepDown={stepDown}
                    onDocked={setDocked}
                  />
                }
                // A linked card or open question gets the keyboard on arrival.
                autoFocus={historyReady && !openQuestion && (!linkedCard || editing !== null)}
                // With no AI to think with, a turn only asks for one: nothing is running to stop.
                busy={busy && !brainless}
                disabled={historyFailed}
                draftKey={threadId}
                initialMessage={editing?.text ?? returnedDraft?.text ?? ""}
                lead={
                  openQuestion || boxFailure ? (
                    <BoxLead
                      failure={boxFailure}
                      question={openQuestion}
                      onRetry={() => void retry()}
                      onCloseQuestion={({ id }) => {
                        setClosedQuestionId(id);
                        requestComposerFocus(threadId);
                      }}
                    />
                  ) : undefined
                }
                onStop={() => void stop()}
                onSubmit={async (content) => {
                  setEditing(null);
                  await submitMessage(content, crypto.randomUUID(), editingMessageId);
                }}
                placeholder={
                  openQuestion
                    ? "Or say something else"
                    : docked === "move"
                      ? "Ask about this move"
                      : placeholder
                }
                sendDisabled={!historyReady}
              />
            )}
          </div>
        </div>
      </section>
    </DockBoardProvider>
  );
}

/** An answer shown in the open thread is read once the page is in front of the person. */
function useReadWhileOpen(
  threadId: ThreadId,
  unread: boolean,
  readThread: (threadId: ThreadId) => void,
): void {
  useEffect(() => {
    if (!unread) return undefined;
    const readIfShown = () => {
      if (document.visibilityState === "visible") readThread(threadId);
    };
    readIfShown();
    document.addEventListener("visibilitychange", readIfShown);
    return () => document.removeEventListener("visibilitychange", readIfShown);
  }, [readThread, threadId, unread]);
}
