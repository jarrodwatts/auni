// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// TimelineWorkGroupRows.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { useState } from "react";

import { observeVisibleAnimation } from "@/lib/visible-animation";

import { StepRow, type TurnStep } from "./step-row";
import type { TurnActivity } from "./turn-body";
import { runShows, stepsSummary, thoughtPreview, turnBlocks } from "./turn-model";
import { Shine, WorkLogDisclosure, WorkLogList, WorkLogRow } from "./work-log";

/**
 * Auni's thoughts in a turn that took no steps, whole, in plain words without the marks that
 * format them: what its opened work shows. Never a line cut short.
 */
function Thoughts({ thoughts }: { readonly thoughts: readonly string[] }) {
  return (
    <div className="flex flex-col gap-2 py-1" data-slot="thought">
      {thoughts.map((thought, index) => (
        <p key={index} className="text-ui text-ink-2" dir="auto">
          {thoughtPreview(thought)}
        </p>
      ))}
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
            <StepRow plain step={{ ...latest, icon: null }} />
          </button>
        ) : (
          // Auni in the margin is the line's one symbol: the step under way says where in words.
          <StepRow plain step={{ ...latest, icon: null }} />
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
 * The work of an answer, as the stage the marks under its words open into lists it: each run of
 * steps in the order they came, each step with what it found. Its steps are what the owner can
 * check; Auni's thoughts show only where it took none, as what led to its words.
 */
export function WorkRows({ activities }: { readonly activities: readonly TurnActivity[] }) {
  const runs = turnBlocks<TurnActivity, TurnActivity>(
    activities.flatMap((activity) => (activity.step ? [{ step: activity }] : [])),
  );
  const thoughts = activities.flatMap(({ thought }) => (thought ? [thought] : []));
  return (
    <>
      {runs.map((run) =>
        run.kind === "steps" ? (
          <StepRun
            key={run.steps[0]!.key}
            live={false}
            steps={run.steps.flatMap(({ step }) => (step ? [step] : []))}
            whole
          />
        ) : null,
      )}
      {runs.length === 0 && thoughts.length > 0 ? <Thoughts thoughts={thoughts} /> : null}
    </>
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
