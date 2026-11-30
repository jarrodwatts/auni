import type { RefObject } from "react";

import { Mascot, type MascotState } from "@/components/brand/mascot";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** The frost under a dialog (the primitives wear it already; kept for a hand-built one). */
export const auniDialogOverlayClass = "bg-veil backdrop-blur-xs";

/** A dialog of Auni's own: T3 Code's glass card, 448px wide, its words padded 24px in. */
export const auniDialogCardClass = "gap-0 rounded-sheet p-6 sm:max-w-md";

export const auniDialogTitleClass = "text-heading text-ink";

export const auniDialogDescriptionClass = "mt-2 text-ui text-muted-foreground";

/** A dialog's full-width action, where a form ends in one (Review, Show keys). */
export const auniDialogPrimaryButtonClass = buttonVariants({
  variant: "primary",
  size: "lg",
  className: "w-full",
});

export const auniDialogDestructiveButtonClass = buttonVariants({
  variant: "destructive",
  size: "lg",
  className: "w-full",
});

export const auniDialogOutlineButtonClass = buttonVariants({
  variant: "secondary",
  size: "lg",
  className: "w-full",
});

/** A confirm's or a notice's card: no padding of its own, so its footer band runs edge to edge. */
const bandedDialogClass = "gap-0 p-0 sm:max-w-lg";

/**
 * The mascot leads a popup where Auni itself waits on the owner (a withdrawal, a report). The
 * generic ones below go without it: a confirm or a notice is chrome, and the mascot is never that.
 */
export function AuniDialogMascot({ state }: { readonly state: MascotState }) {
  return (
    <div className="mx-auto mt-1 w-fit">
      <Mascot className="auni-onb-mascot" size={56} state={state} />
    </div>
  );
}

/**
 * Asks before something that's hard to take back. Cancel takes focus, so a stray Enter keeps
 * things as they are. It opens from state, not a Radix trigger, so a dialog opened by a button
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
  /** The destructive button's word, such as "Archive". */
  readonly verb: string;
  readonly returnFocus?: RefObject<HTMLElement | null>;
  readonly onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        sheetOnPhone
        className={bandedDialogClass}
        onCloseAutoFocus={(event) => {
          if (!returnFocus) return;
          event.preventDefault();
          returnFocus.current?.focus();
        }}
      >
        <AlertDialogHeader className="p-6 max-sm:px-4 max-sm:pt-5 max-sm:pb-4">
          <AlertDialogTitle className={cn(auniDialogTitleClass, "line-clamp-2 break-words")}>
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <DialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {verb}
          </AlertDialogAction>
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
      <AlertDialogContent sheetOnPhone className={bandedDialogClass}>
        <AlertDialogHeader className="p-6 max-sm:px-4 max-sm:pt-5 max-sm:pb-4">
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
