// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ThreadErrorBanner.tsx, components/ui/alert.tsx and components/chat/ComposerBanner.tsx, commit
// 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { CircleAlert, CircleHelp, X } from "lucide-react";

import { FAILURE_ACTIONS, type ThreadFailure } from "@/components/app/thread-failure";
import { Button } from "@/components/ui/button";

/**
 * Where something admits it didn't work, as T3 Code's error alert: a red edge and icon, what
 * happened in red, what it means for the owner's money under it, and the one thing to do. Over a
 * chat it pins to the top as its error banner, and can be put away.
 */
export function ThreadFailureNotice({
  failure,
  onDismiss,
  onRetry,
}: {
  readonly failure: ThreadFailure;
  readonly onRetry: () => void;
  /** Puts it away; the failure it tells of stands. */
  readonly onDismiss?: () => void;
}) {
  return (
    <div
      className="flex min-w-0 flex-wrap items-start gap-x-2.5 gap-y-2 rounded-card border border-destructive/32 bg-destructive-surface px-3.5 py-3 text-ui"
      role="alert"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-negative" />
      <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-0.5">
        <p className="font-medium text-negative">{failure.message}</p>
        {failure.money ? <p className="text-muted-foreground">{failure.money}</p> : null}
      </div>
      {failure.action || onDismiss ? (
        <div className="-my-1 -me-1.5 ms-auto flex flex-none items-center gap-1">
          {failure.action ? (
            <Button onClick={onRetry} size="sm" type="button">
              {FAILURE_ACTIONS[failure.action]}
            </Button>
          ) : null}
          {onDismiss ? (
            <Button
              aria-label="Dismiss"
              onClick={onDismiss}
              size="icon-xs"
              type="button"
              variant="ghost"
            >
              <X aria-hidden />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Words the owner just sent that didn't, or may not have, reached Auni, said on the box they came
 * from in T3 Code's composer-banner style: a quiet icon, a few words, the one thing to do.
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
      className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-start gap-x-1 gap-y-2 py-1.5 ps-1 pe-1.5 text-caption sm:grid-cols-[1.75rem_minmax(0,1fr)_auto]"
      role="alert"
    >
      <span aria-hidden className="flex h-4 items-center justify-center text-muted-foreground">
        <CircleHelp className="size-3.5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="font-medium text-foreground">{failure.message}</p>
        {failure.money ? <p className="text-muted-foreground">{failure.money}</p> : null}
      </div>
      {failure.action ? (
        <div className="col-start-2 flex sm:col-start-auto">
          <Button onClick={onRetry} size="xs" type="button" variant="outline">
            {FAILURE_ACTIONS[failure.action]}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
