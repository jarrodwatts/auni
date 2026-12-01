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
 * The chats' list while it first loads. Beside a page (the sidebar) it is the list's own shape,
 * still: its groups' labels and rows as quiet wash bars where they will stand, so the shell is
 * the loaded shell from the first frame and nothing moves when the rows land (PlaceList). Where
 * the list is the page itself (a phone's Chats, `data-under-tabs`), Auni thinks at 48 in its
 * middle, once the wait is real. A screen reader hears it either way.
 */
function PlaceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late">
      <span className="hidden min-h-[50vh] items-center justify-center [[data-under-tabs]_&]:flex">
        <Auni state="thinking" size={48} />
      </span>
      <div aria-hidden className="flex flex-col gap-6 [[data-under-tabs]_&]:hidden">
        {[ROWS_A, ROWS_B].map((widths, group) => (
          <div key={group} className="flex flex-col gap-px">
            <span className="flex h-7 items-center px-3">
              <span className="h-2 w-10 rounded-full bg-ink/6" />
            </span>
            {widths.map((width, row) => (
              <span key={row} className="flex h-9 items-center gap-2 px-3">
                <span className="h-2.5 rounded-full bg-ink/6" style={{ width: `${width}%` }} />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** How long each still row's bar is, so the list reads as words of differing length. */
const ROWS_A = [62, 48, 70, 55] as const;
const ROWS_B = [74, 52, 66] as const;

/**
 * A chat while its messages first load: Auni, thinking, at the optical middle of the space the
 * chat will fill (45% of it above, as Empty does), however the chat's frame holds it. It shows
 * only once the wait is real.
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
      <Auni state="thinking" size={48} />
    </div>
  );
}

export { PlaceRowsSkeleton, Skeleton, TimelineSkeleton };
