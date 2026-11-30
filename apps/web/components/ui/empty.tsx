// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/empty.tsx,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * An empty state, T3 Code's: a picture, a title, at most one short line, and at most one action
 * (show, don't tell). Centred in the space it's given.
 *
 *   <Empty>
 *     <EmptyMedia><Hand /></EmptyMedia>
 *     <EmptyTitle>Nothing needs you</EmptyTitle>
 *   </Empty>
 *
 * An action goes in `EmptyContent` after the title, a `Button size="sm"`.
 */
function Empty({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center justify-center p-6 text-center text-balance md:p-12",
        className,
      )}
      {...props}
    />
  );
}

const tileClass =
  "flex size-9 items-center justify-center rounded-compact border bg-card text-foreground";

/**
 * T3's fanned icon: a 36px tile with the icon, and two blank tiles behind it at 84%, turned ten
 * degrees each way from their bottom corners, as a small stack.
 */
function EmptyMedia({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-media"
      aria-hidden
      className={cn("relative mb-6 flex-none", className)}
      {...props}
    >
      <div
        className={cn(
          tileClass,
          "pointer-events-none absolute bottom-px -translate-x-0.5 origin-bottom-left -rotate-10 scale-84",
        )}
      />
      <div
        className={cn(
          tileClass,
          "pointer-events-none absolute bottom-px translate-x-0.5 origin-bottom-right rotate-10 scale-84",
        )}
      />
      <div className={cn(tileClass, "relative shadow-knob [&_svg:not([class*='size-'])]:size-4.5")}>
        {children}
      </div>
    </div>
  );
}

function EmptyTitle({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2 data-slot="empty-title" className={cn("text-heading text-ink", className)} {...props} />
  );
}

function EmptyDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("mt-1 max-w-sm text-ui text-muted-foreground", className)}
      {...props}
    />
  );
}

/** The one action, under the words. */
function EmptyContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty-content"
      className={cn("mt-6 flex justify-center gap-2", className)}
      {...props}
    />
  );
}

export { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle };
