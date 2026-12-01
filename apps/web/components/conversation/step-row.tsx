// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkEntryRow.tsx and TimelineToolActivityIcon.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { Wrench } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { TOOL_ICONS, toolAppId } from "@/components/conversation/generic-activity-copy";
import { SiteMarks } from "@/components/conversation/site-marks";
import { hasMark, IntegrationMark } from "@/components/integrations/integration-mark";
import type { Status } from "@/components/motion/status-mark";
import { observeVisibleAnimation } from "@/lib/visible-animation";
import { cn } from "@/lib/utils";

import { Shine, WorkLogDetails, WorkLogDisclosure, WorkLogRow } from "./work-log";

/** One step Auni took: a tool it ran, in the owner's words. */
export interface TurnStep {
  readonly key: string;
  /** Which mark it wears, so a run done all through one service wears that service's. */
  readonly iconKey: string;
  readonly icon: ReactNode;
  readonly status: Status | null;
  /** What it did (or is doing), in the owner's words: "Checked your money". */
  readonly title: string;
  /** What it worked on, quieter after its words: a search's words, a page's address. */
  readonly detail?: string | null;
  /** What it found, in a few words beside it: "$9,839.15 in cash". */
  readonly found?: string | null;
  /** What else it found, behind its own tap: "$3,474.30 for waiting cards". */
  readonly more?: string | null;
  /** The sites it read, in what it opens to. */
  readonly sites?: readonly string[];
}

/**
 * A step on one line: its service's 16px mark, what it did in quiet words, and what it found in
 * ink beside it. While it runs, a shine crosses its words. One that failed says so in red words,
 * under the same mark. A step whose words are cut short, that read some sites, or that found more
 * than its one figure, opens on a tap to show them whole.
 */
export function StepRow({
  plain = false,
  step,
  wrap = false,
}: {
  readonly step: TurnStep;
  /** Never opens: it sits in something that opens itself (a live run). */
  readonly plain?: boolean;
  /** Its words and what it found wrap rather than cut short, as the opened work shows them. */
  readonly wrap?: boolean;
}) {
  const words = useRef<HTMLSpanElement>(null);
  const found = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const [open, setOpen] = useState(false);
  const { detail, more, sites = [], status, title } = step;
  const opens = !plain && (sites.length > 0 || cut || Boolean(more));
  // Drawn as a row that opens, its words are spans drawn afresh: those are the ones to watch.
  const disclosure = opens || open;

  useLayoutEffect(() => {
    const lines = [words.current, found.current].filter((line) => line !== null);
    if (lines.length === 0) return undefined;
    const measure = () => setCut(lines.some((line) => line.scrollWidth > line.clientWidth + 1));
    measure();
    const observer = new ResizeObserver(measure);
    for (const line of lines) observer.observe(line);
    return () => observer.disconnect();
  }, [detail, disclosure, step.found, title]);

  const failed = status === "failed";
  const running = status === "now";
  const said = (
    <>
      {title}
      {detail ? <span className="opacity-70"> {detail}</span> : null}
    </>
  );
  const label = wrap ? (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <span className={cn(failed && "font-medium text-danger")}>{said}</span>
      {step.found ? <span className="font-medium text-ink tabular-nums">{step.found}</span> : null}
    </span>
  ) : (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span
        className={cn(
          "min-w-0 truncate",
          step.found ? "max-w-[62%] flex-none" : "flex-1",
          failed && "font-medium text-danger",
        )}
        ref={words}
      >
        {running ? <Shine ref={observeVisibleAnimation}>{said}</Shine> : said}
      </span>
      {step.found ? (
        <span className="min-w-0 truncate font-medium text-ink tabular-nums" ref={found}>
          {step.found}
        </span>
      ) : null}
    </span>
  );
  if (!disclosure) return <WorkLogRow icon={step.icon} label={label} wrap={wrap} />;
  return (
    <WorkLogDisclosure
      icon={step.icon}
      label={label}
      open={open}
      onOpenChange={setOpen}
      wrap={wrap}
    >
      <WorkLogDetails>
        {cut ? (
          <p className="text-ink">
            {title}
            {detail ? <span className="text-ink-2"> {detail}</span> : null}
          </p>
        ) : null}
        {cut && step.found ? <p className="text-ink tabular-nums">{step.found}</p> : null}
        {more ? <p className="text-ink tabular-nums">{more}</p> : null}
        <SiteMarks sites={sites} />
      </WorkLogDetails>
    </WorkLogDisclosure>
  );
}

/** A tool's own mark: its app's when it belongs to one, else its glyph, both at 16px. */
export function ToolStepIcon({ toolName }: { readonly toolName: string }) {
  const appId = toolAppId(toolName);
  if (appId && hasMark(appId)) return <IntegrationMark integration={appId} size={16} />;
  const Icon = TOOL_ICONS[toolName] ?? Wrench;
  return <Icon aria-hidden className="size-4 stroke-2 text-ink-3" />;
}
