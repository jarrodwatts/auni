"use client";

import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

import { Address } from "@/components/ui/address";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  SheetClose,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Where money comes in and goes out (Add money, Withdraw, the wallet's keys), as Halo's sheet:
 * 448px in the middle of a computer's screen, and up from the bottom edge on a phone, where the
 * thumb is. Every one is a hero, so each reads down one centred axis:
 *
 *   +------------------------------------------+
 *   |  (<)          Withdraw              (x)  |   MoneySheetBar: the title, centred
 *   |                                          |
 *   |                  $120                    |   MoneySheetBody: what it's about
 *   |                                          |
 *   |  [               Review               ]  |   a DialogFooter: one action, or two halves
 *   +------------------------------------------+
 *
 * Focus starts on its title, so a screen reader hears what it is, never a phone keyboard by
 * accident. `held` keeps a tap outside from closing it, for a step that shouldn't vanish on a
 * stray tap (the keys).
 */
export function MoneySheet({
  open,
  onOpenChange,
  held = false,
  className,
  children,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly held?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sheetOnPhone
        showCloseButton={false}
        // The sheet pads nothing itself: its bar, body and footer each run to its edge.
        className={cn("flex flex-col gap-0 p-0 sm:max-w-md sm:p-0 max-sm:p-0", className)}
        onOpenAutoFocus={focusDialogTitle}
        onInteractOutside={held ? (event) => event.preventDefault() : undefined}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

/**
 * A money sheet's bar: its title centred, 16px, with the round close at its end and, at its
 * start, a way back or whatever the step keeps there (the keys' countdown). `description` is said
 * to a screen reader only: the sheet shows, it doesn't explain. `quiet` keeps the title for a
 * screen reader alone, where the sheet's own hero says it (money that landed).
 */
export function MoneySheetBar({
  title,
  description,
  start,
  onBack,
  quiet = false,
  className,
}: {
  /** None where the sheet's hero carries its own (`DialogTitle`), as a question does. */
  readonly title?: ReactNode;
  readonly description?: ReactNode;
  /** What sits at the bar's start, opposite the close. */
  readonly start?: ReactNode;
  /** A step back, as a chevron at the bar's start. */
  readonly onBack?: () => void;
  readonly quiet?: boolean;
  readonly className?: string;
}) {
  return (
    <div
      data-slot="money-sheet-bar"
      className={cn(
        "grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-2 px-3 pt-3 sm:grid-cols-[2rem_minmax(0,1fr)_2rem] sm:px-4 sm:pt-4",
        className,
      )}
    >
      <span className="flex justify-start">
        {onBack ? (
          <Button
            variant="secondary"
            size="icon-sm"
            className="text-ink-2"
            aria-label="Back"
            onClick={onBack}
          >
            <ChevronLeft aria-hidden />
          </Button>
        ) : (
          start
        )}
      </span>
      {title === undefined ? (
        <span />
      ) : (
        <DialogTitle
          className={cn(
            "text-center text-heading text-balance text-ink transition-opacity duration-300",
            quiet && "opacity-0",
          )}
        >
          {title}
        </DialogTitle>
      )}
      <span className="flex justify-end">
        <DialogClose asChild>
          <SheetClose />
        </DialogClose>
      </span>
      {description ? (
        <DialogDescription className="sr-only">{description}</DialogDescription>
      ) : null}
    </div>
  );
}

/** What a money sheet holds, between its bar and its footer. */
export function MoneySheetBody({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-5 px-5 pt-4 pb-6 sm:px-6 sm:pt-5", className)}>
      {children}
    </div>
  );
}

/**
 * An address whole, drawn as every address money goes to is (`Address`): every character in
 * groups of four, wrapping only between them into even lines, so none of it is ever hidden or
 * broken mid-group. Centred, as a sheet's hero is; on the wash with `staged`, where it is the one
 * thing to check before money goes.
 */
export function AddressBlock({
  address,
  staged = false,
  className,
}: {
  readonly address: string;
  readonly staged?: boolean;
  readonly className?: string;
}) {
  return (
    <p
      className={cn(
        "mx-auto w-full max-w-[17rem] text-center [&_[data-address]]:text-center",
        staged && "max-w-none rounded-stage bg-wash px-6 py-4",
        className,
      )}
    >
      <Address value={address} className="justify-center" />
    </p>
  );
}
