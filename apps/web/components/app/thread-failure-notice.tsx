"use client";

import type { ReactNode } from "react";

import { FAILURE_ACTIONS, type ThreadFailure } from "@/components/app/thread-failure";
import { Auni } from "@/components/brand/auni";
import { Tip } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * What happened, in a few words; what it means for the owner's money is one hover or tap away
 * on them (and read aloud after them), never a sentence under them.
 */
function Said({
  failure,
  className,
}: {
  readonly failure: ThreadFailure;
  readonly className?: string;
}) {
  const words = (
    <p className={cn("min-w-0", failure.money && "cursor-help", className)}>
      {failure.message}
      {failure.money ? <span className="sr-only">. {failure.money}</span> : null}
    </p>
  );
  return failure.money ? <Tip tip={failure.money}>{words}</Tip> : words;
}

/**
 * The one way on: Ask again, Send again, Reload. Where it is the page's only action it is the ink
 * pill; in a chat, under a card that may be waiting on the owner, it is the small wash pill
 * beside what happened (its touch target still 44px): unmistakably the thing to press, and still
 * the other way, so the card keeps the one main action, in ink.
 */
function WayOn({
  failure,
  onRetry,
  quiet = false,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  /** Words beside what happened, rather than the page's main action. */
  readonly quiet?: boolean;
}): ReactNode {
  if (!failure.action) return null;
  return (
    <Button
      className="flex-none"
      onClick={onRetry}
      size={quiet ? "xs" : "sm"}
      type="button"
      variant={quiet ? "secondary" : "primary"}
    >
      {FAILURE_ACTIONS[failure.action]}
    </Button>
  );
}

/**
 * An answer that stopped ends on how it ended, one recovery line right under its words: what
 * happened in quiet words and the one thing to do as a small pill, on the words' own edge. The
 * chat's Auni comes down to this line, a little bigger, at a loss (TurnMark): sorry for the
 * failure, never beside the words it got to. No red: the words and Auni's face say it.
 *
 *         ...the words it got to.
 *    (x)  Cut off mid-answer  ( Ask again )
 */
export function ThreadFailureNotice({
  failure,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
}) {
  return (
    <div
      className="flex min-h-6 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-ui"
      data-slot="turn-stopped"
      role="alert"
    >
      <Said failure={failure} className="text-ink-2" />
      <WayOn failure={failure} onRetry={onRetry} quiet />
    </div>
  );
}

/**
 * Words the owner sent that may not have reached Auni, said under their own bubble, as a phone
 * says a message didn't send: the few words, and Send again as the small pill at the bubble's
 * edge. Before them, the place the chat's one Auni comes to, small and sorry (TurnMark), from
 * beside its last answer: the doubt is where Auni is now. Where no Auni of the chat's can come
 * (`alone`: nothing of Auni's above yet), the line draws its own there.
 *
 *              [ Is now a good time to add more? ]
 *          (x) Maybe not sent  ( Send again )
 */
export function SentFailure({
  failure,
  onRetry,
  alone = false,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  readonly alone?: boolean;
}) {
  return (
    <div
      className="flex min-h-8 min-w-0 items-center justify-end gap-3 text-ui text-ink-2"
      role="alert"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className="flex size-6 flex-none items-center justify-center"
          data-mark-anchor="unsent"
        >
          {alone ? <Auni size={24} mood="sorry" /> : null}
        </span>
        <Said failure={failure} />
      </span>
      <WayOn failure={failure} onRetry={onRetry} quiet />
    </div>
  );
}

/**
 * Words that never reached Auni and went back into the box, said on the box: one line.
 */
export function BoxFailureNotice({
  failure,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
}) {
  return (
    <div
      className="flex min-h-8 min-w-0 items-center gap-2 ps-2 pe-1.5 text-caption text-ink-2"
      role="alert"
    >
      <Said failure={failure} className="flex-1 font-medium text-ink" />
      <WayOn failure={failure} onRetry={onRetry} quiet />
    </div>
  );
}

/** A chat whose words couldn't be read: Auni at a loss in the middle of it, and Reload. */
export function ChatLoadFailure({
  failure,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
}) {
  return (
    <div
      className="flex min-h-[45vh] flex-col items-center justify-center gap-4 px-6 text-center"
      role="alert"
    >
      <Auni size={48} mood="sorry" />
      <Said failure={failure} className="text-title text-ink" />
      <WayOn failure={failure} onRetry={onRetry} />
    </div>
  );
}
