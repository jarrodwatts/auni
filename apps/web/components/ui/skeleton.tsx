// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// skeleton.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import { Auni } from "@/components/brand/auni";
import { ListMoney } from "@/components/ui/money";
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
 * The chats' list while it first loads. Beside a page (the sidebar), the top of the list as it
 * will stand: its first group's label and three of its rows, each a take's mark and a title, as
 * still wash shapes on the rows' own pitch and edges (a mark's 20px disc, the title 8px after it),
 * so the sidebar never looks emptied of the owner's chats, and the real rows fade in over the
 * same lines (PlaceList). Still, not breathing: the page beside it says it is loading (a chat's
 * Auni, thinking), and two things alive would be two loadings. Where the list is the page itself
 * (a phone's Chats, `data-under-tabs`), Auni thinks at 48 in its middle instead. Both show only
 * once the wait is real; a screen reader hears it either way.
 *
 *   ▭▭▭                     the group's label
 *   ( ) ▭▭▭▭▭▭▭▭▭
 *   ( ) ▭▭▭▭▭▭
 *   ( ) ▭▭▭▭▭▭▭▭▭▭▭
 */
function PlaceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late">
      <span className="hidden min-h-[50vh] items-center justify-center [[data-under-tabs]_&]:flex">
        <Auni mood="thinking" size={48} />
      </span>
      <div aria-hidden className="flex flex-col gap-px [[data-under-tabs]_&]:hidden">
        <span className="flex h-7 items-center px-3">
          <span className="h-2 w-9 rounded-full bg-ink/6" />
        </span>
        {ROWS.map((width) => (
          <span key={width} className="flex min-h-9 items-center gap-2 px-3 py-2 text-ui">
            <span className="size-5 flex-none rounded-full bg-ink/6" />
            <span className="min-w-0 flex-1">
              <span className="block h-2.5 rounded-full bg-ink/6" style={{ width: `${width}%` }} />
            </span>
            {/* Unseen, a take's worth stands at the end, as on the real row: its half-size cents
                deepen the row by 3px, and the rows land on the same lines. */}
            <span className="invisible flex flex-none items-center">
              <ListMoney value="$0.00" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** How long each row's title is, of the room its words have, so they read as words. */
const ROWS = [78, 56, 90] as const;

/**
 * A chat while its messages first load: Auni, thinking, at the optical middle of the space the
 * chat will fill (45% of it above, as Empty does), however the chat's frame holds it, and nothing
 * else (the chat's box stands still and empty at its foot, thread-pane.tsx). It shows only once
 * the wait is real.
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
