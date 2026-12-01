"use client";

import { Popover } from "radix-ui";
import { useMemo, type ComponentProps, type RefObject } from "react";

import { cn } from "@/lib/utils";

/** The reply box's own frame, which a chip's sheet stands off (composer.tsx). */
export const COMPOSER_BOX_SLOT = "composer-box";

/**
 * Where a chip's sheet stands, clear of the box the chip sits in, never over the box's own words:
 *
 *   over    a chat's box: 8px above it, where a money sheet docks, over the conversation on its
 *           float shadow alone
 *   under   a new take's box: 16px under it, where the question above stays in sight, far enough
 *           that the wash box and the white sheet never read as one double box; the starting
 *           points step aside meanwhile (TakeHero)
 *
 * Side to side a sheet hangs from its own chip's end of the box, at its own width, so it reads as
 * come from that chip and shares an edge with the box: Spending's (at the foot's start) from the
 * box's start, the AI's (by Send) from its end. Over a chat, Spending's is the box's width, as the
 * money sheet that docks there is, so no half of a line reads beside it. On a phone every sheet
 * is the box's width.
 *
 *   .----------------------------------------.
 *   | (hand) Ask first          Opus v   (^) |
 *   '----------------------------------------'
 *   .-----------------.         .------------.
 *   |   Spending's    |         |   the AI's |
 *   '-----------------'         '------------'
 */
export type BoxSheet = "over" | "under";

/**
 * What a chip's sheet is placed by: the box the chip sits in, whose edges the sheet stands off
 * and hangs from (`align`), and whose width a phone's sheet takes (`--radix-popover-trigger-width`).
 * Measured afresh each time the sheet is placed; its context element lets the placing follow the
 * box's scrolling ancestors.
 */
export function BoxAnchor({ chip }: { readonly chip: RefObject<HTMLElement | null> }) {
  const box = useMemo(
    () => ({
      current: {
        getBoundingClientRect: () =>
          (
            chip.current?.closest(`[data-slot="${COMPOSER_BOX_SLOT}"]`) ?? chip.current
          )?.getBoundingClientRect() ?? new DOMRect(),
        get contextElement() {
          return chip.current ?? undefined;
        },
      },
    }),
    [chip],
  );
  return <Popover.Anchor virtualRef={box} />;
}

/**
 * What a chip in the reply box opens: Halo's floating sheet on the one float shadow, where `box`
 * says (BoxSheet), as wide as its caller's class says. It takes focus itself, not its first
 * choice: a ring on a choice read as the one picked; Tab reaches the choices from it. `ease`
 * scales it in; a menu opens at once. Never taller than the room the window leaves it.
 */
export function ComposerPopoverContent({
  className,
  box = "over",
  ease = false,
  sideOffset = box === "under" ? 16 : 8,
  collisionPadding = 12,
  onOpenAutoFocus,
  ...props
}: ComponentProps<typeof Popover.Content> & {
  readonly box?: BoxSheet;
  readonly ease?: boolean;
}) {
  return (
    <Popover.Portal>
      <Popover.Content
        side={box === "over" ? "top" : "bottom"}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        tabIndex={-1}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        className={cn(
          "relative z-[130] max-h-(--radix-popover-content-available-height) origin-(--radix-popover-content-transform-origin) overflow-x-hidden overflow-y-auto bg-sheet text-ink shadow-float outline-none",
          ease &&
            "duration-150 ease-standard data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-98 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-98 motion-reduce:animate-none",
          className,
        )}
        {...props}
      />
    </Popover.Portal>
  );
}

/** Whether a key press is the shortcut `key` with the platform's command key and Shift. */
export function isComposerShortcut(event: KeyboardEvent, key: string): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === key
  );
}
