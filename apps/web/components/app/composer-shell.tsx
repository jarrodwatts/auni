// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ComposerSurface.tsx and ChatComposer.tsx, commit 50a1a636). MIT License, Copyright (c) 2026
// T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

/**
 * The reply box's frame, as T3 Code draws its composer: a column as wide as the conversation,
 * and in it one quiet glass card with a hairline edge (a faint highlight along its top in the
 * dark) and no focus ring: the caret is the cue. The words sit at the top, and one row of
 * controls under them ends in Send.
 *
 *   +--------------------------------------------------+
 *   | Ask Auni                                         |   body: px-4 pt-3.5 (sm pt-4) pb-2
 *   |                                                  |
 *   |                [Ask first] [* Opus High]   (^)  |   foot: px-2 pb-2, controls then Send
 *   +--------------------------------------------------+
 *     [evo-t1] | [$9,839]                 [Ask first]     under it, a new take's chip row
 */

/** The column the box stands in: as wide as the conversation (T3's 46rem), centred. */
export const COMPOSER_COLUMN_CLASS_NAME = "relative isolate mx-auto w-full max-w-[46rem]";

/**
 * The card itself: glass over whatever scrolls behind it (solid where a browser can't blur), the
 * sheet's corner, T3's composer shadow (none in the dark), and its hairline edge drawn inside.
 */
export const COMPOSER_BOX_CLASS_NAME =
  "relative z-10 rounded-sheet bg-card/80 glass shadow-composer not-supports-[(backdrop-filter:blur(1px))]:bg-card after:pointer-events-none after:absolute after:inset-0 after:z-20 after:rounded-[inherit] after:border after:border-composer-edge after:shadow-[inset_0_1px_var(--composer-highlight)]";

/** Where the words go, above the controls. */
export const COMPOSER_BODY_CLASS_NAME = "relative px-4 pt-3.5 pb-2 sm:pt-4";

/**
 * The words: 16px on a phone so iOS never zooms, the conversation's 14px at sm and up, two lines
 * tall at least (the box never starts as a sliver), and up to 208px before they scroll.
 */
export const COMPOSER_INPUT_CLASS_NAME =
  "-m-1 block max-h-52 min-h-[calc(2lh+8px)] w-[calc(100%+8px)] resize-none bg-transparent p-1 text-touch text-foreground outline-none placeholder:text-muted-foreground sm:text-reading";

/** The row under the words: the controls, flush right, then Send. */
export const COMPOSER_FOOT_CLASS_NAME = "flex items-center gap-2 px-2 pb-2";

/**
 * Where the box rests under a conversation: the phone's 12px gutter and room above the home bar;
 * wider, the conversation's own frame pads it.
 */
export const COMPOSER_DOCK_CLASS_NAME =
  "relative flex-none px-3 pt-2 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] sm:px-0 sm:pb-0";

/**
 * How far something docked above the box (a money card's sheet) tucks under its top edge: it
 * rises out from behind the box, and sinks back behind it.
 */
export const COMPOSER_DOCK_TUCK_PX = 18;

/**
 * A still copy of the box while a route or thread resolves, the same frame, words and controls'
 * height as the live one, so nothing moves when the live box takes its place.
 */
export function ComposerStandin({ placeholder = "" }: { readonly placeholder?: string }) {
  return (
    <div aria-hidden className={COMPOSER_COLUMN_CLASS_NAME}>
      <div className={COMPOSER_BOX_CLASS_NAME}>
        <div className={COMPOSER_BODY_CLASS_NAME}>
          <span
            className={`${COMPOSER_INPUT_CLASS_NAME} truncate whitespace-pre text-muted-foreground`}
          >
            {placeholder}
          </span>
        </div>
        <div className={`${COMPOSER_FOOT_CLASS_NAME} justify-end`}>
          <span className="size-9 flex-none rounded-full bg-foreground/12 sm:size-8" />
        </div>
      </div>
    </div>
  );
}
