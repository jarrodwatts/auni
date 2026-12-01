// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkGroupRows.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { useState } from "react";

import { observeVisibleAnimation } from "@/lib/visible-animation";

import { StepRow, type TurnStep } from "./step-row";
import type { TurnActivity } from "./turn-body";
import { runShows, stepsSummary, thoughtPreview, turnBlocks } from "./turn-model";
import { Shine, WorkLogDetails, WorkLogDisclosure, WorkLogList, WorkLogRow } from "./work-log";

/**
 * One of Auni's thoughts: quiet words with no mark of their own, since Auni thinking is the
 * margin's. While Auni is still thinking it, its newest words wrap up to three lines; once the
 * turn moves on it is one line that opens to the whole thought.
 */
export function ThoughtRow({ live, text }: { readonly live: boolean; readonly text: string }) {
  const [open, setOpen] = useState(false);
  const preview = thoughtPreview(text);
  if (live)
    return (
      <WorkLogRow
        data-slot="thought"
        label={
          <span className="line-clamp-3" dir="auto">
            {preview}
          </span>
        }
        wrap
      />
    );
  return (
    <div data-slot="thought">
      <WorkLogDisclosure
        label={<span dir="auto">{preview}</span>}
        open={open}
        onOpenChange={setOpen}
      >
        <WorkLogDetails inset={false}>
          <p className="text-ui whitespace-pre-wrap text-ink" dir="auto">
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
 * the mark of where it went first, and opens to the steps on a tap. `whole` shows every step at
 * once, each wrapping rather than cut short, as the work opened under an answer does.
 */
export function StepRun({
  live,
  steps,
  whole = false,
}: {
  /** The newest thing in a turn still under way. */
  readonly live: boolean;
  readonly steps: readonly TurnStep[];
  readonly whole?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const latest = steps.at(-1);
  if (!latest) return null;
  const shows = whole ? "rows" : runShows({ statuses: steps.map(({ status }) => status), live });

  if (shows === "single") return <StepRow step={latest} />;
  if (shows === "rows")
    return (
      <WorkLogList>
        {steps.map((step) => (
          <StepRow key={step.key} step={step} wrap={whole} />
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
            className="block w-full min-w-0 cursor-pointer rounded-inner text-start focus-ring-inset"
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

  // The run wears the mark of where it went first; its words say the rest.
  return (
    <div data-slot="steps">
      <WorkLogDisclosure
        icon={steps[0]!.icon}
        label={stepsSummary(steps.map(({ title }) => title))}
        open={open}
        onOpenChange={setOpen}
      >
        <div className="max-h-[min(18rem,50dvh)] overflow-y-auto rounded-inner">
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
 * The work of an answer that ran its course, opened from the marks under its words: one quiet
 * wash stage, every thought and step in the order they came, each step with what it found.
 */
export function WorkStage({ activities }: { readonly activities: readonly TurnActivity[] }) {
  const blocks = turnBlocks<TurnActivity, TurnActivity>(
    activities.flatMap(
      (activity): ({ thought: TurnActivity } | { step: TurnActivity })[] =>
        activity.thought !== undefined
          ? [{ thought: activity }]
          : activity.step
            ? [{ step: activity }]
            : [],
    ),
  );
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-stage bg-wash px-3 py-2.5" data-slot="work">
      {blocks.map((block) =>
        block.kind === "thought" ? (
          <ThoughtRow key={block.thought.key} live={false} text={block.thought.thought ?? ""} />
        ) : (
          <StepRun
            key={block.steps[0]!.key}
            live={false}
            steps={block.steps.flatMap(({ step }) => (step ? [step] : []))}
            whole
          />
        ),
      )}
    </div>
  );
}

/** Auni at work with nothing else to show: "Thinking", with the shine across it. */
export function ThinkingRow({ label = "Thinking" }: { readonly label?: string }) {
  return (
    <div aria-live="polite" data-slot="thinking-indicator">
      <WorkLogRow label={<Shine ref={observeVisibleAnimation}>{label}</Shine>} />
    </div>
  );
}
