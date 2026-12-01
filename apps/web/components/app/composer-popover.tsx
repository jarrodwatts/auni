"use client";

import { Popover } from "radix-ui";
import { useRef, type ComponentProps, type RefObject } from "react";

import { cn } from "@/lib/utils";

/** The reply box's own frame, which a chip's sheet stands off (composer.tsx). */
export const COMPOSER_BOX_SLOT = "composer-box";

/**
 * Where a chip's sheet stands: 8px clear of the box the chip sits in, never over the box's own
 * words, and tucked to its chip's side (`align`):
 *
 *   over    a chat's box: above it; the conversation behind steps back meanwhile (composer.css)
 *   under   a new take's box: under it, where the question above stays in sight; the starting
 *           points step aside meanwhile (TakeHero)
 *
 * On a phone a sheet is the box's width (the box has the screen's 12px gutters there).
 */
export type BoxSheet = "over" | "under";

/**
 * What a chip's sheet is placed by: the chip across, the box it sits in up and down, so the
 * sheet lines up with its chip and stands off the box's edge. Measured afresh each time the
 * sheet is placed; its context element lets the placing follow the box's scrolling ancestors.
 */
export function BoxAnchor({ chip }: { readonly chip: RefObject<HTMLElement | null> }) {
  const box = useRef({
    getBoundingClientRect: () => {
      const across = chip.current?.getBoundingClientRect() ?? new DOMRect();
      const frame = chip.current?.closest(`[data-slot="${COMPOSER_BOX_SLOT}"]`);
      if (!frame) return across;
      const { y, height } = frame.getBoundingClientRect();
      return new DOMRect(across.x, y, across.width, height);
    },
    get contextElement() {
      return chip.current ?? undefined;
    },
  });
  return <Popover.Anchor virtualRef={box} />;
}

/**
 * What a chip in the reply box opens: Halo's floating sheet on the one float shadow, where `box`
 * says (BoxSheet). It takes focus itself, not its first choice: a ring on a choice read as the
 * one picked; Tab reaches the choices from it. `ease` scales it in; a menu opens at once. Never
 * taller than the room the window leaves it.
 */
export function ComposerPopoverContent({
  className,
  box = "over",
  ease = false,
  sideOffset = 8,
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
          "relative z-[130] max-h-(--radix-popover-content-available-height) w-[calc(100vw-1.5rem)] origin-(--radix-popover-content-transform-origin) overflow-x-hidden overflow-y-auto bg-sheet text-ink shadow-float outline-none",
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
