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
 * (`addressGroups`), in two lines on one grid, so the groups stand in columns with one gap between
 * them all. An EVM address's `0x`, the same on every one, is set apart in 45% ink in a column of
 * its own before the grid, so its ten groups are five over five; under a hero the groups (not the
 * `0x`) are centred on the sheet's axis, inside a field the block starts at its inset. Solana's
 * eleven groups are six over five, the shorter line ending early:
 *
 *    0x 3dFf BD72 50bf F2cD 4F57          7xKX tg2C W87d 97TX JSDp bD5j
 *       8a31 5cfA 55e8 31c0 cFF3          Bkhe TqA8 3TZR uJos gAsU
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
  const [first = "", ...rest] = addressGroups(address);
  const prefix = first.startsWith("0x") ? "0x" : "";
  const groups = [first.slice(prefix.length), ...rest];
  const columns = `repeat(${Math.ceil(groups.length / 2)}, auto)`;
  return (
    <p
      data-address=""
      className={cn(
        "grid w-fit gap-x-[0.6ch] font-mono text-ui whitespace-nowrap text-ink select-all",
        // Centred on the groups: as much room after them as the `0x` and its gap take before.
        align === "center" && cn("mx-auto", prefix && "pe-[2.6ch]"),
        className,
      )}
      style={{ gridTemplateColumns: prefix ? `auto ${columns}` : columns }}
    >
      {prefix ? (
        <span data-prefix="" className="row-span-2 text-ink-3">
          {prefix}
        </span>
      ) : null}
      {groups.map((group, index) => (
        <span key={index} data-group="">
          {group}
        </span>
      ))}
    </p>
  );
}
