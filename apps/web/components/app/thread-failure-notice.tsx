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
 * pill; in a chat, under a card that may be waiting on the owner, it is ink words in 500, quiet
 * beside what happened, so the card keeps the one main action.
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
      className={cn("flex-none", quiet && "px-3 text-ink")}
      onClick={onRetry}
      size="sm"
      type="button"
      variant={quiet ? "ghost" : "primary"}
    >
      {FAILURE_ACTIONS[failure.action]}
    </Button>
  );
}

/**
 * An answer that stopped, ended where it stopped by one quiet wash pill: Auni gone to `oops`,
 * what happened, and the one thing to do, in words. No red: the words and Auni's face say it.
 *
 *   ...the words it got to.
 *   ( (x) Stopped mid-answer   Ask again )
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
      className="flex min-h-11 w-fit max-w-full min-w-0 items-center gap-1 rounded-full bg-wash py-1 ps-3 pe-1 text-ui"
      data-slot="turn-stopped"
      role="alert"
    >
      <Auni size={20} state="oops" className="me-1.5 flex-none" />
      <Said failure={failure} className="text-ink-2" />
      <WayOn failure={failure} onRetry={onRetry} quiet />
    </div>
  );
}

/**
 * Words the owner sent that may not have reached Auni, said under their own faded bubble, as a
 * phone says a message didn't send: a few quiet words, and Send again in ink words beside them.
 */
export function SentFailure({
  failure,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
}) {
  return (
    <div
      className="-me-3 flex min-h-8 min-w-0 items-center justify-end gap-0.5 text-caption text-ink-2"
      role="alert"
    >
      <Said failure={failure} />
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
      <Auni size={48} state="oops" />
      <Said failure={failure} className="text-title text-ink" />
      <WayOn failure={failure} onRetry={onRetry} />
    </div>
  );
}
