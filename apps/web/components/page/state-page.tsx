import type { ReactNode, Ref } from "react";

import {
  Auni,
  type AuniHandle,
  type AuniLook,
  type AuniMood,
  type AuniSize,
} from "@/components/brand/auni";
import { cn } from "@/lib/utils";

/**
 * A whole page that is one moment rather than a list (a gate, a first-run step, a page that
 * isn't there, a screen that threw), drawn one way wherever it shows: Auni (64px, the opening's
 * and a missing page's 96), 16px over a 20/600 title, then its one way on, the width of one
 * column of 20rem: a 52px pill, or what the moment shows with its action (a command's row and
 * its Copy, a QR). Where the way on stands is one rule (`StateStage`): on a computer 24px under
 * the words, one group at the page's optical middle; on a phone at the foot, in thumb's reach,
 * the words a third of the way down the room. The parts are here so each page that lays itself
 * out (a first-run step's still head) still draws them alike.
 *
 *   computer                          phone
 *              (o)                              (o)
 *        Pair this browser                Pair this browser
 *   [ $ auni pair    ( Copy ) ]
 *                                     [ $ auni pair    ( Copy ) ]
 */

/**
 * Auni's size on every whole-page moment but Auni's own (the opening, a page not found: 96): one
 * size for a gate, a first-run step and an error alike (2026-12-03 council: 56 on first run's
 * and 64 on a gate's were two).
 */
export const STATE_AUNI = 64;

/** The one column a page's moment stands in, its way on as wide. */
export const STATE_COLUMN = "mx-auto w-full max-w-[20rem]";

/** A whole-page moment's title. */
export const STATE_TITLE = "text-center text-title text-balance text-ink";

/**
 * Where a whole-page moment's parts stand, at every width (2026-12-03 council: first run docked
 * its way on at a phone's foot, the gates set theirs under the title, a missing page hugged its
 * words). On a computer, the words (`head`) and the way on are one group at the room's optical
 * middle, 45% of what's left over it, the way on 24px under the words. On a phone the words stand
 * a third of the way down the room and the way on at its foot, the column's width, where first
 * run keeps it and the thumb is. `group` is the words and the way on as one, for a page that
 * moves them as one (a gate's rise); on a phone it has no box of its own.
 */
export function StateStage({
  head,
  wayOn,
  wayOnRef,
  wayOnClassName,
  group,
  className,
}: {
  readonly head: ReactNode;
  readonly wayOn?: ReactNode;
  /** For Auni to look at. */
  readonly wayOnRef?: Ref<HTMLDivElement>;
  readonly wayOnClassName?: string;
  readonly group?: Ref<HTMLDivElement>;
  readonly className?: string;
}) {
  return (
    <div
      className={cn(
        "grid min-h-0 w-full min-w-0 flex-1 grid-rows-[1fr_auto_2fr] text-center",
        "sm:flex sm:flex-col sm:items-center sm:before:flex-[9] sm:before:content-[''] sm:after:flex-[11] sm:after:content-['']",
        className,
      )}
    >
      <div ref={group} className="max-sm:contents sm:flex sm:w-full sm:flex-col sm:items-center">
        <div className="row-start-2 flex w-full flex-col items-center">{head}</div>
        <div className="row-start-3 flex w-full flex-col">
          {wayOn ? (
            <StateWayOn
              ref={wayOnRef}
              className={cn("mt-auto pt-6 sm:mt-6 sm:pt-0", wayOnClassName)}
            >
              {wayOn}
            </StateWayOn>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Auni at the head of a whole-page moment. */
export function StateAuni({
  mood,
  size = STATE_AUNI,
  follows = false,
  lookAt,
  ref,
  className,
}: {
  readonly mood: AuniMood;
  /** A moment that is Auni's own (a page not found) draws it bigger. */
  readonly size?: AuniSize;
  readonly follows?: boolean;
  /** What it keeps its eyes on: the moment's way on, say. */
  readonly lookAt?: AuniLook | null;
  /** For a moment that plays a reaction (a page not found looks about). */
  readonly ref?: Ref<AuniHandle>;
  readonly className?: string;
}) {
  return (
    <Auni
      ref={ref}
      size={size}
      mood={mood}
      follows={follows}
      lookAt={lookAt}
      // 16px to the title under it.
      className={cn("not-last:mb-4", className)}
    />
  );
}

/**
 * The way on of a moment: one thing to do, as wide as the column: a `Button size="lg"` (an Open),
 * or a gate's command in its row with Copy at its end. Where it stands is `StateStage`'s.
 */
export function StateWayOn({
  children,
  ref,
  className,
}: {
  readonly children: ReactNode;
  /** For Auni to look at. */
  readonly ref?: Ref<HTMLDivElement>;
  readonly className?: string;
}) {
  return (
    <div ref={ref} className={cn(STATE_COLUMN, "flex flex-col items-stretch gap-2", className)}>
      {children}
    </div>
  );
}
