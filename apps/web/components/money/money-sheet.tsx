"use client";

import type { ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  focusDialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Where money comes in and goes out (Add money, Withdraw, the wallet's keys), as T3's dialog: a
 * glass card 448px wide in the middle of a computer's screen, and up from the bottom edge on a
 * phone, where the thumb is. Its parts: `MoneySheetHead` (the title, 20px, and a line under it),
 * `MoneySheetBody`, then a `DialogFooter` band with the actions. Focus starts on its title, so a
 * screen reader hears what it is, never a phone keyboard by accident. `held` keeps a tap outside
 * from closing it, for a step that shouldn't vanish on a stray tap (the keys).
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
        className={cn("flex flex-col gap-0 p-0 sm:max-w-md", className)}
        onOpenAutoFocus={focusDialogTitle}
        onInteractOutside={held ? (event) => event.preventDefault() : undefined}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** A money sheet's title and the line under it; `quiet` says the line to a screen reader only. */
export function MoneySheetHead({
  title,
  description,
  quiet = false,
  children,
}: {
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly quiet?: boolean;
  /** Anything under the line: the way to add other money. */
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 px-4 pt-5 pr-12 pb-2 sm:px-6 sm:pt-6 sm:pr-14 sm:pb-3">
      <DialogTitle className="text-heading text-ink">{title}</DialogTitle>
      {description ? (
        <DialogDescription className={cn(quiet && "sr-only")}>{description}</DialogDescription>
      ) : null}
      {children}
    </div>
  );
}

/** What a money sheet holds, between its head and its footer band. */
export function MoneySheetBody({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-4 px-4 pt-1 pb-5 sm:px-6 sm:pb-6", className)}>
      {children}
    </div>
  );
}

/**
 * An address whole, as T3's info block draws one: mono, the first and last characters people
 * check it by in ink, the middle quieter, wrapping anywhere so none of it is ever hidden.
 */
export function AddressBlock({
  address,
  className,
}: {
  readonly address: string;
  readonly className?: string;
}) {
  const head = address.startsWith("0x") ? 6 : 4;
  return (
    <p
      className={cn(
        "rounded-control border border-border/70 bg-background/55 px-3 py-2.5 text-center font-mono text-caption leading-[18px] wrap-anywhere text-foreground/70",
        className,
      )}
    >
      <b className="font-semibold text-foreground">{address.slice(0, head)}</b>
      {address.slice(head, -4)}
      <b className="font-semibold text-foreground">{address.slice(-4)}</b>
    </p>
  );
}
