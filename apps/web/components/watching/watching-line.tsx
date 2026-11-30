"use client";

import type { AutomationRuleId, ThreadId } from "@auni/shared";
import { ChevronRight, Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { WorkLogButton } from "@/components/conversation/work-log";
import { cn } from "@/lib/utils";

import { useWatches } from "./use-watches";
import { WatchSheet } from "./watch-sheet";

/**
 * Everything the agent set up to watch in one answer, as one row under its words (which already
 * say what each watch is), drawn as a row of T3's work log: an open eye in Auni's working blue
 * while it watches, a closed one once they're all paused. It opens the watch sheet.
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
  const label =
    on === null
      ? `Watching ${automationIds.length === 1 ? "1 thing" : `${automationIds.length} things`}`
      : on.length === 0
        ? automationIds.length === 1
          ? "Not watching this now"
          : "Not watching these now"
        : only
          ? `Watching: ${only.description}`
          : `Watching ${on.length === 1 ? "1 thing" : `${on.length} things`}`;

  const paused = on?.length === 0;
  return (
    <>
      <WorkLogButton
        aria-haspopup="dialog"
        icon={
          paused ? (
            <EyeOff className="size-4 stroke-2 text-icon-muted" />
          ) : (
            <Eye className="size-4 stroke-2 text-working" />
          )
        }
        label={<span className={cn(!paused && "text-foreground")}>{label}</span>}
        onClick={() => setOpen(true)}
        trailing={<ChevronRight aria-hidden className="size-3 shrink-0 text-icon-muted" />}
      />
      <WatchSheet scope={scope} open={open} onOpenChange={setOpen} />
    </>
  );
}
