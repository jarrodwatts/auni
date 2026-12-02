"use client";

import "./conversation-launch-stage.css";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Composer } from "@/components/app/composer";
import { COMPOSER_DOCK_CLASS_NAME } from "@/components/app/composer-shell";
import { ConversationHistoryPreview } from "@/components/app/conversation-history-preview";
import { ConversationMessage } from "@/components/app/conversation-message";
import { MarkRank } from "@/components/conversation/turn-mark";
import { useConversationLaunch } from "@/components/app/conversation-launch-context";
import { Auni } from "@/components/brand/auni";
import { AuniScope, useAuni } from "@/components/brand/director";
import { HERO_AUNI } from "@/components/first-run/stage";
import { BrainNeeded, useNoBrainYet } from "@/components/first-run/brain-needed";
import { CHAT_PLACEHOLDER } from "@/components/places/chat-place";
import { PlaceHeader } from "@/components/places/place-header";
import { createOptimisticUserMessage, pendingAnswer } from "@/lib/conversation";
import { durations, easings, reducedMotion, springTo } from "@/lib/motion";

import type { HeroRect } from "./conversation-launch-context";

/**
 * The first moment of a new chat, held over the place while it starts: the question sent, Auni
 * on it, and the reply box riding down from where it stood on the new take into the dock, the
 * question and the answer to come riding with it, over it, so the box never passes over them.
 * Drawn identically to the thread underneath so the handover is invisible.
 */
export function ConversationLaunchStage() {
  const { launch } = useConversationLaunch();
  const brainless = useNoBrainYet();
  const stage = useRef<HTMLElement>(null);
  const composerDockRef = useRef<HTMLDivElement>(null);
  const ride = useRef<HTMLDivElement>(null);
  const carried = launch?.carried ?? null;
  const launchId = launch?.id ?? null;
  const composerFromTop = launch?.composerFromTop ?? null;

  useLayoutEffect(() => {
    if (carried && stage.current) carried.arrive(stage.current);
  }, [carried]);

  // The box rides down from where it stood on the new take into the chat's dock, on the settle
  // spring, from the very spot it was sent from, and what's over it rides with it.
  useLayoutEffect(() => {
    const dock = composerDockRef.current;
    const riding = ride.current;
    if (!dock || !riding || carried || composerFromTop === null || reducedMotion()) return;
    const target = dock.querySelector("form") ?? dock;
    const dy = composerFromTop - target.getBoundingClientRect().top;
    if (Math.abs(dy) < 2 || typeof riding.animate !== "function") return;
    void springTo(riding, { y: dy }, { y: 0 });
  }, [carried, composerFromTop, launchId]);

  if (!launch) return null;
  const message = createOptimisticUserMessage(launch.messageId, launch.prompt, {
    sentAt: launch.startedAt,
  });
  const placed = launch.thread;
  // The box invites what the chat it opens into will, once that chat is known.
  const placeholder = placed ? CHAT_PLACEHOLDER : "";

  return (
    // Its answer's Auni is the one the owner was just talking to: the new take's, then its chat's,
    // the chat's own mark, which goes on into the chat beneath as the stage hands over.
    <AuniScope id={placed ? `thread:${placed.id}` : "new"}>
      <MarkRank value={launch.phase === "settled" || launch.phase === "cancelled" ? -1 : 1}>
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

          <div
            ref={ride}
            className="flex min-h-0 flex-1 flex-col px-0 sm:px-5 sm:pb-4 lg:px-8 lg:pb-5"
          >
            <ConversationHistoryPreview>
              <div
                className="auni-conversation-launch-message min-w-0"
                data-slot="conversation-turn"
              >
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
      </MarkRank>
    </AuniScope>
  );
}

/** How long the take's Auni takes to fly from its question into the chat's turn mark. */
const FLIGHT_MS = 560;

/**
 * As a take is sent, its Auni (the new take's 72px hero, listening) flies from where it stood
 * into the chat's 20px turn mark, already thinking: one Auni the owner sees go from the question
 * to the answer, never a cut. It outlives the launch stage (which fades as the chat beneath takes
 * over), going to whichever turn mark is drawn, and the mark shows only once it has landed.
 *
 *     (o)                          ...
 *   What's your take?    ──▶    (o) Thinking
 */
export function HeroFlight() {
  const { launch } = useConversationLaunch();
  const [flight, setFlight] = useState<{
    readonly id: string;
    readonly from: HeroRect;
  } | null>(null);
  const [flown, setFlown] = useState<string | null>(null);
  const [scope, setScope] = useState("new");
  if (launch?.heroFrom && launch.id !== flown && flight?.id !== launch.id) {
    setFlown(launch.id);
    setFlight(reducedMotion() ? null : { id: launch.id, from: launch.heroFrom });
  }
  const placed = launch?.thread ? `thread:${launch.thread.id}` : null;
  if (placed && placed !== scope) setScope(placed);
  if (!flight || typeof document === "undefined") return null;
  return createPortal(
    <AuniScope id={scope}>
      <Flight key={flight.id} from={flight.from} onLanded={() => setFlight(null)} />
    </AuniScope>,
    document.body,
  );
}

/**
 * Where the take's Auni lands: the launch stage's turn mark while the stage is up (it is what the
 * owner sees), then the chat's own, which stands where the stage's did.
 */
const landingMark = (): HTMLElement | null =>
  document.querySelector<HTMLElement>(
    '.auni-conversation-launch:not([data-phase="settled"],[data-phase="cancelled"]) [data-turn-mark]',
  ) ??
  [...document.querySelectorAll<HTMLElement>("[data-turn-mark]")].find(
    (mark) => mark.getBoundingClientRect().height > 0,
  ) ??
  null;

const outQuart = (t: number) => 1 - (1 - t) ** 4;

function Flight({ from, onLanded }: { readonly from: HeroRect; readonly onLanded: () => void }) {
  const direction = useAuni();
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onLanded);
  useLayoutEffect(() => {
    done.current = onLanded;
  });
  useLayoutEffect(() => {
    const flying = box.current;
    if (!flying) return undefined;
    const marks = new Set<HTMLElement>();
    // Every turn mark waits, unseen, for the Auni flying to it.
    const hide = () => {
      for (const mark of document.querySelectorAll<HTMLElement>("[data-turn-mark]")) {
        marks.add(mark);
        mark.style.opacity = "0";
      }
    };
    const start = performance.now();
    const fromX = from.left + from.width / 2;
    const fromY = from.top + from.height / 2;
    const place = (x: number, y: number, scale: number) => {
      flying.style.transform = `translate(${x - HERO_AUNI / 2}px, ${y - HERO_AUNI / 2}px) scale(${scale})`;
    };
    place(fromX, fromY, from.width / HERO_AUNI);
    hide();
    let frame = 0;
    let landed = false;
    const tick = (now: number) => {
      if (!landed) hide();
      const u = Math.min(1, (now - start) / FLIGHT_MS);
      const mark = landingMark()?.querySelector("svg")?.getBoundingClientRect();
      if (!mark) {
        // No mark drawn yet: it waits where it is, a moment at most.
        if (landed) return;
        if (now - start < FLIGHT_MS * 2) frame = requestAnimationFrame(tick);
        else land();
        return;
      }
      // Sideways first, then down: it comes down the answer's margin to its line, never over words.
      const sideways = outQuart(Math.min(1, u * 1.4));
      const e = outQuart(u);
      const toX = mark.left + mark.width / 2;
      const toY = mark.top + mark.height / 2;
      const fromScale = from.width / HERO_AUNI;
      place(
        fromX + (toX - fromX) * sideways,
        fromY + (toY - fromY) * e,
        fromScale + (mark.width / HERO_AUNI - fromScale) * e,
      );
      // Landed, it stays on the mark (which may still be moving) while the two cross-fade.
      if (u < 1 || landed) frame = requestAnimationFrame(tick);
      else land();
    };
    // Landed: the mark takes over where it came down, the one fading into the other.
    const land = () => {
      landed = true;
      frame = requestAnimationFrame(tick);
      const fade = {
        duration: durations.instant,
        easing: easings.standard,
        fill: "forwards" as const,
      };
      flying.animate([{ opacity: 1 }, { opacity: 0 }], fade);
      for (const mark of marks) {
        mark.style.opacity = "";
        if (typeof mark.animate === "function")
          mark.animate([{ opacity: 0 }, { opacity: 1 }], { ...fade, fill: "none" });
      }
      window.setTimeout(() => done.current(), durations.instant);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      for (const mark of marks) mark.style.opacity = "";
    };
  }, [from]);
  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-50 origin-center will-change-transform"
    >
      <Auni size={HERO_AUNI} {...direction} />
    </div>
  );
}
