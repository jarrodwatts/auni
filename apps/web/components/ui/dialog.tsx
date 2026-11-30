// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/dialog.tsx
// and dialog-styles.ts, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dialogViewportFitClass =
  "max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] overflow-y-auto *:min-w-0";

/**
 * What's under a dialog or a sheet: T3 Code's light frost, never a dark scrim, so the page stays
 * readable behind it. It fades with the dialog.
 */
export const dialogOverlayClass =
  "fixed inset-0 z-50 bg-scrim backdrop-blur-xs duration-200 ease-in-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none";

/**
 * A dialog as glass in the middle of the screen, 512px at most, easing in from 98% over 200ms.
 * The words inside are T3's: a `text-heading` title, `text-ui` muted words under it.
 */
const dialogContentClass =
  "group/dialog-content glass fixed top-[50%] left-[50%] z-50 grid translate-x-[-50%] translate-y-[-50%] gap-4 rounded-sheet border border-glass-edge bg-background/80 p-6 text-popover-foreground shadow-dialog outline-none duration-200 ease-in-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98 motion-reduce:animate-none sm:max-w-lg";

/**
 * T3 Code's dialog on a phone: up from the bottom edge, the screen's full width, square, with an
 * edge only along its top, sliding 1rem as it fades. Its foot keeps clear of the home indicator.
 */
export const dialogPhoneSheetClass =
  "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:max-h-[calc(100dvh-3rem)] max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom-4 max-sm:data-[state=closed]:slide-out-to-bottom-4";

const closeControlGutterClass = "group-data-[close-button=true]/dialog-content:pr-6";

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(dialogOverlayClass, className)}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  overlayClassName,
  showCloseButton = true,
  sheetOnPhone = false,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  overlayClassName?: string;
  showCloseButton?: boolean;
  /** Up from the bottom edge on a phone (`dialogPhoneSheetClass`), as T3 Code's dialogs are. */
  sheetOnPhone?: boolean;
}) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay className={overlayClassName} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-close-button={showCloseButton ? "true" : undefined}
        className={cn(
          dialogContentClass,
          dialogViewportFitClass,
          sheetOnPhone && dialogPhoneSheetClass,
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <Button variant="ghost-ink" size="icon" className="absolute end-2 top-2">
              <XIcon aria-hidden />
              <span className="sr-only">Close</span>
            </Button>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex flex-col gap-2 text-center sm:text-left",
        closeControlGutterClass,
        className,
      )}
      {...props}
    />
  );
}

/**
 * A dialog's actions, right-aligned on a faint band along its foot; on a phone, stacked the
 * screen's width with the first one last (put Cancel first, so the action sits on top). For a
 * dialog drawn with no padding of its own (`p-0`), whose header pads itself (`p-6`).
 */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 rounded-b-[inherit] border-t bg-muted/72 px-6 py-4 max-sm:px-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:flex-wrap sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-heading wrap-anywhere outline-none", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-ui text-muted-foreground", className)}
      {...props}
    />
  );
}

/**
 * For a dialog's onOpenAutoFocus: focus lands on its title rather than its first control, so a
 * screen reader starts with what the dialog is, nothing behind it keeps the keyboard, Tab goes on
 * to its first control, and no ring or tooltip shows on a control the owner hasn't reached yet.
 * A dialog with no title takes focus itself.
 */
function focusDialogTitle(event: Event) {
  event.preventDefault();
  if (!(event.target instanceof HTMLElement)) return;
  const title = event.target.querySelector<HTMLElement>("[data-slot='dialog-title']");
  if (!title) return event.target.focus();
  title.tabIndex = -1;
  title.focus();
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  focusDialogTitle,
};
