// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkGroupRows.tsx WorkingTimelineRow and MessagesTimeline.tsx's work-group toggle,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { MessageTimestamp } from "@/components/app/message-action-row";
import { Auni, type AuniState } from "@/components/brand/auni";
import { useSecondClock } from "@/lib/tick-text";
import { cn } from "@/lib/utils";

import { formatDuration, formatWorking, turnLineWords } from "./turn-time";

/**
 * The one line at the head of Auni's answer, in Halo: Auni itself at 20px, leaning in to work
 * while it works, and how long, "12s", counting; the moment it ends, at rest, "41s ›", the work
 * above its words folded behind it. A tap opens the work again where it happened. A turn that
 * ended short says how ("You stopped after 9s"); a screen reader hears the whole of it ("Worked
 * for 41s"), and the time it was said shows while pointed at. No rule under it: the words follow.
 *
 *   (o) 41s ›
 *   Chips are the surest part of the buildout...
 */
export function TurnLine({
  createdAt,
  failed,
  live,
  onOpenChange,
  open,
  startedAt,
  stopped,
  workedMs,
}: {
  readonly live: boolean;
  /** When the turn began, as this browser counts it; null when nobody knows. */
  readonly startedAt: number | null;
  /** How long it worked, once core kept its answer. */
  readonly workedMs?: number;
  readonly stopped?: boolean;
  readonly failed?: boolean;
  /** Its work, folded or open; absent when the line has nothing to open. */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  /** When the answer began, for the time it shows while pointed at. */
  readonly createdAt?: string;
}) {
  const now = useSecondClock(live);
  // The count runs from the earliest start it heard of: the owner's send, then core's own start
  // a moment later, never jumping back.
  const [start, setStart] = useState(startedAt);
  if (startedAt !== null && (start === null || startedAt < start)) setStart(startedAt);
  const elapsed = live && start !== null && now > 0 ? Math.max(0, now - start) : null;
  // The last count it showed, held for the moment between the turn ending and core's own record
  // of how long it took arriving.
  const [held, setHeld] = useState<number | null>(null);
  const second = elapsed === null ? null : Math.floor(elapsed / 1_000) * 1_000;
  if (second !== null && second !== held) setHeld(second);

  const ms = live ? elapsed : (workedMs ?? held);
  const words = turnLineWords({ live, ms, stopped, failed });
  // A turn that ran its course shows only its time; one that ended short says how.
  const plain = !stopped && !failed && ms !== null;
  const shown = plain ? (live ? formatWorking(ms) : formatDuration(ms)) : words;
  const state: AuniState = live ? "working" : failed ? "oops" : "idle";
  const said = (
    <>
      <Auni state={state} size={20} className="flex-none" />
      {plain ? (
        <>
          <span className="sr-only">{words}</span>
          <span aria-hidden className="truncate">
            {shown}
          </span>
        </>
      ) : (
        <span className="truncate">{shown}</span>
      )}
    </>
  );

  return (
    <div
      className="group/turn-line relative mb-1 flex min-h-8 items-center gap-1 py-1"
      data-slot="turn-line"
    >
      {onOpenChange ? (
        <button
          aria-expanded={open}
          className="-ms-1 flex min-h-8 min-w-0 cursor-pointer items-center gap-2 rounded-full ps-1 pe-2 text-ui text-ink-2 tabular-nums transition-colors select-none hover:bg-hover hover:text-ink focus-ring"
          data-slot="turn-fold"
          onClick={() => onOpenChange(!open)}
          type="button"
        >
          {said}
          <ChevronRight
            aria-hidden
            className={cn(
              "-ms-1 size-3.5 shrink-0 text-ink-3 transition-transform duration-150 ease-standard",
              open && "rotate-90",
            )}
          />
        </button>
      ) : (
        <span className="flex min-w-0 items-center gap-2 text-ui text-ink-2 tabular-nums select-none">
          {said}
        </span>
      )}
      {!live && createdAt ? (
        // Takes its room only while shown, so the words before it never move.
        <MessageTimestamp
          className={cn(
            "pointer-events-none absolute ms-auto me-1 opacity-0",
            "group-focus-within/turn-line:pointer-events-auto group-focus-within/turn-line:static group-focus-within/turn-line:opacity-100",
            "group-hover/turn-line:pointer-events-auto group-hover/turn-line:static group-hover/turn-line:opacity-100",
          )}
          createdAt={createdAt}
        />
      ) : null}
    </div>
  );
}
