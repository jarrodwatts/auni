"use client";

import "./conversation-launch-stage.css";

import { useLayoutEffect, useRef } from "react";

import { Composer } from "@/components/app/composer";
import { COMPOSER_DOCK_CLASS_NAME } from "@/components/app/composer-shell";
import { ConversationHistoryPreview } from "@/components/app/conversation-history-preview";
import { ConversationMessage } from "@/components/app/conversation-message";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { AuniScope } from "@/components/brand/director";
import { BrainNeeded, useNoBrainYet } from "@/components/first-run/brain-needed";
import { CHAT_PLACEHOLDER } from "@/components/places/chat-place";
import { PlaceHeader } from "@/components/places/place-header";
import { createOptimisticUserMessage, pendingAnswer } from "@/lib/conversation";
import { reducedMotion, springTo } from "@/lib/motion";

/**
 * The first moment of a new chat, held over the place while it starts: the question sent, Auni
 * on it, and the reply box riding down from where it stood on the new take into the dock. Drawn
 * identically to the thread underneath so the handover is invisible.
 */
export function ConversationLaunchStage() {
  const { launch } = useConversationLaunch();
  const brainless = useNoBrainYet();
  const stage = useRef<HTMLElement>(null);
  const composerDockRef = useRef<HTMLDivElement>(null);
  const carried = launch?.carried ?? null;
  const launchId = launch?.id ?? null;
  const composerFromTop = launch?.composerFromTop ?? null;

  useLayoutEffect(() => {
    if (carried && stage.current) carried.arrive(stage.current);
  }, [carried]);

  // The box rides down from where it stood on the new take into the chat's dock, on the settle
  // spring, from the very spot it was sent from.
  useLayoutEffect(() => {
    const dock = composerDockRef.current;
    if (!dock || carried || composerFromTop === null || reducedMotion()) return;
    const target = dock.querySelector("form") ?? dock;
    const dy = composerFromTop - target.getBoundingClientRect().top;
    if (Math.abs(dy) < 2 || typeof dock.animate !== "function") return;
    void springTo(dock, { y: dy }, { y: 0 });
  }, [carried, composerFromTop, launchId]);

  if (!launch) return null;
  const message = createOptimisticUserMessage(launch.messageId, launch.prompt, {
    sentAt: launch.startedAt,
  });
  const placed = launch.thread;
  // The box invites what the chat it opens into will, once that chat is known.
  const placeholder = placed ? CHAT_PLACEHOLDER : "";

  return (
    // Its answer's Auni is the one the owner was just talking to: the new take's, then its chat's.
    <AuniScope id={placed ? `thread:${placed.id}` : "new"}>
      <section
        ref={stage}
        aria-label="Starting conversation"
        // The landing has already said the chat is starting.
        aria-live={carried ? undefined : "polite"}
        data-carried={carried ? "" : undefined}
        data-phase={launch.phase}
        className="auni-conversation-launch absolute inset-0 z-30 flex h-full min-w-0 flex-col overflow-hidden bg-paper"
        role={carried ? undefined : "status"}
      >
        {/* Once started, it wears the header of the chat it opens into, arriving softly. */}
        <PlaceHeader
          className="auni-conversation-launch-header"
          icon={null}
          preview
          title={
            placed ? (
              <span key={placed.id} className="auni-segment-reveal">
                {placed.title}
              </span>
            ) : (
              ""
            )
          }
        />

        <div className="flex min-h-0 flex-1 flex-col px-0 sm:px-5 sm:pb-4 lg:px-8 lg:pb-5">
          <ConversationHistoryPreview>
            <div className="auni-conversation-launch-message min-w-0" data-slot="conversation-turn">
              <ConversationMessage isStreaming={false} message={message} />
            </div>
            {/* The answer to come, drawn identically to the live thread before any step arrives. */}
            <div
              className="auni-conversation-launch-thinking min-w-0"
              data-slot="conversation-turn"
            >
              {brainless ? (
                <BrainNeeded latest={false} onReady={() => undefined} />
              ) : (
                <ConversationMessage
                  isStreaming={false}
                  message={pendingAnswer(message)}
                  pending
                  newest
                />
              )}
            </div>
          </ConversationHistoryPreview>

          <div
            ref={composerDockRef}
            aria-hidden
            inert
            className={`auni-conversation-launch-composer ${COMPOSER_DOCK_CLASS_NAME}`}
          >
            <Composer
              busy={!brainless}
              draftKey="launch"
              onStop={() => undefined}
              onSubmit={() => undefined}
              placeholder={placeholder}
            />
          </div>
        </div>
      </section>
    </AuniScope>
  );
}
