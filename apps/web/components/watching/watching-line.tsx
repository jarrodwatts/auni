"use client";

import type { AutomationRuleId, ThreadId } from "@auni/shared";
import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { useWatches } from "./use-watches";
import { WatchGlyph } from "./watch-icon";
import { WatchSheet } from "./watch-sheet";

/**
 * Everything the agent set up to watch in one answer, as one pill under its words: the mark of
 * what it watches (a chart for a price, a clock for a time) and what for, in the watch's own
 * words ("Solana falls below $140"), quieter once paused; several say how many. The pill is the
 * watch itself, and opens the watch sheet. A long one wraps rather than losing its end.
 *
 *   [/] Solana falls below $140  >
 */
export function WatchingLine({
  threadId,
  automationIds,
}: {
  readonly threadId: ThreadId;
  readonly automationIds: readonly AutomationRuleId[];
}) {
  const [open, setOpen] = useState(false);
  const scope = { threadId };
  const watches = useWatches(scope).data;
  const mine = watches?.filter(({ id }) => automationIds.includes(id));
  const on = mine ? mine.filter(({ status }) => status === "active") : null;
  const only = automationIds.length === 1 ? mine?.[0] : undefined;
  const paused = on?.length === 0;
  const many = on !== null && on.length > 1 ? on.length : null;
  const shown = only ? only.description : paused ? "Paused" : many ? `${many} watches` : "Watching";
  const said = only ? `${paused ? "Paused" : "Watching"}: ${only.description}` : shown;

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={said}
        className="auni-touch-target flex min-h-9 w-fit max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-field bg-wash py-1.5 ps-3 pe-2.5 text-start text-ui transition-colors hover:bg-hover focus-ring"
        data-slot="watching"
        onClick={() => setOpen(true)}
        type="button"
      >
        <WatchGlyph
          watch={{ source: only?.source ?? mine?.[0]?.source ?? "" }}
          className={cn("size-4 flex-none", paused ? "text-ink-3" : "text-ink-2")}
        />
        <span className={cn("min-w-0 font-medium", paused ? "text-ink-2" : "text-ink")}>
          {shown}
        </span>
        <ChevronRight aria-hidden className="size-3.5 flex-none text-ink-3" />
      </button>
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}
