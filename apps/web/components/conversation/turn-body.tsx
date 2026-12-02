// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// MessagesTimeline.tsx's turn fold, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { useState, type ReactNode } from "react";

import { MessageResponse } from "@/components/ai-elements/message";
import { Auni } from "@/components/brand/auni";
import { blocksOf, type Report } from "@/components/brand/direction";
import { useAuni, useAuniReport } from "@/components/brand/director";
import { useSustained } from "@/lib/use-sustained";
import { cn } from "@/lib/utils";

import type { TurnStep } from "./step-row";
import { WorkToggle, type TrailMark } from "./turn-line";
import { turnBlocks, turnFolds } from "./turn-model";
import { turnLineWords } from "./turn-time";
import { StepRun, ThinkingRow, WorkRows } from "./turn-work";

/**
 * A card in an answer (a receipt, a quiet row) sits on its words' edge, so a turn reads down one
 * left edge, Auni alone in the margin: what the words led to, under them. On a phone, where the
 * margin is room a card can't spare, it takes the answer's whole width, from under Auni.
 */
export const CARD_CLASS_NAME = "min-w-0 max-sm:-ms-8";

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

/** How the turn behind an answer went. */
export interface TurnFacts {
  /** Auni is still at it. */
  readonly live: boolean;
  /** How long it worked, once core kept its answer. */
  readonly workedMs?: number;
  readonly stopped?: boolean;
  readonly failed?: boolean;
  /**
   * The chat's latest answer: its Auni is the chat's own, live, the director's mood (thinking,
   * working, waiting on a card, leaning into the hold, glad, sorry, listening). An earlier
   * answer's Auni is a still picture of how it ended.
   */
  readonly newest?: boolean;
}

interface Segment {
  readonly leading: readonly TurnActivity[];
  readonly words?: string;
}

/**
 * An answer, in Halo: Auni at 20px in the margin, its words beside it.
 *
 *   (o)  Chips are the surest part of the buildout, so Nvidia
 *        carries most of it...
 *        [P] [W] v   (copy, ask again, time: on hover)
 *
 * While Auni works, the margin's Auni thinks or works, and beside it one line of what it's doing:
 * the step under way with a shine across its words, or "Thinking" whenever nothing else shows,
 * then its words as they stream in. The moment it ends, its steps step out of the way, leaving
 * the words and cards where they were read, and under the words the marks of the services it
 * went to open the work again, in one quiet stage of its steps (or, for a turn that only
 * thought, its thoughts). A turn that ended
 * short (the owner stopped it, or it failed) says how, right after its words.
 */
export function TurnBody({
  activities = [],
  ending,
  lead,
  meta,
  text,
  trailing,
  turn,
}: {
  readonly text: string;
  /**
   * Before its words, first in their column beside Auni: what the answer read, drawn (an answer
   * about money opens with it).
   */
  readonly lead?: ReactNode;
  readonly turn: TurnFacts;
  /** The answer's own actions (copy, ask again, its time), shown while pointed at. */
  readonly meta?: ReactNode;
  /** What it did, in the order it did it, each placed by the words before it. */
  readonly activities?: readonly TurnActivity[];
  /** After everything: the answer's closing cards and notices. */
  readonly trailing?: ReactNode;
  /** How it ended, when it ended short and there is something to do about it. */
  readonly ending?: ReactNode;
}) {
  const { live, stopped, failed, newest = false } = turn;
  const segments = layOut(activities, text);
  const worked = activities.some(
    ({ step, thought }) => step !== undefined || thought !== undefined,
  );
  // A turn that has ended keeps its work behind the marks under its words.
  const folds = turnFolds({ live, worked });
  const [open, setOpen] = useState(false);

  const last = segments.at(-1);
  const endsInWork = last !== undefined && last.words === undefined;
  const lastActivity = activities.at(-1);
  const liveThought = live && endsInWork && lastActivity?.thought !== undefined;
  const running = activities.findLast(({ step }) => step?.status === "now")?.step;
  // Quiet with nothing visibly under way (no step running, no thought growing): after a beat,
  // "Thinking" says Auni is still at it. New words or steps put it away at once.
  const paused = useSustained(
    live && segments.length > 0 && !running && !liveThought,
    MID_TURN_PAUSE_MS,
    `${text.length}:${activities.length}`,
  );
  const thinking = live && (segments.length === 0 || liveThought || paused);
  const lastWords = segments.findLastIndex(({ words }) => words !== undefined);

  // Under a second is no time an owner would read; it says only how the turn ended.
  const ms = turn.workedMs !== undefined && turn.workedMs >= 1_000 ? turn.workedMs : null;
  const said = turnLineWords({ live, ms, stopped, failed });
  // What the latest answer tells the director: while it runs, thinking, a step under way (reading
  // a page or doing), or its words landing block by block; once over, whether it failed.
  const report: Report | null = !newest
    ? null
    : live
      ? running
        ? { kind: "turn", phase: "working", task: running.reads ? "read" : "do", step: running.key }
        : thinking
          ? { kind: "turn", phase: "thinking" }
          : { kind: "turn", phase: "answering", blocks: blocksOf(text) }
      : failed || ending
        ? { kind: "failed" }
        : null;
  useAuniReport(report);
  const direction = useAuni();

  // Auni in the margin, at the answer's top. The latest answer's is the chat's own Auni, alive,
  // saying what the agent is doing now. An earlier one's is still: at a loss for one that failed
  // or ended short on a notice (whose line under the words then wears no mark of its own,
  // ThreadFailureNotice), else at rest. A report with nothing to say (money in, a card alone)
  // has none: its card speaks for itself.
  const marked = live || failed || ending || text.length > 0 || worked || stopped;
  const mark = !marked ? null : newest ? (
    <Auni size={20} {...direction} />
  ) : (
    <Auni size={20} still mood={failed || ending ? "sorry" : "idle"} />
  );

  const marks = trailMarks(activities);
  // A turn that only thought went nowhere to show: its toggle is a bare glyph, so at rest it
  // waits with the answer's own actions, after everything the turn put up, and shows while the
  // answer is pointed at (always on touch). Its words lead straight to the receipt they led to.
  const hangs = folds && marks.length === 0;
  // Opened, the receipt stays where it was, its caret turned, and the steps follow under it as
  // rows on the page, each as wide as what it says: no stage, and no second control.
  const trail = folds ? (
    <div className="flex min-w-0 flex-col" data-slot={open ? "work" : undefined}>
      <div className="flex min-h-7 items-center gap-1">
        <WorkToggle
          marks={marks}
          steps={activities.filter(({ step }) => step !== undefined).length}
          onOpenChange={setOpen}
          open={open}
          said={said}
        />
        {meta}
      </div>
      {open ? (
        <div className="flex min-w-0 flex-col gap-1 pt-1 pb-1">
          <WorkRows activities={activities} />
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3" data-slot="turn-body">
      <div aria-hidden className="flex h-6 items-center">
        {mark}
      </div>
      <div className="relative flex min-w-0 flex-col gap-2">
        {live ? <span className="sr-only">{said}</span> : null}
        {lead ? <div className="pb-2">{lead}</div> : null}
        {segments.map((segment, index) => (
          <SegmentView
            key={index}
            // The newest thing in a live turn: its run shows its latest step.
            newest={live && index === segments.length - 1 && segment.words === undefined}
            segment={segment}
            shut={folds}
            streaming={live && index === segments.length - 1}
            under={index === lastWords && !hangs ? trail : undefined}
          />
        ))}
        {lastWords === -1 && !hangs ? trail : null}
        {thinking ? <ThinkingRow /> : null}
        {!live && (stopped || failed) && !ending ? (
          <p className="text-ui text-ink-2">{said}</p>
        ) : null}
        {ending}
        {trailing}
        {/* With no marks to stand beside, the actions take no room: they hang under the answer,
            in the space before the next message. */}
        {!folds && meta ? <div className="absolute start-0 top-full pt-1">{meta}</div> : null}
        {hangs ? (
          <div
            className={cn(
              open
                ? "flex min-w-0 flex-col"
                : "absolute start-0 top-full flex flex-col pt-1 opacity-0 transition-opacity duration-200 ease-standard group-hover/message:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none",
            )}
          >
            {trail}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The marks of where a turn's steps went, once each, in the order it first went there. */
function trailMarks(activities: readonly TurnActivity[]): readonly TrailMark[] {
  const marks = new Map<string, TrailMark>();
  for (const { step } of activities)
    if (step && !marks.has(step.iconKey))
      marks.set(step.iconKey, { key: step.iconKey, icon: step.icon });
  return [...marks.values()];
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
  /** Its work shows behind the marks under the words: only its cards and words show here. */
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
    // A thought never shows in place: while it grows, "Thinking" says so; once the turn ends,
    // it waits at the foot of the opened work.
    if (block.kind === "thought") return;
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
          <div key={part.key} className={CARD_CLASS_NAME}>
            {part.node}
          </div>
        ),
      )}
      {segment.words !== undefined ? (
        <div className="flex min-w-0 flex-col gap-0.5">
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
