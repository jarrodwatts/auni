// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/dialog.tsx and dialog-styles.ts, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo,
// app/tokens.css).
"use client";

import * as React from "react";
import { ChevronLeft, XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Halo's sheet, the one shape every dialog takes: paper floating on the one float shadow, at a
 * sheet's corner, with no edge, no band and no chrome. In the middle of a computer's screen,
 * 448px wide; on a phone it rises from the bottom edge and floats 12px off it and off each side,
 * as the tab bar and the reply box do, its foot clear of the home indicator. Its title is a `text-title`, its actions a `DialogFooter`.
 *
 *   +--------------------------------------+
 *   |  Delete this chat?                   |   DialogHeader: the title, and at most one line
 *   |                                      |
 *   |  [ Cancel        ] [ Delete        ] |   DialogFooter: equal halves, or one full width
 *   +--------------------------------------+
 */
export const dialogViewportFitClass =
  "max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] overflow-y-auto *:min-w-0";

/** What dims the page under a dialog or a sheet: a soft ink veil, fading with it. */
export const dialogOverlayClass =
  "fixed inset-0 z-50 bg-scrim duration-200 ease-in-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none";

/**
 * The sheet itself, in the middle of the page it stands over (the shell's <main>, beside the
 * sidebar, as search's sheet is: globals.css `auni-over-page`), easing in from 98% over 200ms.
 * Centred on the window instead, the page's own centred figures (Money's total) peeked out
 * beside every dialog as stray digits.
 */
export const dialogContentClass =
  "auni-over-page group/dialog-content fixed top-[50%] left-[50%] z-50 grid translate-x-[-50%] translate-y-[-50%] gap-5 rounded-sheet bg-sheet p-6 text-ink shadow-float outline-none duration-200 ease-in-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98 motion-reduce:animate-none sm:max-w-md sm:p-7";

/**
 * On a phone: up from the bottom edge, 12px off it and off each side (the phone's floating
 * things all stand there: the tab bar, the reply box), every corner round, sliding 1rem as it
 * fades. Its foot keeps clear of the home indicator.
 */
export const dialogPhoneSheetClass =
  "max-sm:top-auto max-sm:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:left-3 max-sm:w-[calc(100%-1.5rem)] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:max-h-[calc(100dvh-3rem)] max-sm:px-5 max-sm:pt-6 max-sm:pb-5 max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom-4 max-sm:data-[state=closed]:slide-out-to-bottom-4";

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
  /**
   * A quiet round close in its top corner. A sheet whose own actions close it (Cancel, Done)
   * turns it off: one way out is enough.
   */
  showCloseButton?: boolean;
  /** Up from the bottom edge on a phone (`dialogPhoneSheetClass`). */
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
            <SheetClose className="absolute end-4 top-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

/** A sheet's round close: a quiet wash disc with a cross, for keyboards and pointers alike. */
function SheetClose({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="secondary"
      size="icon-sm"
      aria-label="Close"
      className={cn("text-ink-2", className)}
      {...props}
    >
      <XIcon aria-hidden />
    </Button>
  );
}

/**
 * A sheet's bar, the one every sheet with a title in it wears (Settings and its panes, Add money,
 * Withdraw, the wallet's keys, Report a problem): its title centred, 16/600, and one round wash
 * disc at one inset, 32px (36 on a phone). The first sheet of a flow has Close at the bar's end;
 * a step inside one (Withdraw's review) has Back at its start instead: Escape and a tap outside
 * still close it. A place in a sheet of many (a Settings pane) keeps Close at its end beside Back
 * (`backAndClose`), so its bar balances and one tap still leaves. `description` is said to a
 * screen reader only: the sheet shows, it doesn't explain.
 *
 *   |  (<)          Review                   |    a step
 *   |  (<)          You                 (x)  |    a place in Settings
 *   |               Settings            (x)  |    the first sheet
 */
function SheetBar({
  title,
  description,
  onBack,
  backLabel = "Back",
  onClose,
  closeLabel = "Close",
  backAndClose = false,
  className,
}: {
  /** None where the sheet's hero carries its own (`DialogTitle`), as money for a card does. */
  readonly title?: React.ReactNode;
  readonly description?: React.ReactNode;
  /** A step back, as the bar's one control, at its start. */
  readonly onBack?: () => void;
  readonly backLabel?: string;
  /** What closing does beyond closing the dialog (its own state). */
  readonly onClose?: () => void;
  readonly closeLabel?: string;
  /** Close at the end even with Back at the start. */
  readonly backAndClose?: boolean;
  readonly className?: string;
}) {
  return (
    <div
      data-slot="sheet-bar"
      className={cn(
        "grid flex-none grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 px-3 pt-3 sm:grid-cols-[2rem_minmax(0,1fr)_2rem] sm:px-4 sm:pt-4",
        className,
      )}
    >
      <span className="flex justify-start">
        {onBack ? (
          <Button
            variant="secondary"
            size="icon-sm"
            className="text-ink-2"
            aria-label={backLabel}
            onClick={onBack}
          >
            <ChevronLeft aria-hidden />
          </Button>
        ) : null}
      </span>
      {title === undefined ? (
        <span />
      ) : (
        <span className="flex min-w-0 justify-center">
          <DialogTitle className="truncate text-center text-heading text-ink">{title}</DialogTitle>
        </span>
      )}
      {/* The end: Close, none on a step (Back, no Close) unless `backAndClose`. A pane may put
          one thing of its own here (`data-slot`, as the keys' countdown does), which stands in
          Close's place while it is there: one thing opposite Back, and Escape and the page
          behind still close the sheet. */}
      <span
        data-slot="sheet-bar-end"
        className="flex justify-end [&:has([data-bar-own])>[data-sheet-close]]:hidden"
      >
        {onBack && !backAndClose ? null : (
          <DialogPrimitive.Close asChild>
            <SheetClose data-sheet-close="" aria-label={closeLabel} onClick={onClose} />
          </DialogPrimitive.Close>
        )}
      </span>
      {description ? (
        <DialogDescription className="sr-only">{description}</DialogDescription>
      ) : null}
    </div>
  );
}

/** The title and at most one line under it, left, with room for a close in the corner. */
function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex flex-col gap-1.5 text-left group-data-[close-button=true]/dialog-content:pr-10",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A sheet's actions, Halo's one layout: two as equal halves (the other way first, so the main
 * action sits on the right), one at full width. Each takes the row's share; a button in it is
 * `lg`. For a sheet drawn with no padding of its own (`p-0`), it pads itself to the sheet's edge.
 */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-2.5 *:w-full group-[.p-0]/dialog-content:px-6 group-[.p-0]/dialog-content:pb-6 max-sm:group-[.p-0]/dialog-content:px-5 max-sm:group-[.p-0]/dialog-content:pb-5",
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
      className={cn("text-title text-pretty text-ink outline-none", className)}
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
      className={cn("text-body text-pretty text-ink-2 sm:text-ui", className)}
      {...props}
    />
  );
}

/**
 * For a dialog's onOpenAutoFocus: focus lands on its title rather than its first control, so a
 * screen reader starts with what the dialog is, nothing behind it keeps the keyboard, Tab goes on
 * to its first control, and no ring or tooltip shows on a control the owner hasn't reached yet
 * (a confirm opened from a menu by keys would otherwise open with Cancel ringed, as if chosen).
 * A dialog with no title takes focus itself. Every alert dialog does this unless it says not to.
 */
function focusDialogTitle(event: Event) {
  event.preventDefault();
  if (!(event.target instanceof HTMLElement)) return;
  const title = event.target.querySelector<HTMLElement>(
    "[data-slot='dialog-title'], [data-slot='alert-dialog-title']",
  );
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
  SheetBar,
  SheetClose,
  focusDialogTitle,
};
