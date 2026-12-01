// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/empty.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * An empty state, Halo's: a picture, a title, at most one short line, and at most one action
 * (show, don't tell), centred across the space it's given and at its optical middle up and
 * down: 45% of the room left over above it, 55% below, at every width, where the eye expects a
 * middle to be. Where Auni itself has nothing to show
 * (all caught up, not found), the picture is Auni: `<EmptyMedia mascot><Auni state="idle"
 * size={72} /></EmptyMedia>`; anywhere else, a line icon on a wash disc.
 *
 *   <Empty>
 *     <EmptyMedia><Hand /></EmptyMedia>
 *     <EmptyTitle>Nothing needs you</EmptyTitle>
 *   </Empty>
 *
 * An action goes in `EmptyContent` after the title, a `Button`.
 */
function Empty({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center p-6 text-center text-balance before:flex-[9] before:content-[''] after:flex-[11] after:content-[''] md:p-12",
        className,
      )}
      {...props}
    />
  );
}

/** The picture: an icon on a 56px wash disc, or with `mascot`, Auni standing on its own. */
function EmptyMedia({
  mascot = false,
  className,
  ...props
}: ComponentProps<"div"> & { readonly mascot?: boolean }) {
  return (
    <div
      data-slot="empty-media"
      aria-hidden
      className={cn(
        "mb-5 flex flex-none items-center justify-center",
        !mascot && "size-14 rounded-full bg-wash text-ink [&_svg:not([class*='size-'])]:size-6",
        className,
      )}
      {...props}
    />
  );
}

/** The title: a section's `h2`, or with `as="h1"` a page's own (a page that isn't there). */
function EmptyTitle({
  as: Heading = "h2",
  className,
  ...props
}: ComponentProps<"h2"> & { readonly as?: "h1" | "h2" }) {
  return (
    <Heading data-slot="empty-title" className={cn("text-title text-ink", className)} {...props} />
  );
}

function EmptyDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="empty-description"
      className={cn("mt-1.5 max-w-sm text-body text-ink-2 sm:text-ui", className)}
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
