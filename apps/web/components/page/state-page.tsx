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
 * isn't there), drawn one way wherever it shows: Auni (56px here, a gate's 64), 16px over a
 * 20/600 title, then 24px under it its one way on, the width of one column of 20rem, centred, at
 * every width: a 52px pill, or what the moment shows with its action (a command's row and its
 * Copy, a QR). The parts are here so each page that lays itself out (a gate's rise, a step's
 * still head) still draws them alike.
 *
 *              (o)              56px, 16px under it
 *        Pair this browser      20/600
 *   [ $ auni pair    ( Copy ) ] the way on, 24px under the words, 20rem
 */

/** Auni's size on a whole-page moment. */
export const STATE_AUNI = 56;

/** The one column a page's moment stands in, its way on as wide. */
export const STATE_COLUMN = "mx-auto w-full max-w-[20rem]";

/** A whole-page moment's title. */
export const STATE_TITLE = "text-center text-title text-balance text-ink";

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
 * The way on under a moment's words: one thing to do, 24px under them, as wide as the column: a
 * `Button size="lg"` (an Open), or a gate's command in its row with Copy at its end.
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
    <div
      ref={ref}
      className={cn(STATE_COLUMN, "mt-6 flex flex-col items-stretch gap-2", className)}
    >
      {children}
    </div>
  );
}
