// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// popover.tsx and its dropdown-glass, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md.
"use client";

import { Popover } from "radix-ui";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * What a chip in or under the reply box opens: T3's glass card, above the box and flush with
 * the chip's end, so it grows away from Send. `ease` scales it in from the chip as T3's picker
 * does; a menu opens at once.
 */
export function ComposerPopoverContent({
  className,
  ease = false,
  side = "top",
  align = "end",
  sideOffset = 4,
  collisionPadding = 12,
  ...props
}: ComponentProps<typeof Popover.Content> & { readonly ease?: boolean }) {
  return (
    <Popover.Portal>
      <Popover.Content
        side={side}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        // The box keeps the caret: closing never throws focus back onto the chip.
        onCloseAutoFocus={(event) => event.preventDefault()}
        className={cn(
          "glass relative z-[130] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-control border border-glass-edge bg-popover/84 text-popover-foreground shadow-popup outline-none",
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
