"use client";

/**
 * The reply box's frame: a column as wide as the conversation, and in it one quiet wash card at a
 * sheet's corner, with no edge and no focus ring: the caret is the cue. The words sit at the
 * top; under them its controls start where the words do, and Send ends the row, set in by as
 * much as the corner is round, so the disc sits in it concentrically.
 *
 *   .--------------------------------------------------.
 *   | I think...                                       |   body: px-5 pt-4 pb-1
 *   |                                                  |
 *   | (hand) [* Claude Opus]                      (^)  |   foot: px-3 pb-3, controls, Send
 *   '--------------------------------------------------'
 *     [evo-t1]  [Bring a wallet]                          under it, first run's chip row
 *
 * A chat's box is one line at rest, a pill: the words, then its one control and Send at the end
 * of the same row. It grows with the words, its control and Send staying at its foot.
 *
 *   ( Ask Auni                                (hand) (^) )   py-2 ps-5 pe-2
 */

/** The column the box stands in: as wide as the conversation (46rem), centred. */
export const COMPOSER_COLUMN_CLASS_NAME = "relative isolate mx-auto w-full max-w-[46rem]";

/** The box itself: Halo's wash, at a sheet's corner, with no edge and no shadow. */
export const COMPOSER_BOX_CLASS_NAME = "relative z-10 rounded-sheet bg-wash";

/** Where the words go, above the controls. */
export const COMPOSER_BODY_CLASS_NAME = "relative px-5 pt-4 pb-1";

/**
 * The words: 16/24 at every width (and so iOS never zooms), two lines tall at least (the box
 * never starts as a sliver), and up to 208px before they scroll.
 */
export const COMPOSER_INPUT_CLASS_NAME =
  "-m-1 block max-h-52 min-h-[calc(2lh+8px)] w-[calc(100%+8px)] resize-none bg-transparent p-1 text-body text-ink outline-none placeholder:text-ink-2";

/** A chat's one-line box: its words, then its control and Send, along one row at its foot. */
export const COMPOSER_PILL_ROW_CLASS_NAME = "relative flex items-end gap-1 py-2 ps-5 pe-2";

/** A chat's words: one line at rest (40px with their 8px above and below), growing to 208px. */
export const COMPOSER_PILL_INPUT_CLASS_NAME =
  "block max-h-52 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-body text-ink outline-none placeholder:text-ink-2";

/** The row under the words: the controls from its start, then Send at its end. */
export const COMPOSER_FOOT_CLASS_NAME = "flex items-center gap-2 px-3 pb-3";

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
export function ComposerStandin({
  placeholder = "",
  pill = false,
}: {
  readonly placeholder?: string;
  /** A chat's one-line box. */
  readonly pill?: boolean;
}) {
  if (pill)
    return (
      <div aria-hidden className={COMPOSER_COLUMN_CLASS_NAME}>
        <div className={`${COMPOSER_BOX_CLASS_NAME} ${COMPOSER_PILL_ROW_CLASS_NAME}`}>
          <span className={`${COMPOSER_PILL_INPUT_CLASS_NAME} truncate whitespace-pre text-ink-2`}>
            {placeholder}
          </span>
          <span className="flex h-10 flex-none items-center">
            <span className="size-10 rounded-full bg-ink/7 sm:size-9" />
          </span>
        </div>
      </div>
    );
  return (
    <div aria-hidden className={COMPOSER_COLUMN_CLASS_NAME}>
      <div className={COMPOSER_BOX_CLASS_NAME}>
        <div className={COMPOSER_BODY_CLASS_NAME}>
          <span className={`${COMPOSER_INPUT_CLASS_NAME} truncate whitespace-pre text-ink-2`}>
            {placeholder}
          </span>
        </div>
        <div className={`${COMPOSER_FOOT_CLASS_NAME} justify-end`}>
          <span className="size-10 flex-none rounded-full bg-ink/7 sm:size-9" />
        </div>
      </div>
    </div>
  );
}
