"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { Auni } from "@/components/brand/auni";
import { AuniScope, useAuni, useAuniScope } from "@/components/brand/director";
import { durations, easings, reducedMotion } from "@/lib/motion";

/** The mark beside an answer's line, and beside the line that says the turn failed. */
const MARK = 20;
const SORRY_MARK = 24;
/** The line the mark sits on: an answer's 16/24 words. */
const LINE = 24;
/** How quickly a move of the mark settles: about 280 ms, no overshoot (critically damped). */
const OMEGA = 15;
/** How long a chat's Auni waits, unseen, for an answer to take it up again before it goes. */
const LET_GO_MS = 2_000;
/** Moving on to a new answer, it comes from no further than this (px): never a long flight. */
const HANDOVER = 56;

/**
 * Where in its answer the mark stands, first found first: the answer's first words (waiting
 * beside them while their card waits); else "Thinking", the step under way. One rule on every
 * chat: the mark leads its answer. When the turn failed, it is sorry on the line that says so,
 * where the owner's eye is, as it is by words that may not have reached it (2026-12-03 council:
 * sorry by the first words of a long answer, and on the notice under a bubble, were two places).
 * Never a step's result or a strip of the owner's money.
 */
const ANCHORS = ["words", "failure", "thinking", "step"] as const;
const FAILED_ANCHORS = ["failure", "words", "thinking", "step"] as const;

/** The line in an answer's column its mark stands by (ANCHORS), if any. */
export function markAnchor(column: ParentNode, failed = false): Element | null {
  for (const anchor of failed ? FAILED_ANCHORS : ANCHORS) {
    const line = column.querySelector(`[data-mark-anchor="${anchor}"]`);
    if (line) return line;
  }
  return null;
}

/** The answer the mark is in: its margin (`cell`), its column, and whether its turn failed. */
interface Slot {
  readonly cell: HTMLElement;
  readonly column: RefObject<HTMLElement | null>;
  readonly failed: boolean;
}

/** An answer asking for its chat's mark: where, and how strongly (the launch stage outranks). */
interface Claim {
  readonly slot: Slot;
  readonly rank: number;
  readonly order: number;
}

/** One chat's mark: the element it is drawn in, where it is, and who asks for it. */
interface ChatMark {
  readonly host: HTMLSpanElement;
  readonly slot: { current: Slot | null };
  readonly jump: { current: number | null };
  readonly claims: Map<HTMLElement, Claim>;
}

interface ThreadMarksValue {
  /** An answer in chat `scope` asks for its mark (null: gives it back). */
  readonly claim: (
    scope: string,
    cell: HTMLElement,
    asked: {
      readonly column: RefObject<HTMLElement | null>;
      readonly failed: boolean;
      readonly rank: number;
    } | null,
  ) => void;
}

const ThreadMarksContext = createContext<ThreadMarksValue | null>(null);

/**
 * How strongly answers here ask for their chat's mark: the launch stage, drawn over the chat
 * while it starts, outranks the chat beneath (1), until it hands over (-1). Elsewhere 0.
 */
export const MarkRank = createContext(0);

/**
 * Each chat's one live Auni (its mark), for the whole workspace: drawn in the latest answer's
 * margin, the launch stage's while it stands over a starting chat, then the chat's own. A new
 * answer, or the chat taking over from its stage, takes it over: the same Auni, mid-mood, never a
 * second face nor a fresh one that starts over (a failure told as the stage hands over still
 * flinches, sinks and shakes, seen).
 */
export function ThreadMarks({ children }: { readonly children: ReactNode }) {
  const marks = useRef(new Map<string, ChatMark>());
  const order = useRef(0);
  const [shown, setShown] = useState<
    readonly { readonly scope: string; readonly mark: ChatMark; readonly failed: boolean }[]
  >([]);
  const claim = useCallback<ThreadMarksValue["claim"]>((scope, cell, asked) => {
    let mark = marks.current.get(scope);
    if (!mark) {
      if (!asked) return;
      mark = {
        host: document.createElement("span"),
        slot: { current: null },
        jump: { current: null },
        claims: new Map(),
      };
      marks.current.set(scope, mark);
    }
    if (asked) {
      order.current += 1;
      mark.claims.set(cell, {
        slot: { cell, column: asked.column, failed: asked.failed },
        rank: asked.rank,
        order: order.current,
      });
    } else mark.claims.delete(cell);
    const best = [...mark.claims.values()].sort((a, b) => b.rank - a.rank || b.order - a.order)[0];
    const was = mark.slot.current;
    if (best?.slot.cell !== was?.cell) {
      // Where it is drawn now, kept as it leaves an answer: the next takes it on from there.
      mark.jump.current = drawnTop(mark.host) ?? mark.jump.current;
      if (best) moveInto(mark.host, best.slot.cell, mark.jump.current);
      else detach(mark.host);
    }
    mark.slot.current = best?.slot ?? null;
    const show = () =>
      setShown(
        [...marks.current].map(([id, each]) => ({
          scope: id,
          mark: each,
          failed: each.slot.current?.failed ?? false,
        })),
      );
    // Given back by every answer, the chat's Auni waits, unseen, a while before it goes: the
    // answer a new one replaces gives it back just before the new one asks, and a chat may show
    // no answer of Auni's for a moment. Taken up again, it is the same Auni, in the mood it is in
    // now (its time went on unseen), never a fresh one starting over.
    if (!best)
      window.setTimeout(() => {
        if (mark.claims.size > 0 || marks.current.get(scope) !== mark) return;
        marks.current.delete(scope);
        show();
      }, LET_GO_MS);
    else show();
  }, []);
  const value = useMemo(() => ({ claim }), [claim]);
  return (
    <ThreadMarksContext value={value}>
      {children}
      {shown.map(({ scope, mark, failed }) =>
        createPortal(
          <AuniScope id={scope}>
            <MarkFace host={mark.host} slot={mark.slot} jump={mark.jump} failed={failed} />
          </AuniScope>,
          mark.host,
          scope,
        ),
      )}
    </ThreadMarksContext>
  );
}

/**
 * The chat's mark in an answer's margin: the chat's one Auni (ThreadMarks) where there is one,
 * else its own (an answer drawn on its own, outside any chat).
 */
export function TurnMark({
  column,
  failed,
}: {
  /** The answer's column, where its anchors are (`data-mark-anchor`). */
  readonly column: RefObject<HTMLElement | null>;
  readonly failed: boolean;
}) {
  const marks = use(ThreadMarksContext);
  const scope = useAuniScope();
  const rank = use(MarkRank);
  const cell = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const own = cell.current;
    if (!marks || !scope || !own) return undefined;
    marks.claim(scope, own, { column, failed, rank });
    return () => marks.claim(scope, own, null);
  }, [marks, scope, column, failed, rank]);
  if (marks && scope) return <span ref={cell} className="absolute inset-0" />;
  return <OwnMark column={column} failed={failed} />;
}

/** An answer's own mark, where no chat holds one. */
function OwnMark({
  column,
  failed,
}: {
  readonly column: RefObject<HTMLElement | null>;
  readonly failed: boolean;
}) {
  const cell = useRef<HTMLSpanElement>(null);
  const [host, setHost] = useState<HTMLSpanElement | null>(null);
  const slot = useRef<Slot | null>(null);
  const jump = useRef<number | null>(null);
  useLayoutEffect(() => {
    slot.current = cell.current ? { cell: cell.current, column, failed } : null;
  });
  return (
    <span ref={cell} className="absolute inset-0">
      <span ref={setHost}>
        {host ? <MarkFace host={host} slot={slot} jump={jump} failed={failed} /> : null}
      </span>
    </span>
  );
}

/**
 * The chat's one live Auni, in the latest answer's margin: the director's mood (thinking,
 * working, waiting on a card, leaning into the hold, glad, sorry), beside the answer's first
 * words once there are any (before them, beside what it's doing), a little bigger and on the
 * line that says so when the turn failed, or by the owner's words under their bubble when those
 * may not have reached it (SentFailure). While a card docked on the box waits, is held, sends and lands, it stays in
 * that margin, where every answer's mark is, and looks toward the card (the director's lookAt,
 * the hold's pill): beside the sheet, never on it, and never adrift over it. Any change of what
 * it stands by, or of where that is, it eases to (a scroll moves it with the words, as they
 * are), so it is never yanked mid-mood.
 *
 *   (o) Two names I'd add, if you agree.       words
 *        \
 *         ╭───────────────────────────╮        ...a card docks: it looks down to it
 *         │  Buy Coinbase and Nvidia  │
 */
function MarkFace({
  host,
  slot,
  jump,
  failed,
}: {
  /** The element it is drawn in, moved into the answer's margin. */
  readonly host: HTMLElement;
  readonly slot: RefObject<Slot | null>;
  /** Where it was drawn (viewport px) before it moved to a new answer, once. */
  readonly jump: RefObject<number | null>;
  readonly failed: boolean;
}) {
  const direction = useAuni();
  // A little bigger wherever it is at a loss: on a failed turn's line, by words that may not
  // have reached it, by a card that didn't send.
  const size = failed || direction.mood === "sorry" ? SORRY_MARK : MARK;

  useLayoutEffect(() => dress(host), [host]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let target: Place | null = null;
    let cell: HTMLElement | null = null;
    // What the mark is still to travel to its target (px), and how fast, down and across: each
    // eases out to 0 on the same spring.
    const down = { behind: 0, speed: 0 };
    const across = { behind: 0, speed: 0 };
    let drawn = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.064, (now - last) / 1000);
      last = now;
      const where = slot.current;
      const margin = where?.cell.isConnected ? where.cell.getBoundingClientRect() : null;
      if (!where || !margin) return;
      const place = placeOf(margin, where.column.current, where.failed);
      if (place) {
        const from = jump.current;
        jump.current = null;
        // Moved into a new answer, it was drawn by hand where it had been (moveInto): what was
        // last drawn here no longer says where it is, so the next place is always drawn.
        if (where.cell !== cell) drawn = "";
        if (target === null || reducedMotion()) {
          down.behind = down.speed = across.behind = across.speed = 0;
        } else if (where.cell !== cell) {
          // A new answer took it over: from where it was, or from just above where it goes.
          const away = from === null ? -HANDOVER : from - (margin.top + place.y);
          down.behind = Math.max(-HANDOVER, Math.min(HANDOVER, away));
          down.speed = 0;
          across.behind = target.x - place.x;
        } else {
          // What it stands by moved, or it stands by something else now: it eases there.
          down.behind += target.y - place.y;
          across.behind += target.x - place.x;
        }
        target = place;
        cell = where.cell;
      }
      if (target === null) return;
      ease(down, dt);
      ease(across, dt);
      const y = Math.round((target.y + down.behind) * 4) / 4;
      const x = Math.round((target.x + across.behind) * 4) / 4;
      const at = `${x},${y}`;
      if (at === drawn) return;
      drawn = at;
      placeAt(host, x, y);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [host, slot, jump]);

  // Grown into the failure's line, or back: the change of size is drawn, never a jump.
  const face = useRef<HTMLSpanElement>(null);
  const sized = useRef(size);
  useLayoutEffect(() => {
    const was = sized.current;
    sized.current = size;
    const drawn = face.current;
    if (was === size || !drawn || reducedMotion() || typeof drawn.animate !== "function") return;
    drawn.animate([{ transform: `scale(${was / size})` }, { transform: "scale(1)" }], {
      duration: durations.standard,
      easing: easings.settle,
    });
  }, [size]);

  return (
    <span ref={face} className="flex">
      <Auni size={size} {...direction} />
    </span>
  );
}

/** Where the mark stands, in px from its margin's top left. */
interface Place {
  readonly x: number;
  readonly y: number;
}

/** A step of the mark's spring toward its place: what is `behind` eases out to 0. */
function ease(axis: { behind: number; speed: number }, dt: number): void {
  axis.speed += (-OMEGA * OMEGA * axis.behind - 2 * OMEGA * axis.speed) * dt;
  axis.behind += axis.speed * dt;
  if (Math.abs(axis.behind) < 0.1 && Math.abs(axis.speed) < 1) axis.behind = axis.speed = 0;
}

/**
 * Where the mark goes now, from its margin's top left: by the owner's words that may not have
 * reached it, else by its anchor in the answer. Null when nothing says (it stays where it is).
 */
function placeOf(margin: DOMRect, column: HTMLElement | null, failed: boolean): Place | null {
  // Words of the owner's that may not have reached it, said under their bubble: it goes to
  // them, on their line (its place there is as wide as it is at a loss, SORRY_MARK).
  const unsent = column
    ?.closest('[data-slot="conversation-content"]')
    ?.querySelector('[data-mark-anchor="unsent"]');
  if (unsent) {
    const line = unsent.getBoundingClientRect();
    return {
      x: line.left + (line.width - margin.width) / 2 - margin.left,
      y: line.top + (line.height - LINE) / 2 - margin.top,
    };
  }
  const line = column ? markAnchor(column, failed) : null;
  return line ? { x: 0, y: line.getBoundingClientRect().top - margin.top } : null;
}

// The mark's element is moved and placed by hand, outside React's drawing: a chat's one Auni
// goes from answer to answer without being drawn again.

/** Dresses the element the mark is drawn in: on its margin's top line, the width of the margin. */
function dress(host: HTMLElement): void {
  host.dataset.turnMark = "";
  host.className =
    "pointer-events-none absolute start-0 top-0 flex h-6 w-5 items-center justify-center";
}

/** Where the mark is drawn on the screen now (its top, viewport px), if it is. */
function drawnTop(host: HTMLElement): number | null {
  return host.isConnected ? host.getBoundingClientRect().top : null;
}

/** Into a new answer's margin, drawn where it was on the screen (`from`) until it eases there. */
function moveInto(host: HTMLElement, cell: HTMLElement, from: number | null): void {
  cell.append(host);
  if (from !== null) placeAt(host, 0, from - cell.getBoundingClientRect().top);
}

function detach(host: HTMLElement): void {
  host.remove();
}

/** `x` px across and `y` px down from its margin's top left. */
function placeAt(host: HTMLElement, x: number, y: number): void {
  host.style.transform = `translate(${x}px, ${y}px)`;
}
