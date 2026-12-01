"use client";

import type { ComponentProps } from "react";

import { useKeyboardInset, useMediaQuery } from "@/lib/use-viewport";
import { auniDialogCardClass } from "@/components/ui/auni-dialog";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogFooter } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Scrolls between a fixed title and its fixed actions. On a phone it rises from the bottom edge
 * as Halo's floating sheet, and rides above the keyboard while typing.
 */
const manageDialogCardClass = "flex flex-col gap-0 overflow-hidden p-0 sm:max-w-md sm:p-0";

export function ManageDialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogContent>) {
  const phone = useMediaQuery("(max-width: 639px)");
  const keyboard = useKeyboardInset(phone);
  return (
    <DialogContent
      sheetOnPhone
      showCloseButton={false}
      className={cn(auniDialogCardClass, manageDialogCardClass, className)}
      style={
        keyboard.visible === null
          ? undefined
          : { bottom: keyboard.inset, maxHeight: keyboard.visible - 12 }
      }
      {...props}
    >
      {children}
    </DialogContent>
  );
}

/**
 * Cancel and Save as equal halves at the sheet's foot, under the error line when a save failed.
 * Without `onSave`, Save submits the form it sits in.
 */
export function ManageFooter({
  failed,
  pending,
  canSave,
  onCancel,
  onSave,
  className,
}: {
  readonly failed: boolean;
  readonly pending: boolean;
  readonly canSave: boolean;
  readonly onCancel: () => void;
  readonly onSave?: () => void;
  readonly className?: string;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      {failed ? (
        <p role="alert" className="px-6 pb-3 text-ui text-danger max-sm:px-5">
          Couldn’t save. Try again.
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="secondary" size="lg" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button
          type={onSave ? "button" : "submit"}
          size="lg"
          onClick={onSave}
          disabled={pending || !canSave}
        >
          Save
        </Button>
      </DialogFooter>
    </div>
  );
}

/** A field in a manage dialog: the shared field, for a name or a few lines. */
export const manageFieldClass = cn(inputClass, "block h-auto py-3 sm:h-auto sm:py-2.5");
