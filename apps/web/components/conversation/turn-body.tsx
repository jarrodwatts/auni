// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// MessagesTimeline.tsx's turn fold, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { useState, type ReactNode } from "react";

import { MessageResponse } from "@/components/ai-elements/message";
import { useSustained } from "@/lib/use-sustained";

import type { TurnStep } from "./step-row";
import { TurnLine } from "./turn-line";
import { turnBlocks, turnFolds } from "./turn-model";
import { StepRun, ThinkingRow, ThoughtRow } from "./turn-work";

/** Mid-turn quiet, with nothing visibly under way, before a thinking row shows. */
const MID_TURN_PAUSE_MS = 700;

/** Something Auni did while answering, in its place: after `offset` characters of the words. */
export interface TurnActivity {
  readonly key: string;
  readonly offset: number;
  /** A thought: its words. */
  readonly thought?: string;
  /** A step: a tool it ran. */
  readonly step?: TurnStep;
  /** The cards a step put up, which stay where it put them and never fold. */
  readonly cards?: ReactNode;
}

/** How the turn behind an answer went, for the line at its head. */
export interface TurnFacts {
  /** Auni is still at it. */
  readonly live: boolean;
  /** When it began, as this browser counts it; null when nobody knows. */
  readonly startedAt: number | null;
  /** How long it worked, once core kept its answer. */
  readonly workedMs?: number;
  readonly stopped?: boolean;
  readonly failed?: boolean;
  /** When the answer began, for the time its line shows while pointed at. */
  readonly createdAt?: string;
}

interface Segment {
  readonly leading: readonly TurnActivity[];
  readonly words?: string;
}

/**
 * An answer as T3 Code draws a turn. While Auni works, "Working for 12s" heads it, and under it
 * each thing as it happens: a thought, the step under way with a shine across its words, the
 * words as they stream in, and "Thinking" whenever nothing else shows. The moment it ends, the
 * line says "Worked for 41s ›" and the thoughts and steps fold behind it, leaving the words and
 * cards where they were read. A tap puts the work back, each piece in its own place.
 */
export function TurnBody({
  activities = [],
  meta,
  text,
  trailing,
  turn,
}: {
  readonly text: string;
  readonly turn: TurnFacts;
  /** Right under its last words: their copy and time. */
  readonly meta?: ReactNode;
  /** What it did, in the order it did it, each placed by the words before it. */
  readonly activities?: readonly TurnActivity[];
  /** After everything: the answer's closing cards and notices. */
  readonly trailing?: ReactNode;
}) {
  const { live, stopped, failed } = turn;
  const segments = layOut(activities, text);
  const worked = activities.some(
    ({ step, thought }) => step !== undefined || thought !== undefined,
  );
  // A turn that folds starts folded; one that ended short starts open, so a tap swaps either.
  const [swapped, setSwapped] = useState(false);
  const shut = worked && !live && turnFolds({ live, worked, stopped, failed }) !== swapped;

  const last = segments.at(-1);
  const endsInWork = last !== undefined && last.words === undefined;
  const lastActivity = activities.at(-1);
  const liveThought = live && endsInWork && lastActivity?.thought !== undefined;
  const running = activities.some(({ step }) => step?.status === "now");
  // Quiet with nothing visibly under way (no step running, no thought growing): after a beat,
  // "Thinking" says Auni is still at it. New words or steps put it away at once.
  const paused = useSustained(
    live && segments.length > 0 && !running && !liveThought,
    MID_TURN_PAUSE_MS,
    `${text.length}:${activities.length}`,
  );
  const thinking = live && (segments.length === 0 || liveThought || paused);
  const lastWords = segments.findLastIndex(({ words }) => words !== undefined);

  return (
    <div className="flex min-w-0 flex-col" data-slot="turn-body">
      {live || worked || stopped || failed ? (
        <TurnLine
          createdAt={turn.createdAt}
          failed={failed}
          live={live}
          onOpenChange={worked && !live ? () => setSwapped((was) => !was) : undefined}
          open={!shut}
          startedAt={turn.startedAt}
          stopped={stopped}
          workedMs={turn.workedMs}
        />
      ) : null}
      <div className="flex min-w-0 flex-col gap-2">
        {segments.map((segment, index) => (
          <SegmentView
            key={index}
            // The newest thing in a live turn: its thought grows, its run shows its latest step.
            newest={live && index === segments.length - 1 && segment.words === undefined}
            segment={segment}
            shut={shut}
            streaming={live && index === segments.length - 1}
            under={index === lastWords ? meta : undefined}
          />
        ))}
        {thinking ? <ThinkingRow /> : null}
        {trailing}
      </div>
    </div>
  );
}

/** One run of words and the work that led to it: the work flush, its cards and words after. */
function SegmentView({
  newest,
  segment,
  shut,
  streaming,
  under,
}: {
  readonly segment: Segment;
  readonly newest: boolean;
  readonly shut: boolean;
  readonly streaming: boolean;
  /** Right under its words. */
  readonly under?: ReactNode;
}) {
  const blocks = turnBlocks<TurnActivity, TurnActivity>(
    segment.leading.map((activity) =>
      activity.thought !== undefined ? { thought: activity } : { step: activity },
    ),
  );
  // Consecutive work sits flush, as one log; a card breaks it. Each part is keyed by what it
  // shows, never its place: when the turn ends its work folds away, and a card keyed by place
  // would be drawn afresh, losing what was open in it.
  const parts: (
    | { kind: "work"; key: string; nodes: ReactNode[] }
    | { kind: "card"; key: string; node: ReactNode }
  )[] = [];
  const work = (key: string, node: ReactNode) => {
    const previous = parts.at(-1);
    if (previous?.kind === "work") previous.nodes.push(node);
    else parts.push({ kind: "work", key: `work:${key}`, nodes: [node] });
  };
  blocks.forEach((block, index) => {
    const newestBlock = newest && index === blocks.length - 1;
    if (block.kind === "thought") {
      if (!shut)
        work(
          block.thought.key,
          <ThoughtRow
            key={block.thought.key}
            live={newestBlock}
            text={block.thought.thought ?? ""}
          />,
        );
      return;
    }
    const steps = block.steps.flatMap(({ step }) => (step ? [step] : []));
    if (!shut && steps.length > 0)
      work(
        block.steps[0]!.key,
        <StepRun key={block.steps[0]!.key} live={newestBlock} steps={steps} />,
      );
    for (const activity of block.steps)
      if (activity.cards)
        parts.push({ kind: "card", key: `card:${activity.key}`, node: activity.cards });
  });

  return (
    <>
      {parts.map((part) =>
        part.kind === "work" ? (
          <div key={part.key} className="flex min-w-0 flex-col">
            {part.nodes}
          </div>
        ) : (
          <div key={part.key} className="min-w-0">
            {part.node}
          </div>
        ),
      )}
      {segment.words !== undefined ? (
        <div className="min-w-0 px-1">
          <MessageResponse isAnimating={streaming}>{segment.words}</MessageResponse>
          {under}
        </div>
      ) : null}
    </>
  );
}

/**
 * Each run of words, with what Auni did before it leading it. Blank runs (the space between two
 * steps) make none, so their activities lead the next run; what came after the last words ends
 * the answer on its own.
 */
function layOut(activities: readonly TurnActivity[], text: string): readonly Segment[] {
  const segments: Segment[] = [];
  let leading: TurnActivity[] = [];
  let cursor = 0;
  const pushRun = (run: string): void => {
    const words = run.replace(/^\s*\n/u, "").trimEnd();
    if (!words) return;
    segments.push({ leading, words });
    leading = [];
  };
  for (const activity of activities) {
    const offset = Math.min(Math.max(activity.offset, cursor), text.length);
    pushRun(text.slice(cursor, offset));
    leading.push(activity);
    cursor = offset;
  }
  pushRun(text.slice(cursor));
  if (leading.length > 0) segments.push({ leading });
  return segments;
}
