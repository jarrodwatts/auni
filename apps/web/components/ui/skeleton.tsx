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
 * Where a place's name will stand while it first loads: Auni, thinking, at the name's own height,
 * so the bar says "getting it" at every width and keeps its height when the name lands. It shows
 * only once the wait is real, and steps aside while the chat's own messages load too, where Auni
 * already thinks in the middle (TimelineSkeleton): one Auni at a time. A screen reader hears
 * `label`.
 */
function TitleLoading({ label }: { readonly label: string }) {
  return (
    <span className="auni-appear-late flex [body:has([data-timeline-loading])_&]:hidden">
      <Auni state="thinking" size={24} label={label} />
    </span>
  );
}

/**
 * The chats' list while it first loads. Beside a page (the sidebar) it holds nothing: nothing
 * below it moves when the rows land, and the page's own bar shows Auni getting things
 * (TitleLoading). Where the list is the page itself (a phone's Chats, `data-under-tabs`), Auni
 * thinks in its middle instead of rows of grey. A screen reader hears it either way.
 */
function PlaceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late">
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

export { PlaceRowsSkeleton, Skeleton, TimelineSkeleton, TitleLoading };
