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
 * The one way on: Ask again, Send again, Reload. Beside what happened in a chat (`small`) it is
 * one shape wherever it stands, the small wash pill, a 28px pill (32 on a phone) of 14/20 500
 * words that takes a press 44px tall by any pointer: a money sheet often waits docked under it,
 * and keeps the one main action, in ink (2026-12-03 council: Ask again was ink, Send again wash).
 * The page's own (a chat that couldn't load) is the page's ink pill.
 */
function WayOn({
  failure,
  onRetry,
  small = false,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  /** Beside what happened, rather than the page's main action. */
  readonly small?: boolean;
}): ReactNode {
  if (!failure.action) return null;
  return (
    <Button
      className={cn(
        "flex-none",
        small && "before:absolute before:inset-x-0 before:-inset-y-2 sm:text-ui",
      )}
      onClick={onRetry}
      size={small ? "xs" : "sm"}
      type="button"
      variant={small ? "secondary" : "primary"}
    >
      {FAILURE_ACTIONS[failure.action]}
    </Button>
  );
}

/**
 * An answer that stopped ends on how it ended, one recovery line after everything it got to (its
 * words, their work), nearest the box: what happened in quiet words and the one thing to do as
 * the small wash pill, on the words' own edge. The chat's Auni comes down to it, a little bigger
 * and sorry (TurnMark), as it comes to words that may not have reached it: the doubt is where
 * Auni is. No red: the words and Auni's face say it.
 *
 *         The words it got to...
 *         [S] [W] 2 steps v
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
      <WayOn failure={failure} onRetry={onRetry} small />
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
      <WayOn failure={failure} onRetry={onRetry} small />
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
      <WayOn failure={failure} onRetry={onRetry} small />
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
