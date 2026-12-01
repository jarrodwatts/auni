// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// skeleton.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import { Auni } from "@/components/brand/auni";
import { cn } from "@/lib/utils";

const SHAPE = {
  /** A line of words or a figure: round-ended, as Halo's pills are. */
  line: "rounded-full",
  /** A card, a bubble or a field. */
  card: "rounded-field",
  pill: "rounded-full",
} as const;

/**
 * A placeholder for what's loading: ink at 6%, which shows on paper and on the wash alike,
 * breathing slowly (`animate-skeleton`, tokens.css). Shaped like what will land there, so
 * nothing jumps when it does.
 */
function Skeleton({
  className,
  shape = "line",
  ...props
}: React.ComponentProps<"div"> & { readonly shape?: keyof typeof SHAPE }) {
  return (
    <div
      data-slot="skeleton"
      className={cn("bg-ink/6 motion-safe:animate-skeleton", SHAPE[shape], className)}
      {...props}
    />
  );
}

/**
 * The chats' list while it first loads: Auni, thinking, where the rows will land. Beside a page
 * (the sidebar) it is 24px in a row's own place, lined up with the rows' marks, so the empty
 * space under Money reads as "getting them", not "none"; it steps aside while a chat's messages
 * load too, where Auni already thinks in the middle (TimelineSkeleton): one Auni at a time. Where
 * the list is the page itself (a phone's Chats, `data-under-tabs`), it thinks at 48 in the
 * middle. It shows only once the wait is real, and a screen reader hears it either way.
 */
function PlaceRowsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your chats"
      className="auni-appear-late [body:has([data-timeline-loading])_&]:invisible"
    >
      <span className="flex h-9 items-center px-2.5 [[data-under-tabs]_&]:hidden">
        <Auni state="thinking" size={24} />
      </span>
      <span className="hidden min-h-[50vh] items-center justify-center [[data-under-tabs]_&]:flex">
        <Auni state="thinking" size={48} />
      </span>
    </div>
  );
}

/**
 * A chat while its messages first load: Auni, thinking, a little above the middle of the space
 * the chat will fill. It shows only once the wait is real.
 */
function TimelineSkeleton({ className }: { readonly className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading this chat"
      className={cn("auni-appear-late flex min-h-[60vh] items-center justify-center", className)}
    >
      <Auni state="thinking" size={48} />
    </div>
  );
}

export { PlaceRowsSkeleton, Skeleton, TimelineSkeleton };
