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
function Said({ failure, className }: { readonly failure: ThreadFailure; readonly className?: string }) {
  const words = (
    <p className={cn("min-w-0", failure.money && "cursor-help", className)}>
      {failure.message}
      {failure.money ? <span className="sr-only">. {failure.money}</span> : null}
    </p>
  );
  return failure.money ? <Tip tip={failure.money}>{words}</Tip> : words;
}

/** The one way on, as the main action: Ask again, Send again, Reload. */
function WayOn({
  failure,
  onRetry,
  quiet = false,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  /** Beside the owner's own words, a wash pill: their message is the thing, not the button. */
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
 * Something on a page that didn't work, as one quiet wash row: what happened, and the one thing
 * to do. No red mark before it: the words say it.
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
      className="flex min-h-14 min-w-0 items-center gap-3 rounded-stage bg-wash py-2 ps-4 pe-2 text-ui"
      role="alert"
    >
      <Said failure={failure} className="flex-1 font-medium text-ink" />
      <WayOn failure={failure} onRetry={onRetry} />
    </div>
  );
}

/**
 * A turn that stopped before its answer was done, said where it stopped: at the end of the
 * answer, beside which Auni has gone to `oops`, with the way on.
 *
 *   (x) ...the words it got to.
 *       Stopped mid-answer   [Ask again]
 */
export function TurnFailure({
  failure,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
}) {
  return (
    <div className="flex min-h-9 min-w-0 items-center gap-3 text-ui" role="alert">
      <Said failure={failure} className="font-medium text-ink" />
      <WayOn failure={failure} onRetry={onRetry} />
    </div>
  );
}

/**
 * Words the owner sent that may not have reached Auni, said under their own bubble, as a phone
 * says a message didn't send: a few words and Send again.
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
      className="flex min-h-8 min-w-0 items-center justify-end gap-2.5 text-caption text-ink-2"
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
