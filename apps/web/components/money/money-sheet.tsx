"use client";

import Image from "next/image";
import type { ReactNode } from "react";

import { addressGroups } from "@/components/ui/address";
import { Dialog, DialogContent, focusDialogTitle } from "@/components/ui/dialog";
import type { DepositNetwork } from "@/lib/data/portfolio";
import { cn } from "@/lib/utils";

import { NetworkMark } from "./portal/network-mark";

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
 * (`addressGroups`), in two lines, `0x` and all in one ink, every gap between groups the same.
 * Under a hero each line is centred on the sheet's axis, so the block is balanced whatever the
 * `0x` adds to the first (Solana's eleven groups break six over five); inside a field both start
 * at its inset, as text in a field does:
 *
 *    0x3dFf BD72 50bf F2cD 4F57          0x2222 2222 2222 2222 2222
 *     8a31 5cfA 55e8 31c0 cFF3           2222 2222 2222 2222 2222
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
        "flex flex-col font-mono text-ui text-ink select-all",
        align === "center" ? "items-center text-center" : "items-start",
        className,
      )}
    >
      {lines.map((line, row) => (
        <span key={row} className="flex gap-x-[0.6ch] whitespace-nowrap">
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

/**
 * A coin and its network's mark, side by side, the network tucked over the coin's edge (a badge
 * on the coin's corner was too small to read at 10px). A coin Auni has no art for is its
 * network's mark alone.
 */
export function CoinMarks({
  coin,
  network,
}: {
  /** The coin's logo, or null to show the network's mark alone. */
  readonly coin: string | null;
  readonly network: Pick<DepositNetwork, "key" | "logo">;
}) {
  return (
    <span aria-hidden className="flex flex-none items-center">
      {coin ? <Image alt="" height={20} src={coin} width={20} className="rounded-full" /> : null}
      <NetworkMark
        network={network}
        size={20}
        className={coin ? "-ms-1 outline-2 outline-sheet" : undefined}
      />
    </span>
  );
}

/**
 * What an amount is in, as its caption close under it: its `CoinMarks`, then the words ("USDC on
 * Base"). Money landed and Withdraw's review name their money this one way; money for a card
 * puts the same marks in its title, over the amount, as a card's head is drawn.
 */
export function CoinCaption({
  coin,
  network,
  className,
  children,
}: {
  readonly coin: string | null;
  readonly network: Pick<DepositNetwork, "key" | "logo">;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-center justify-center gap-2 text-center text-body font-medium text-ink sm:text-ui",
        className,
      )}
    >
      <CoinMarks coin={coin} network={network} />
      {children}
    </p>
  );
}
