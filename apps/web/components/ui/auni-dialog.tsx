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
import { DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** A dialog of Auni's own: Halo's sheet (dialog.tsx), 448px wide, its words padded in. */
export const auniDialogCardClass = "gap-0 sm:max-w-md";

export const auniDialogTitleClass = "text-title text-ink";

export const auniDialogDescriptionClass = "mt-1.5 text-body text-ink-2 sm:text-ui";

/**
 * A confirm's or a notice's sheet: its question, then its answers, 24px under it. 448px wide; a
 * quoted chat title runs on and wraps where the line is full, never leaving one word alone.
 */
const askingClass = "gap-6 sm:max-w-md";

/**
 * Asks before something that's hard to take back: the question, at most one short line (8 words
 * or fewer), then Cancel, a wash pill, and the verb, Halo's main action, the ink pill: the
 * question already says what it does, so the answer needs no colour of its own. Focus lands on
 * the question (AlertDialogContent), so nothing looks chosen and a stray Enter keeps things as
 * they are. It opens from state, not a Radix trigger, so a dialog opened by a button
 * that stays on screen passes that button as `returnFocus`: else a keyboard user who cancels
 * loses their place. Without one, focus goes where the dialog would send it.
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
        className={askingClass}
        onCloseAutoFocus={(event) => {
          if (!returnFocus) return;
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className={cn(auniDialogTitleClass, "line-clamp-2 break-words")}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <DialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{verb}</AlertDialogAction>
        </DialogFooter>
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
        <AlertDialogHeader>
          <AlertDialogTitle className={cn(auniDialogTitleClass, "line-clamp-2 break-words")}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <DialogFooter>
          <AlertDialogAction>Got it</AlertDialogAction>
        </DialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
