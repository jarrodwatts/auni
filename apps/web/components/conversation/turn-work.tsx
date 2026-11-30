// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkGroupRows.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { Brain, Wrench } from "lucide-react";
import { useState } from "react";

import { Mascot } from "@/components/brand/mascot";
import { observeVisibleAnimation } from "@/lib/visible-animation";

import { StepRow, type TurnStep } from "./step-row";
import { runShows, stepsSummary, thoughtPreview } from "./turn-model";
import { Shine, WorkLogDetails, WorkLogDisclosure, WorkLogList, WorkLogRow } from "./work-log";

const BRAIN = <Brain className="size-4 stroke-2 text-icon-muted" />;

/**
 * One of Auni's thoughts. While Auni is still thinking it, its newest words wrap up to four
 * lines; once the turn moves on it is one quiet line that opens to the whole thought.
 */
export function ThoughtRow({ live, text }: { readonly live: boolean; readonly text: string }) {
  const [open, setOpen] = useState(false);
  const preview = thoughtPreview(text);
  if (live)
    return (
      <WorkLogRow
        data-slot="thought"
        icon={BRAIN}
        label={
          <span className="line-clamp-4" dir="auto">
            {preview}
          </span>
        }
        wrap
      />
    );
  return (
    <div data-slot="thought">
      <WorkLogDisclosure
        icon={BRAIN}
        label={<span dir="auto">{preview}</span>}
        open={open}
        onOpenChange={setOpen}
      >
        <WorkLogDetails>
          <p className="text-ui whitespace-pre-wrap text-ink-soft" dir="auto">
            {text.trim()}
          </p>
        </WorkLogDetails>
      </WorkLogDisclosure>
    </div>
  );
}

/**
 * A run of steps Auni took between its words. While it is the newest thing in a live turn only
 * its latest step shows, the rest a tap away. Once it is over, a finished run of several folds to
 * one line saying what was done ("Checked your money and put your moves together"), worn with
 * the mark of the one service that did them all, and opens to the steps on a tap.
 */
export function StepRun({
  live,
  steps,
}: {
  /** The newest thing in a turn still under way. */
  readonly live: boolean;
  readonly steps: readonly TurnStep[];
}) {
  const [open, setOpen] = useState(false);
  const latest = steps.at(-1);
  if (!latest) return null;
  const shows = runShows({ statuses: steps.map(({ status }) => status), live });

  if (shows === "single") return <StepRow step={latest} />;
  if (shows === "rows")
    return (
      <WorkLogList>
        {steps.map((step) => (
          <StepRow key={step.key} step={step} />
        ))}
      </WorkLogList>
    );
  if (shows === "live") {
    const earlier = steps.slice(0, -1);
    return (
      <div data-slot="steps">
        {open ? (
          <WorkLogList>
            {earlier.map((step) => (
              <StepRow key={step.key} step={step} />
            ))}
          </WorkLogList>
        ) : null}
        {earlier.length > 0 ? (
          <button
            aria-expanded={open}
            aria-label={open ? "Show fewer steps" : "Show every step"}
            className="block w-full min-w-0 cursor-pointer rounded-compact text-start focus-ring-inset"
            onClick={() => setOpen((was) => !was)}
            type="button"
          >
            <StepRow plain step={latest} />
          </button>
        ) : (
          <StepRow plain step={latest} />
        )}
      </div>
    );
  }

  // One mark for the run: the service that did it all, or a plain wrench for several.
  const marks = new Set(steps.map(({ iconKey }) => iconKey));
  const icon =
    marks.size === 1 ? latest.icon : <Wrench className="size-4 stroke-2 text-icon-muted" />;
  return (
    <div data-slot="steps">
      <WorkLogDisclosure
        icon={icon}
        label={stepsSummary(steps.map(({ title }) => title))}
        open={open}
        onOpenChange={setOpen}
      >
        <div className="max-h-[min(18rem,50dvh)] overflow-y-auto rounded-compact">
          <WorkLogList>
            {steps.map((step) => (
              <StepRow key={step.key} step={step} />
            ))}
          </WorkLogList>
        </div>
      </WorkLogDisclosure>
    </div>
  );
}

/**
 * Auni at work with nothing else to show: its mascot in the icon column, and "Thinking" with the
 * shine across it, where T3 Code shows its brain.
 */
export function ThinkingRow({ label = "Thinking" }: { readonly label?: string }) {
  return (
    <div aria-live="polite" data-slot="thinking-indicator">
      <WorkLogRow
        icon={<Mascot alt="" eager size={16} state="thinking" />}
        label={<Shine ref={observeVisibleAnimation}>{label}</Shine>}
      />
    </div>
  );
}
