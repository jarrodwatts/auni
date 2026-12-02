"use client";

/**
 * The reply box's frame, one for every box in Auni (a chat's, a new take's, first run's): a
 * column as wide as the conversation, and in it one quiet wash card at a sheet's corner, with no
 * edge and no focus ring: the caret is the cue. One line at rest, a pill: the words, then its
 * controls and Send at the end of the same row. It grows with the words, its controls and Send
 * staying at its foot. On a phone, two controls take a row of their own under the words
 * (composer.css), so the words keep the width.
 *
 *   ( I think…                     (hand) Ask first v  Opus v (^) )   py-2 ps-5 pe-2
 *
 *   ( I think…                            )                          a phone, two controls
 *   ( (hand) Ask first v  Opus v      (^) )
 */

/** The column the box stands in: as wide as the conversation (46rem), centred. */
export const COMPOSER_COLUMN_CLASS_NAME = "relative isolate mx-auto w-full max-w-[46rem]";

/** The box itself: Halo's wash, at a sheet's corner, with no edge and no shadow. */
export const COMPOSER_BOX_CLASS_NAME = "relative z-10 rounded-sheet bg-wash";

/** The box's one row: its words, then its controls and Send, at its foot. */
export const COMPOSER_PILL_ROW_CLASS_NAME = "relative flex items-end gap-1 py-2 ps-5 pe-2";

/**
 * The words: 16/24 at every width (and so iOS never zooms), one line at rest (40px with their 8px
 * above and below), growing to 208px before they scroll.
 */
export const COMPOSER_PILL_INPUT_CLASS_NAME =
  "block max-h-52 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-body text-ink outline-none placeholder:text-ink-2";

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
 * A still copy of the box while a route or thread resolves: the same frame, words' height and
 * Send as the live one at rest (the quiet disc, its arrow in ink-3), so nothing moves when the
 * live box takes its place. Without `placeholder` it says nothing, as a chat's box does before
 * its chat is here: a box that asks for words it can't send yet would ask the owner to type.
 *
 *   ( Ask Auni                       (^) )      a route resolving
 *   (                                (^) )      a chat's first read
 */
export function ComposerStandin({ placeholder = "" }: { readonly placeholder?: string }) {
  return (
    <div aria-hidden className={COMPOSER_COLUMN_CLASS_NAME}>
      <div className={`${COMPOSER_BOX_CLASS_NAME} ${COMPOSER_PILL_ROW_CLASS_NAME}`}>
        <span className={`${COMPOSER_PILL_INPUT_CLASS_NAME} truncate whitespace-pre text-ink-2`}>
          {placeholder}
        </span>
        <span className="flex h-10 flex-none items-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-ink/7 text-ink-3 sm:size-9">
            <SendArrow />
          </span>
        </span>
      </div>
    </div>
  );
}

/** The send arrow: a 14px stroke, round ends. */
export function SendArrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 11.5V2.5M7 2.5L3 6.5M7 2.5L11 6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
