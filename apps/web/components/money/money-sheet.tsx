"use client";

import { ChevronLeft, Info } from "lucide-react";
import type { ReactNode } from "react";

import { Tip } from "@/components/page/page";
import { addressGroups } from "@/components/ui/address";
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
 * to a screen reader only: the sheet shows, it doesn't explain; `tip` is an (i) beside the title,
 * for the one thing worth knowing a tap away.
 */
export function MoneySheetBar({
  title,
  description,
  tip,
  start,
  onBack,
  className,
}: {
  /** None where the sheet's hero carries its own (`DialogTitle`), as a question does. */
  readonly title?: ReactNode;
  readonly description?: ReactNode;
  /** An (i) just after the title, and what it says. */
  readonly tip?: { readonly label: string; readonly words: string };
  /** What sits at the bar's start, opposite the close. */
  readonly start?: ReactNode;
  /** A step back, as a chevron at the bar's start. */
  readonly onBack?: () => void;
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
        <span className="flex min-w-0 items-center justify-center gap-1.5">
          <DialogTitle className="text-center text-heading text-balance text-ink">
            {title}
          </DialogTitle>
          {tip ? (
            <Tip tip={tip.words}>
              <button
                type="button"
                aria-label={tip.label}
                className="auni-touch-target grid size-6 flex-none place-items-center rounded-full text-ink-3 transition-colors duration-150 hover:text-ink focus-ring"
              >
                <Info aria-hidden className="size-4 sm:size-3.5" />
              </button>
            </Tip>
          ) : null}
        </span>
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
 * An address whole: every character in groups of four, as every address money goes to is
 * (`addressGroups`), in two lines. An EVM address's `0x` sits faint in the block's own start, so
 * both lines are five groups of four whose groups stand in columns, and the block's edge is the
 * `0x`'s, never past it:
 *
 *      centre (a sheet's hero)               start (inside a field, at its inset)
 *    0x3dFf BD72 50bf F2cD 4F57           [ 0x2222 2222 2222 2222 2222
 *      8a31 5cfA 55e8 31c0 cFF3           [   2222 2222 2222 2222 2222
 *
 * An address of an odd count of groups (Solana's eleven) breaks six over five; centred, each line
 * is, so the block keeps a shape. The groups are spaced, not split by spaces, so a copy of it is
 * the address itself.
 */
export function AddressBlock({
  address,
  align = "center",
  className,
}: {
  readonly address: string;
  readonly align?: "center" | "start";
  readonly className?: string;
}) {
  const groups = addressGroups(address);
  const half = Math.ceil(groups.length / 2);
  const hex = groups[0]?.startsWith("0x") ?? false;
  return (
    <p
      data-address=""
      className={cn(
        "w-fit font-mono text-ui text-ink select-all",
        align === "center" ? "mx-auto text-center" : "text-start",
        hex && "ps-[2ch]",
        className,
      )}
    >
      {[groups.slice(0, half), groups.slice(half)].map((line, row) => (
        <span key={row} className="block whitespace-nowrap">
          {line.map((group, index) => (
            <span key={index} data-group="" className="inline-block pe-[0.6ch] last:pe-0">
              {row === 0 && index === 0 && hex ? (
                <>
                  <span className="-ms-[2ch] text-ink-3">0x</span>
                  {group.slice(2)}
                </>
              ) : (
                group
              )}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
