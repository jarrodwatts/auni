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

/**
 * A coin and its network's mark, side by side, the network tucked over the coin's edge (a badge
 * on the coin's corner was too small to read at 10px), cut out of it by the surface they sit on
 * (`on`: a sheet, or a card's wash). A coin Auni has no art for is its network's mark alone.
 */
export function CoinMarks({
  coin,
  network,
  on = "sheet",
}: {
  /** The coin's logo, or null to show the network's mark alone. */
  readonly coin: string | null;
  readonly network: Pick<DepositNetwork, "key" | "logo">;
  readonly on?: "sheet" | "wash";
}) {
  return (
    <span aria-hidden className="flex flex-none items-center">
      {coin ? <Image alt="" height={20} src={coin} width={20} className="rounded-full" /> : null}
      <NetworkMark
        network={network}
        size={20}
        className={coin ? cn("-ms-1 outline-2", CUT_FROM[on]) : undefined}
      />
    </span>
  );
}

/** The outline that cuts a network's mark out of the coin under it: the surface's own colour. */
const CUT_FROM = { sheet: "outline-sheet", wash: "outline-wash" } as const;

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
