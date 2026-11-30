"use client";

import { X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { useRef, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { dialogOverlayClass } from "@/components/ui/dialog";
import { reducedMotion, springs, springTo } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Side = "bottom" | "left" | "right";

/** Past this far toward its edge, or flicked faster than this, a drag closes the sheet. */
const CLOSE_DISTANCE = 96;
const CLOSE_VELOCITY = 0.6;

const AXIS: Record<Side, { readonly axis: "X" | "Y"; readonly sign: 1 | -1 }> = {
  bottom: { axis: "Y", sign: 1 },
  left: { axis: "X", sign: -1 },
  right: { axis: "X", sign: 1 },
};

/** T3 Code's sheet: square, an edge only on its open side, sliding 2rem as it fades. */
const SIDE_CLASS_NAME: Record<Side, string> = {
  bottom:
    "inset-x-0 bottom-0 max-h-[calc(100dvh-3rem)] border-t data-[state=closed]:slide-out-to-bottom-8 data-[state=open]:slide-in-from-bottom-8",
  left: "inset-y-0 left-0 w-[calc(100%-3rem)] max-w-md touch-pan-y border-r data-[state=closed]:slide-out-to-left-8 data-[state=open]:slide-in-from-left-8",
  right:
    "inset-y-0 right-0 w-[calc(100%-3rem)] max-w-md touch-pan-y border-l data-[state=closed]:slide-out-to-right-8 data-[state=open]:slide-in-from-right-8",
};

/**
 * A surface over the app from one edge: a place's money from the bottom on a phone or the right
 * on a small laptop. T3 Code's sheet: it slides 2rem in as it fades, over 200ms, over a light
 * frost. Tap outside, Escape, or drag it back toward its edge to close; let go short of that and
 * it springs back, carrying the finger's speed.
 */
export function AuniSheet({
  open,
  onOpenChange,
  side,
  title,
  initialFocus,
  className,
  children,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly side: Side;
  /** Named for screen readers; the content shows its own name. */
  readonly title: string;
  /** What takes focus as it opens, when that is better than the sheet itself: a field to type in. */
  readonly initialFocus?: RefObject<HTMLElement | null> | undefined;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  // It opens from state, not from a trigger, so it keeps what had focus (the row or tile that
  // opened it) and hands focus back there as it closes: else a keyboard user loses their place.
  const opener = useRef<Element | null>(null);
  const { sheet, shade, ...drag } = useSheetDrag(side, () => onOpenChange(false));

  return (
    <SheetPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay ref={shade} className={dialogOverlayClass} />
        <SheetPrimitive.Content
          ref={sheet}
          aria-describedby={undefined}
          // Focus lands on the sheet itself, unless its owner names a better place: not its
          // first link, and never a phone keyboard by accident.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            opener.current = document.activeElement;
            (initialFocus?.current ?? sheet.current)?.focus();
          }}
          onCloseAutoFocus={(event) => {
            const from = opener.current;
            if (!(from instanceof HTMLElement) || !from.isConnected || from === document.body)
              return;
            event.preventDefault();
            from.focus();
          }}
          {...(side === "bottom" ? {} : drag)}
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden bg-popover text-popover-foreground shadow-sheet outline-none duration-200 ease-in-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none",
            SIDE_CLASS_NAME[side],
            className,
          )}
        >
          <SheetPrimitive.Title className="sr-only">{title}</SheetPrimitive.Title>
          {side === "bottom" ? (
            // A strip along its top edge to drag it down by: unseen, as T3's sheet has no handle.
            <div
              {...drag}
              aria-hidden
              className="absolute inset-x-0 top-0 z-10 h-6 cursor-grab touch-none active:cursor-grabbing"
            />
          ) : null}
          <SheetPrimitive.Close asChild>
            <Button
              variant="ghost-ink"
              size="icon"
              className={cn(
                "absolute end-2 top-2 z-10",
                // A phone closes by tapping out or dragging; the button stays for keyboards and
                // screen readers.
                side === "bottom" && "sr-only focus-visible:not-sr-only",
              )}
            >
              <X aria-hidden />
              <span className="sr-only">Close</span>
            </Button>
          </SheetPrimitive.Close>
          {children}
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}

/**
 * Dragging the sheet toward its edge: it follows the finger and the shade
 * thins with it, then it either closes or springs back. A gesture that
 * starts across the axis is a scroll and is left alone; a drag that moved
 * never also counts as a tap on what it started over. It holds the sheet's and the shade's refs
 * itself, as it moves them.
 */
function useSheetDrag(side: Side, onClose: () => void) {
  const { axis, sign } = AXIS[side];
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    d: number;
    live: boolean;
    /** The last moves, to tell how fast the finger was going as it let go. */
    trail: { d: number; at: number }[];
  } | null>(null);
  const dragged = useRef(false);

  /** Follows the finger: the sheet `d` px toward its edge, the frost thinning with it. */
  const follow = (d: number) => {
    const node = sheet.current;
    if (!node) return;
    const size = axis === "X" ? node.offsetWidth : node.offsetHeight;
    const offset = sign * d;
    void springTo(node, null, axis === "X" ? { x: offset } : { y: offset }, { duration: 0 });
    if (shade.current)
      void springTo(shade.current, null, { opacity: Math.max(0, 1 - d / size) }, { duration: 0 });
  };

  /** Lets go short of closing: back to its place on the settle spring, at the finger's speed. */
  const settleBack = (speed: number) => {
    const node = sheet.current;
    if (!node) return;
    const quiet = reducedMotion();
    const velocity = quiet ? 0 : sign * speed;
    void springTo(node, null, axis === "X" ? { x: 0 } : { y: 0 }, {
      ...springs.settle,
      duration: quiet ? 0 : springs.settle.duration,
      velocity: axis === "X" ? { x: velocity } : { y: velocity },
    });
    if (shade.current)
      void springTo(shade.current, null, { opacity: 1 }, quiet ? { duration: 0 } : springs.settle);
  };

  return {
    sheet,
    shade,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      // The edge panels follow a finger; a mouse is there to click, select, and scroll.
      if (event.button !== 0 || (side !== "bottom" && event.pointerType === "mouse")) return;
      drag.current = { x: event.clientX, y: event.clientY, d: 0, live: false, trail: [] };
      dragged.current = false;
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      const current = drag.current;
      if (!current) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const along = (axis === "X" ? dx : dy) * sign;
      const across = axis === "X" ? dy : dx;
      if (!current.live) {
        if (Math.abs(along) < 6 && Math.abs(across) < 6) return;
        if (Math.abs(across) > Math.abs(along)) {
          drag.current = null;
          return;
        }
        current.live = true;
        dragged.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      current.d = Math.max(0, along);
      current.trail = [...current.trail.slice(-4), { d: current.d, at: event.timeStamp }];
      follow(current.d);
    },
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => {
      const current = drag.current;
      drag.current = null;
      if (!current?.live) return;
      // Speed toward the edge over the last few moves, in px a millisecond.
      const first = current.trail[0];
      const velocity =
        first && event.timeStamp > first.at
          ? (current.d - first.d) / (event.timeStamp - first.at)
          : 0;
      if (current.d > CLOSE_DISTANCE || (current.d > 24 && velocity > CLOSE_VELOCITY)) onClose();
      else settleBack(velocity * 1000);
    },
    onPointerCancel: () => {
      drag.current = null;
      settleBack(0);
    },
    onClickCapture: (event: MouseEvent<HTMLDivElement>) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
