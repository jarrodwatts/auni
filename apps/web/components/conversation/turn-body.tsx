// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// MessagesTimeline.tsx's turn fold, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc.
// See THIRD_PARTY_NOTICES.md.
"use client";

import { useRef, useState, type ReactNode } from "react";

import { MessageResponse } from "@/components/ai-elements/message";
import { blocksOf, type Report } from "@/components/brand/direction";
import { useAuniReport } from "@/components/brand/director";
import { useSustained } from "@/lib/use-sustained";
import { cn } from "@/lib/utils";

import { stepMark, type TurnStep } from "./step-row";
import { WorkToggle, type TrailMark } from "./turn-line";
import { turnBlocks, turnFolds } from "./turn-model";
import { TurnMark } from "./turn-mark";
import { turnLineWords } from "./turn-time";
import { StepRun, ThinkingRow, WorkRows } from "./turn-work";

/**
 * A card in an answer (a receipt, a quiet row) sits on its words' edge at every width, so a turn
 * reads down one left edge, Auni alone in the margin: what the words led to, under them, its
 * amount on the column's end. (On a phone it once took the answer's whole width from under Auni,
 * and each answer had two left edges: receipts-2 council, move-sheet-2 r2.)
 */
export const CARD_CLASS_NAME = "min-w-0";

/**
 * How wide an answer's words run: about 75 characters a line, a measure the eye reads back along
 * without losing its place. The chat's column is twice the owner's longest bubble; words across
 * all of it ran near 100 a line (receipts-2 council).
 */
const MEASURE = "max-w-[32rem]";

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
   * The chat's latest answer: it wears the chat's one Auni, live, the director's mood (thinking,
   * working, waiting on a card, leaning into the hold, glad, sorry). An earlier answer wears
   * none: one face, and it means now.
   */
  readonly newest?: boolean;
}

interface Segment {
  readonly leading: readonly TurnActivity[];
  readonly words?: string;
}

/**
 * An answer, in Halo: its words, and for the chat's latest, Auni at 20px in the margin beside
 * them (TurnMark).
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
 * thought, its thoughts). A turn that ended short (the owner stopped it, or it failed) says how
 * last, after its words and their work, nearest the box.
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
   * What the answer read, drawn (an answer about the owner's money): under its first block of
   * words, so the answer opens on words, and Auni stands beside them, never beside money.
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
  const firstWords = segments.findIndex(({ words }) => words !== undefined);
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

  // The chat's one Auni, in the latest answer's margin, standing by what it is about (TurnMark).
  // A report with nothing to say (money in, a card alone) has none: its card speaks for itself.
  const column = useRef<HTMLDivElement>(null);
  const marked = live || failed || ending || text.length > 0 || worked || stopped;
  const mark =
    newest && marked ? (
      <TurnMark column={column} failed={!live && Boolean(failed || ending)} />
    ) : null;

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
    <div
      // Auni's 20px and the room before the words: 16px, and on a phone 14, so a receipt on the
      // words' edge keeps a line like "Stop-loss closed ETH short  -$76.51" whole.
      className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3.5 sm:gap-x-4"
      data-slot="turn-body"
    >
      <div aria-hidden className="relative h-6">
        {mark}
      </div>
      <div ref={column} className="relative flex min-w-0 flex-col gap-2">
        {live ? <span className="sr-only">{said}</span> : null}
        {segments.map((segment, index) => (
          <SegmentView
            key={index}
            // The newest thing in a live turn: its run shows its latest step.
            newest={live && index === segments.length - 1 && segment.words === undefined}
            segment={segment}
            shut={folds}
            streaming={live && index === segments.length - 1}
            // The first words lead, and Auni stands by them; what the answer read follows them.
            first={index === firstWords}
            lead={index === firstWords ? lead : undefined}
            // Its work right under its words, on every answer, however the turn ended.
            under={index === lastWords && !hangs ? trail : undefined}
          />
        ))}
        {firstWords === -1 && lead ? <div className="pb-2">{lead}</div> : null}
        {lastWords === -1 && !hangs ? trail : null}
        {thinking ? (
          <div data-mark-anchor="thinking">
            <ThinkingRow />
          </div>
        ) : null}
        {trailing}
        {/* How a turn that ended short ended comes last, nearest the box, after its words, its
            work and what it put up: one order on every answer. */}
        {!live && (stopped || failed) && !ending ? (
          <p className="text-ui text-ink-2" data-mark-anchor={failed ? "failure" : undefined}>
            {said}
          </p>
        ) : null}
        {ending ? <div data-mark-anchor="failure">{ending}</div> : null}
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

/**
 * The marks of where a turn's steps went, once each, in the order it first went there: each the
 * mark its step wears opened (stepMark), so the trail and the opened work are one set. A look in
 * Auni's own book of the owner's money went nowhere, so it leaves no mark: a turn that only
 * checked the money keeps its step one hover away, with the answer's own actions, never a
 * "1 step" under its words (receipts-2 council: a run's trace in the conversation).
 */
function trailMarks(activities: readonly TurnActivity[]): readonly TrailMark[] {
  const marks = new Map<string, TrailMark>();
  for (const { step } of activities) {
    const mark = step && !step.own ? stepMark(step) : null;
    if (mark && !marks.has(mark.key)) marks.set(mark.key, mark);
  }
  return [...marks.values()];
}

/** One run of words and the work that led to it: the work flush, its cards and words after. */
function SegmentView({
  newest,
  segment,
  shut,
  streaming,
  first = false,
  lead,
  under,
}: {
  readonly segment: Segment;
  readonly newest: boolean;
  /** Its work shows behind the marks under the words: only its cards and words show here. */
  readonly shut: boolean;
  readonly streaming: boolean;
  /** The answer's first words: Auni's mark stands by them. */
  readonly first?: boolean;
  /** Under the first block of these words, once it's whole (what the answer read, drawn). */
  readonly lead?: ReactNode;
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
    | { kind: "work"; key: string; nodes: ReactNode[]; running: boolean }
    | { kind: "card"; key: string; node: ReactNode }
  )[] = [];
  const work = (key: string, node: ReactNode, running: boolean) => {
    const previous = parts.at(-1);
    if (previous?.kind === "work") {
      previous.nodes.push(node);
      previous.running ||= running;
    } else parts.push({ kind: "work", key: `work:${key}`, nodes: [node], running });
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
        // A step under way is what Auni is doing, until there are words.
        newestBlock && steps.some(({ status }) => status === "now"),
      );
    for (const activity of block.steps)
      if (activity.cards)
        parts.push({ kind: "card", key: `card:${activity.key}`, node: activity.cards });
  });

  return (
    <>
      {parts.map((part) =>
        part.kind === "work" ? (
          <div
            key={part.key}
            className="flex min-w-0 flex-col"
            data-mark-anchor={part.running ? "step" : undefined}
          >
            {part.nodes}
          </div>
        ) : (
          <div key={part.key} className={CARD_CLASS_NAME}>
            {part.node}
          </div>
        ),
      )}
      {segment.words !== undefined ? (
        <div
          className={cn("flex min-w-0 flex-col gap-0.5", MEASURE)}
          data-mark-anchor={first ? "words" : undefined}
        >
          <Words words={segment.words} streaming={streaming} lead={lead} />
          {under}
        </div>
      ) : null}
    </>
  );
}

/**
 * A run of words. With a `lead` (what the answer read, drawn), its first block stands first and
 * the lead under it, at least 12px clear, once that block is whole; the rest follows the lead.
 */
function Words({
  words,
  streaming,
  lead,
}: {
  readonly words: string;
  readonly streaming: boolean;
  readonly lead?: ReactNode;
}) {
  if (!lead) return <MessageResponse isAnimating={streaming}>{words}</MessageResponse>;
  const split = /\n\s*\n/u.exec(words);
  // Until its first block is whole the lead waits, so it never rides down a growing paragraph.
  if (!split)
    return (
      <>
        <MessageResponse isAnimating={streaming}>{words}</MessageResponse>
        {streaming ? null : <div className="py-3">{lead}</div>}
      </>
    );
  return (
    <>
      <MessageResponse isAnimating={false}>{words.slice(0, split.index)}</MessageResponse>
      <div className="py-3">{lead}</div>
      <MessageResponse isAnimating={streaming}>
        {words.slice(split.index + split[0].length)}
      </MessageResponse>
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
