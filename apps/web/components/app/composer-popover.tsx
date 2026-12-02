"use client";

import { Popover } from "radix-ui";
import { useLayoutEffect, useMemo, type ComponentProps, type RefObject } from "react";

import { cn } from "@/lib/utils";

/** The reply box's own frame, which a chip's sheet stands off (composer.tsx). */
export const COMPOSER_BOX_SLOT = "composer-box";

/**
 * Where a chip's sheet stands, clear of the box the chip sits in, never over the box's own words:
 *
 *   over    a chat's box: 8px above it, where a money sheet docks, the thread making room for it
 *           as it does for one (useSheetRoom), so no line of the chat is cut by its edge
 *   under   a new take's box: 16px under it, where the question above stays in sight, far enough
 *           that the wash box and the white sheet never read as one double box; the starting
 *           points step aside meanwhile (TakeHero)
 *
 * Side to side each sheet is as wide as what it holds, placed by its caller (`align`): the AI's
 * menu hangs from its chip, its end at the chip's (BoxAnchor's `byChip`); Spending's sits centred
 * under a new take's box, on the hero's axis, and over a chat from the box's end, above its chip
 * there. On a phone every sheet is the box's width.
 *
 *   .------------------------------------------.
 *   | I think…   (hand) Ask first v  Opus v (^) |
 *   '------------------------------------------'
 *           .--------------.     .----------.
 *           |  Spending's  |     | the AI's |     <- its end at the chip's
 *           '--------------'     '----------'
 */
export type BoxSheet = "over" | "under";

/** How far a sheet stands off the box: over a chat's, and under a new take's. */
const OFF_BOX = { over: 8, under: 16 } as const;

/**
 * What a chip's sheet is placed by: the box the chip sits in, whose edges the sheet stands off
 * and hangs from (`align`), and whose width a phone's sheet takes (`--radix-popover-trigger-width`).
 * A menu (`byChip`) hangs from its own chip's side instead, wider than a phone: under the box, its
 * end at the chip's. Measured afresh each time the sheet is placed; its context element lets the
 * placing follow the box's scrolling ancestors.
 */
export function BoxAnchor({
  chip,
  byChip = false,
}: {
  readonly chip: RefObject<HTMLElement | null>;
  readonly byChip?: boolean;
}) {
  const box = useMemo(
    () => ({
      current: {
        getBoundingClientRect: () => {
          const own = chip.current?.getBoundingClientRect() ?? new DOMRect();
          const frame = chip.current
            ?.closest(`[data-slot="${COMPOSER_BOX_SLOT}"]`)
            ?.getBoundingClientRect();
          if (!frame) return own;
          if (!byChip || matchMedia(PHONE).matches) return frame;
          return new DOMRect(own.x, frame.y, own.width, frame.height);
        },
        get contextElement() {
          return chip.current ?? undefined;
        },
      },
    }),
    [byChip, chip],
  );
  return <Popover.Anchor virtualRef={box} />;
}

/** Where every sheet is the box's width (the `sm` breakpoint). */
const PHONE = "(width < 40rem)";

/**
 * While a chip's `sheet` is open, the room it takes off what the box stands under, so nothing
 * there is cut by its edge:
 *
 *   a chat      the thread's foot, said as a docked money sheet says its own (`--money-dock`,
 *               ai-elements/conversation.css), but on the thread's scroller rather than the pane,
 *               so the dock's word on the pane is never overwritten or cleared: the thread's end
 *               rides up clear of the sheet, and what is under it fades out at its top edge. A
 *               box shows no chip while a money card is docked on it, so the two never meet.
 *   a new take  its stage (`data-sheet-room`, TakeStage), as `--sheet-room`: on a phone, where the
 *               sheet stands over the box, Auni and the question keep above it.
 */
export function useSheetRoom(
  chip: RefObject<HTMLElement | null>,
  sheet: HTMLElement | null,
  box: BoxSheet,
): void {
  useLayoutEffect(() => {
    const frame = chip.current?.closest<HTMLElement>(`[data-slot="${COMPOSER_BOX_SLOT}"]`);
    if (!sheet || !frame) return undefined;
    const stage = frame.closest<HTMLElement>("[data-sheet-room]");
    if (stage) {
      const measure = () =>
        stage.style.setProperty("--sheet-room", `${sheet.offsetHeight + OFF_BOX[box]}px`);
      const watch = new ResizeObserver(measure);
      watch.observe(sheet);
      measure();
      return () => {
        watch.disconnect();
        stage.style.removeProperty("--sheet-room");
      };
    }
    const thread = frame
      .closest(":has(.auni-transcript)")
      ?.querySelector<HTMLElement>(".auni-transcript");
    if (!thread) return undefined;
    // From the thread's foot to the sheet's top edge: its height, and the gap it stands off the
    // box, less what already lies between the thread and the box. Measured by size, not place,
    // so a sheet not yet placed is measured right. A thread read to its end stays at its end, as
    // under a docked sheet (dock-stage.ts), so its last words ride up clear of the sheet.
    const measure = () => {
      const between = frame.getBoundingClientRect().top - thread.getBoundingClientRect().bottom;
      const room = sheet.offsetHeight + OFF_BOX[box] - between;
      const atEnd = thread.scrollHeight - thread.clientHeight - thread.scrollTop < 8;
      thread.style.setProperty("--money-dock", `${Math.max(0, Math.round(room))}px`);
      if (atEnd) thread.scrollTop = thread.scrollHeight;
    };
    const watch = new ResizeObserver(measure);
    watch.observe(sheet);
    measure();
    return () => {
      watch.disconnect();
      thread.style.removeProperty("--money-dock");
    };
  }, [box, chip, sheet]);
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
  sideOffset = OFF_BOX[box],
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
