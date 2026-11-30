// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkGroupRows.tsx WorkingTimelineRow and MessagesTimeline.tsx's work-group toggle,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

import { MessageTimestamp } from "@/components/app/message-action-row";
import { subscribeSecondTick } from "@/lib/tick-text";
import { cn } from "@/lib/utils";

import { turnLineWords } from "./turn-time";

/** The tab's clock, read once a second while some turn counts. */
let clock = 0;
function subscribeClock(onTick: () => void): () => void {
  // Read now: React looks again once it has subscribed, and draws the fresh count.
  clock = Date.now();
  return subscribeSecondTick(() => {
    clock = Date.now();
    onTick();
  });
}
const readClock = () => clock;
const stillClock = () => () => undefined;

/**
 * The one line at the head of Auni's answer, over a hairline: "Working for 12s" while it works,
 * then, the moment it ends, "Worked for 41s ›" in the same place, the work above its words folded
 * behind it. A tap opens the work again where it happened. It says how a turn that ended short
 * ended ("You stopped after 9s"), and its time shows while pointed at.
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
  const now = useSyncExternalStore(live ? subscribeClock : stillClock, readClock, readClock);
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

  const words = turnLineWords({
    live,
    ms: live ? elapsed : (workedMs ?? held),
    stopped,
    failed,
  });
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <div
      className="group/turn-line relative mb-2 flex min-h-7 items-center gap-1 border-b border-hairline pt-1 pb-2"
      data-slot="turn-line"
    >
      {onOpenChange ? (
        <button
          aria-expanded={open}
          className="flex min-w-0 cursor-pointer items-center gap-1 rounded-compact px-1 text-reading text-muted-foreground tabular-nums transition-colors select-none hover:text-foreground focus-ring-inset"
          data-slot="turn-fold"
          onClick={() => onOpenChange(!open)}
          type="button"
        >
          <span className="truncate">{words}</span>
          <Chevron aria-hidden className="size-3.5 shrink-0" />
        </button>
      ) : (
        <span
          className="min-w-0 truncate px-1 text-reading text-muted-foreground tabular-nums select-none"
        >
          {words}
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
