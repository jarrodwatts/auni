// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ThreadDetailsCard.tsx and threadDetailsCardLayout.ts, commit 50a1a636). MIT License,
// Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { Popover as PopoverPrimitive } from "radix-ui";
import { useLayoutEffect, useState, type ReactNode, type RefObject } from "react";

import { AuniSheet } from "@/components/ui/auni-sheet";
import { cn } from "@/lib/utils";

/**
 * Where the details go: a pane down the chat's right side when the chat is wide enough to keep
 * its column 640px beside it, a popover from its toggle when not, and a sheet from the bottom on
 * a phone.
 */
export type DetailsMode = "inline" | "pop" | "sheet";

/**
 * The pane's width and its inset from the window's edge; the chat's own 32px each side (its
 * frame's padding) is the room between the two, and its column at least 640px.
 */
const CARD = 300;
const INSET = 12;
const GUTTER = 64;
const COLUMN = 640;

/** The room the chat gives up on its right while the pane is open beside it. */
export const DETAILS_ROOM = CARD + INSET;

export function detailsMode(canvasWidth: number, phone: boolean): DetailsMode {
  if (phone) return "sheet";
  return canvasWidth - DETAILS_ROOM - GUTTER >= COLUMN ? "inline" : "pop";
}

/** The mode for the chat `canvas` holds, kept as it resizes; null before it is first measured. */
export function useDetailsMode(canvas: RefObject<HTMLElement | null>): DetailsMode | null {
  const [mode, setMode] = useState<DetailsMode | null>(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const phone = matchMedia("(max-width: 767px)");
    const measure = () => setMode(detailsMode(el.clientWidth, phone.matches));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    phone.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      phone.removeEventListener("change", measure);
    };
  }, [canvas]);
  return mode;
}

/** The card's shape, its rows scrolling inside it. */
const CARD_SHAPE = "flex w-[300px] flex-col overflow-hidden rounded-sheet text-ink";

/** Over the chat (a popover): Halo's floating sheet. */
const CARD_CLASS_NAME = cn(CARD_SHAPE, "bg-sheet shadow-float");

/**
 * The details in their place for `mode`, once the owner opens them. Inline they are a pane down
 * the chat's right side, in room the chat gives up for it: a wash stage on the page, not a sheet
 * floating over it (2026-12-03 council: the float read as a second column laid over the chat),
 * from under the header, as tall as its rows and ending just under the last, never a tall pane
 * two-thirds empty; past the box's foot its rows scroll inside it. The chat, centred in what is
 * left, steps aside for it. As a popover the same sheet hangs under the toggle at the window's corner, as tall as what
 * it holds, and closes on a click outside or Escape; on a phone it is a sheet from the bottom,
 * with a handle to drag it down by.
 */
export function DetailsCard({
  mode,
  open,
  onOpenChange,
  title,
  children,
}: {
  readonly mode: DetailsMode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Named for a screen reader. */
  readonly title: string;
  readonly children: ReactNode;
}) {
  const body = (
    <div className="auni-scrollbar-none flex min-h-0 flex-1 flex-col overflow-y-auto">
      {children}
    </div>
  );
  if (mode === "sheet")
    return (
      <AuniSheet open={open} onOpenChange={onOpenChange} side="bottom" title={title}>
        {/* The handle it is dragged down by, where the sheet's drag strip already lies. */}
        <div aria-hidden className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-ink/15" />
        <div className="auni-scrollbar-none min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1 pb-[env(safe-area-inset-bottom)]">
          {children}
        </div>
      </AuniSheet>
    );
  if (mode === "pop")
    return (
      <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <PopoverPrimitive.Anchor asChild>
          <span aria-hidden className="pointer-events-none fixed top-11 right-3 size-0" />
        </PopoverPrimitive.Anchor>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            aria-label={title}
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={12}
            // A press on what opens it (the toggle, a header figure) is theirs to answer, not a
            // press outside that closes it only for that press to open it again.
            // It takes focus itself, not its first row, so opening it rings nothing.
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
            }}
            onInteractOutside={(event) => {
              if (event.target instanceof Element && event.target.closest("[data-details-opener]"))
                event.preventDefault();
            }}
            className={cn(
              CARD_CLASS_NAME,
              "z-[130] max-h-(--radix-popover-content-available-height) outline-none",
            )}
          >
            {body}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    );
  if (!open) return null;
  return (
    <aside
      aria-label={title}
      // At most down to the box's foot: the chat's frame keeps 20px under the box at this width.
      className={cn(
        CARD_SHAPE,
        "absolute top-[52px] right-3 z-10 max-h-[calc(100%-72px)] bg-wash [--mark-ring:var(--wash)]",
      )}
    >
      {body}
    </aside>
  );
}
