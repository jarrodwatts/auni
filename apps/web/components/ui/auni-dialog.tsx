import type { RefObject } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

/** A dialog of Auni's own: Halo's sheet (dialog.tsx), 448px wide, its words padded in. */
export const auniDialogCardClass = "gap-0 sm:max-w-md";

export const auniDialogTitleClass = "text-title text-ink";

export const auniDialogDescriptionClass = "mt-1.5 text-body text-ink-2 sm:text-ui";

/**
 * A confirm's or a notice's sheet: its question centred, then its answers, 24px under it. 448px
 * wide. Every two-way confirm in Auni has this one shape (a move's sheet, turning an app off,
 * money landed): the question on the middle axis, the answer that does it as one full-width
 * pill, and the other way as quiet words under it.
 *
 *            Delete this chat?
 *       Money and past moves stay.
 *   (           Delete            )
 *               Cancel
 */
const askingClass = "gap-6 text-center sm:max-w-md";

/**
 * A confirm whose other way is quiet words: their pill's own room (52px round 24px words) is
 * already space under them, so the sheet's foot gives back as much, and the words sit as far
 * from its bottom edge as the question does from its top.
 */
const quietFootClass = "sm:pb-4 max-sm:pb-3";

/**
 * Asks before something that's hard to take back: the question, at most one short line (8 words
 * or fewer), then the verb as Halo's main action, the ink pill, which the question itself makes
 * plain is taking something away (no red fill: cobalt is the only hue, and red means a failure);
 * and Cancel, quiet words under it. Focus lands on the question (AlertDialogContent), so nothing
 * looks chosen and a stray Enter keeps things as they are. It opens from state, not a Radix trigger, so a dialog opened by a button that stays on
 * screen passes that button as `returnFocus`: else a keyboard user who cancels loses their
 * place. Without one, focus goes where the dialog would send it.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  verb,
  returnFocus,
  onConfirm,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly body: string;
  /** The answer that does it, such as "Delete": the question's own verb. */
  readonly verb: string;
  readonly returnFocus?: RefObject<HTMLElement | null>;
  readonly onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        sheetOnPhone
        className={cn(askingClass, quietFootClass)}
        onCloseAutoFocus={(event) => {
          if (!returnFocus) return;
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogTitle className={cn(auniDialogTitleClass, "line-clamp-2 break-words")}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col items-stretch gap-1">
          <AlertDialogAction onClick={onConfirm}>
            {verb}
          </AlertDialogAction>
          <AlertDialogCancel variant="ghost" className="text-ink-2 hover:text-ink">
            Cancel
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Says why something the person asked for can't happen yet, in a calm sentence, with one button
 * to close it: a refusal they should read, not a toast that slips away.
 */
export function NoticeDialog({
  open,
  onOpenChange,
  title,
  body,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly body: string;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent sheetOnPhone className={askingClass}>
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogTitle className={cn(auniDialogTitleClass, "line-clamp-2 break-words")}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogAction className="w-full">Got it</AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
