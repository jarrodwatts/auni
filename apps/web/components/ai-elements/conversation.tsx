// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineOverlays.tsx's scroll pill, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import "./conversation.css";

import { ArrowDown } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import {
  StickToBottom,
  useStickToBottomContext,
  type GetTargetScrollTop,
} from "use-stick-to-bottom";

import { ProgressRing } from "@/components/motion/progress-ring";
import { REDUCED_MOTION, useMediaQuery } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";

/**
 * How much of what came before stays in view above a turn read from its start, in pixels: a
 * glimpse, so the rest of the window, on a phone too, goes to the new turn as it arrives.
 */
const KEPT_ABOVE = 24;
/** As close to the end, in pixels, as the library counts as there. */
const NEAR = 70;

/**
 * Where the follow stops. The end, unless a turn is marked to be read from its start
 * (`data-read-from-start`): then it follows that turn as it grows only until its beginning
 * reaches the top of the window, so a tall card that arrives whole is met at its heading and
 * not at its last line, and a card that arrives below words is brought up as far as the window
 * allows. Either way the owner's newest message (`data-owner-turn`) is in view whole or not at
 * all: an answer a little taller than the room under it would otherwise leave a sliver of their
 * words under the header, so the follow stops short with all of them in view until the answer
 * has grown past them. A docked money sheet's room moves every stop up by itself.
 */
export const followTo: GetTargetScrollTop = (end, { contentElement }) => {
  const origin = contentElement.getBoundingClientRect().top;
  const span = (element: Element | null | undefined) => {
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return { start: box.top - origin, end: box.bottom - origin };
  };
  const turn = span(contentElement.querySelector("[data-read-from-start]"));
  const target = turn ? Math.min(end, turn.start - KEPT_ABOVE) : end;
  const own = span([...contentElement.querySelectorAll("[data-owner-turn]")].at(-1));
  // A money sheet docked over the thread's foot takes that room (`data-dock-room`), and the
  // thread rides up with its top edge: the stop is where it would be with no sheet, moved up by
  // the room, so a sheet opening its details pushes Auni's last words up rather than over them.
  const room = span(contentElement.querySelector("[data-dock-room]"));
  const docked = room ? room.end - room.start : 0;
  const bare = target - docked;
  return own && bare > own.start - KEPT_ABOVE && bare < own.end
    ? Math.min(target, own.start - KEPT_ABOVE + docked)
    : target;
};

/**
 * A transcript that keeps the newest words in view, the way AI Elements' Conversation
 * does: it follows the answer as it grows, lets go the moment the reader scrolls up,
 * and takes them back to the end when they send or tap the jump control.
 */
export function Conversation({
  children,
  className,
  resize = "smooth",
  ...props
}: ComponentProps<typeof StickToBottom>) {
  const reduced = useMediaQuery(REDUCED_MOTION);
  return (
    <StickToBottom
      className={cn("relative flex min-h-0 flex-1 flex-col overflow-y-hidden", className)}
      initial="instant"
      resize={reduced ? "instant" : resize}
      role="log"
      targetScrollTop={followTo}
      {...props}
    >
      {children}
    </StickToBottom>
  );
}

const TRANSCRIPT_CONTROLS = "button, a[href], summary, [role='button']";

export function ConversationContent({
  className,
  onReadOn,
  ...props
}: ComponentProps<typeof StickToBottom.Content> & {
  /** The reader scrolls on from a turn the follow stopped at the start of (see followTo). */
  readonly onReadOn?: () => void;
}) {
  const { state, stopScroll } = useStickToBottomContext();
  // Pressing a control in the transcript is the reader taking over: whatever it opens
  // stays in view instead of being followed past. Sending or the jump control resumes.
  const takeOver = (event: { readonly target: EventTarget }) => {
    if (event.target instanceof Element && event.target.closest(TRANSCRIPT_CONTROLS)) stopScroll();
  };
  // So is scrolling on from a turn met at its start: the place is theirs from here, and the
  // jump control offers the rest. At the true end there is nothing to let go of.
  const readOn = () => {
    if (state.calculatedTargetScrollTop >= state.targetScrollTop) return;
    stopScroll();
    onReadOn?.();
  };
  return (
    <StickToBottom.Content
      onKeyDownCapture={takeOver}
      onPointerDownCapture={takeOver}
      onTouchMoveCapture={readOn}
      onWheelCapture={readOn}
      // Rows keep their own room (tight inside a turn, 32px under each), which ends the list too;
      // the jump control floats over that end when it shows. A chat shorter than the window
      // sits at its foot, by the box, the room it doesn't need above it: the newest words are
      // always where the eye is, never across a gap from the box.
      className={cn("flex min-h-full flex-col justify-end", className)}
      data-slot="conversation-content"
      // The library leaves both axes to scroll; a transcript only ever scrolls down, so a
      // card's edge poking past the column can't put a sideways bar under the words. Its foot
      // fades clear under the jump control while that shows (auni-transcript in globals.css).
      scrollClassName="auni-transcript min-h-0 min-w-0 overflow-x-hidden overflow-y-auto scrollbar-thin overscroll-contain"
      {...props}
    />
  );
}

/**
 * The library follows its content growing, and leaves three things. Its window shrinking from
 * below: the reply box growing a line or docking replies would otherwise cover whatever sat at
 * the window's foot, the last card's buttons among them. Followed to the end, the view goes
 * back to the end; held anywhere else (the owner tapped into a card, which lets go of the
 * follow), it moves up by what the window lost, so that foot stays in sight above the dock.
 * Its window growing: the browser pulls a view at the end up by what it gained, which the
 * library takes for the reader scrolling away, and then follows nothing after (the box's Stop
 * taking Send's place as a message goes did it, leaving the message and Auni's answer under the
 * dock): a view at the end stays at the end.
 * And its content shrinking above a turn met at its start (a card over it folding to its
 * receipt), which would slide that turn up and away: the view goes back to its start.
 */
export function ConversationViewportFollow() {
  const { contentRef, scrollRef, scrollToBottom, state } = useStickToBottomContext();

  useEffect(() => {
    const viewport = scrollRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    let height = viewport.clientHeight;
    const frame = new ResizeObserver(() => {
      const lost = height - viewport.clientHeight;
      height = viewport.clientHeight;
      if (lost === 0) return;
      if (!state.isAtBottom) {
        if (lost > 0) viewport.scrollTop += lost;
        return;
      }
      // Grown, the view is set where the browser's clamp put it, through the library, which
      // marks that place as its own: the scroll event the clamp sends next frame is then not
      // read as the reader leaving the end.
      if (lost < 0) state.scrollTop = state.calculatedTargetScrollTop;
      else void scrollToBottom("instant");
    });
    const words = new ResizeObserver(() => {
      const start = state.calculatedTargetScrollTop;
      if (state.isAtBottom && start < state.targetScrollTop && state.scrollTop > start)
        state.scrollTop = start;
    });
    frame.observe(viewport);
    words.observe(content);
    return () => {
      frame.disconnect();
      words.disconnect();
    };
  }, [contentRef, scrollRef, scrollToBottom, state]);

  return null;
}

/** Legs of money through, of all of them, while some are still on their way. */
interface MovingMoney {
  readonly done: number;
  readonly total: number;
}

/**
 * The way back to the newest words: a round paper button in a band of its own at the foot of the
 * chat, above the box (conversation.css), on the float shadow, shown once the owner has scrolled
 * away from it. While the chat's money moves, the
 * move's ring takes the chevron's place. Pressing it never takes the box's focus.
 */
export function ConversationScrollButton({
  className,
  moving = null,
  onReadOn,
  ...props
}: ComponentProps<"button"> & {
  readonly moving?: MovingMoney | null;
  /** The reader jumps on from a turn the follow stopped at the start of (see followTo). */
  readonly onReadOn?: () => void;
}) {
  const { contentRef, isAtBottom, scrollRef, scrollToBottom, state } = useStickToBottomContext();
  const reduced = useMediaQuery(REDUCED_MOTION);
  // The library takes a turn met at its start for the end, so the control looks for itself
  // whether more of that turn lies below the window.
  const [more, setMore] = useState(false);
  useEffect(() => {
    const viewport = scrollRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;
    const look = () =>
      setMore(
        state.targetScrollTop - Math.max(state.calculatedTargetScrollTop, state.scrollTop) > NEAR,
      );
    const observer = new ResizeObserver(look);
    observer.observe(content);
    viewport.addEventListener("scroll", look, { passive: true });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", look);
    };
  }, [contentRef, scrollRef, state]);
  const atEnd = isAtBottom && !more;

  return (
    <button
      aria-hidden={atEnd || undefined}
      aria-label={moving ? "Scroll to end. Moving your money" : "Scroll to end"}
      className={cn(
        "auni-touch-target absolute inset-s-1/2 bottom-2 z-10 grid size-9 -translate-x-1/2 cursor-pointer place-items-center rounded-full bg-sheet text-ink shadow-float transition-opacity duration-150 ease-standard focus-ring rtl:translate-x-1/2",
        "data-[at-bottom=true]:pointer-events-none data-[at-bottom=true]:opacity-0 motion-reduce:transition-none",
        className,
      )}
      data-at-bottom={atEnd}
      data-slot="conversation-scroll-button"
      // The box keeps the keyboard: a tap here only scrolls.
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => {
        onReadOn?.();
        void scrollToBottom(reduced ? "instant" : undefined);
      }}
      tabIndex={atEnd ? -1 : undefined}
      type="button"
      {...props}
    >
      {moving ? (
        <ProgressRing done={moving.done} total={moving.total} status="now" />
      ) : (
        <ArrowDown aria-hidden className="size-4" />
      )}
    </button>
  );
}
