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
 * The chats' list while it first loads. Where the list is the page itself (a phone's Chats,
 * `data-under-tabs`), Auni thinks at 48 in its middle, once the wait is real. Beside a page (the
 * sidebar) there is nothing to see: the page says it is loading (a chat's Auni thinking, say),
 * and bars that guess at rows the list hasn't told yet would be a second "loading" that jumps
 * when the real rows land. The rows fade in where they stand (PlaceList), the Money total with
 * them (sidebar.tsx). A screen reader hears it either way.
 */
function PlaceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late">
      <span className="hidden min-h-[50vh] items-center justify-center [[data-under-tabs]_&]:flex">
        <Auni mood="thinking" size={48} />
      </span>
    </div>
  );
}

/**
 * A chat while its messages first load: Auni, thinking, at the optical middle of the space the
 * chat will fill (45% of it above, as Empty does), however the chat's frame holds it, and nothing
 * else (the chat's box waits unseen, thread-pane.tsx). It shows only once the wait is real.
 */
function TimelineSkeleton({ className }: { readonly className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading this chat"
      className={cn(
        "auni-appear-late flex h-full min-h-[60vh] flex-1 flex-col items-center before:flex-[9] before:content-[''] after:flex-[11] after:content-['']",
        className,
      )}
    >
      <Auni mood="thinking" size={48} />
    </div>
  );
}

export { PlaceRowsSkeleton, Skeleton, TimelineSkeleton };
