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
 * what it watches (a chart for a price, a clock for a time), quieter once they're all paused,
 * and what it watches for (or how many), wrapping to a second line rather than losing its end.
 * It opens the watch sheet. The words before it say why; the pill is the watch itself.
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
  const count = (n: number) => (n === 1 ? "1 thing" : `${n} things`);
  const paused = on?.length === 0;
  const shown =
    on === null
      ? `Watching ${count(automationIds.length)}`
      : only
        ? only.description
        : paused
          ? "Not watching these now"
          : `Watching ${count(on.length)}`;
  const said = only ? `${paused ? "Not watching now" : "Watching"}: ${only.description}` : shown;

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={said}
        className="auni-touch-target flex min-h-10 w-fit max-w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-stage bg-wash py-2 ps-3.5 pe-3 text-start text-ui transition-colors hover:bg-hover focus-ring"
        data-slot="watching"
        onClick={() => setOpen(true)}
        type="button"
      >
        <WatchGlyph
          watch={{ source: only?.source ?? mine?.[0]?.source ?? "" }}
          className={cn("size-4 flex-none", paused ? "text-ink-3" : "text-ink-2")}
        />
        <span className={cn("line-clamp-2 min-w-0 font-medium", paused ? "text-ink-2" : "text-ink")}>
          {shown}
        </span>
        <ChevronRight aria-hidden className="size-3.5 flex-none text-ink-3" />
      </button>
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}
