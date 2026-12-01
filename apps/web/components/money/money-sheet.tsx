"use client";

import type { ReactNode } from "react";

import { addressGroups } from "@/components/ui/address";
import { Dialog, DialogContent, focusDialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Where money comes in and goes out (Add money, Withdraw, the wallet's keys), as Halo's sheet:
 * 448px in the middle of a computer's screen, and up from the bottom edge on a phone, where the
 * thumb is. Every one is a hero, so each reads down one centred axis:
 *
 *   +------------------------------------------+
 *   |               Withdraw              (x)  |   SheetBar (ui/dialog.tsx): the title, centred
 *   |                                          |
 *   |                  $120                    |   MoneySheetBody: what it's about
 *   |                                          |
 *   |  [               Review               ]  |   a DialogFooter: one action, or two halves
 *   +------------------------------------------+
 *
 * Focus starts on its title, so a screen reader hears what it is, never a phone keyboard by
 * accident. `held` keeps a tap outside from closing it, for a step that shouldn't vanish on a
 * stray tap (a key being pasted).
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
 * (`addressGroups`), in two lines, `0x` and all in one ink. Lines of as many groups are set to one
 * width, so the block is a clean rectangle whatever the `0x` adds to the first; a shorter last
 * line (Solana's eleven groups break six over five) sits centred under a hero, or at the start
 * inside a field:
 *
 *    0x3dFf BD72 50bf F2cD 4F57          AuniDemo 1111 1111 1111 1111 1111
 *    8a31  5cfA  55e8  31c0  cFF3             1111 1111 1111 1111 1111
 *
 * The groups are spaced, not split by spaces, so a copy of it is the address itself.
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
  const lines = [groups.slice(0, half), groups.slice(half)];
  return (
    <p
      data-address=""
      className={cn(
        "grid w-fit font-mono text-ui text-ink select-all",
        align === "center" && "mx-auto",
        className,
      )}
    >
      {lines.map((line, row) => (
        <span
          key={row}
          className={cn(
            "flex gap-x-[0.6ch] whitespace-nowrap",
            line.length === half
              ? "justify-between"
              : align === "center"
                ? "justify-center"
                : "justify-start",
          )}
        >
          {line.map((group, index) => (
            <span key={index} data-group="">
              {group}
            </span>
          ))}
        </span>
      ))}
    </p>
  );
}
