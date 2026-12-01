// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// skeleton.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import type { CSSProperties } from "react";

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
 * Where a place's name will stand while it first loads: nothing drawn, since the name lands in a
 * blink and a grey bar shaped like words would only flicker before it; a screen reader hears it.
 */
function TitleLoading({ label }: { readonly label: string }) {
  return <span className="sr-only">{label}</span>;
}

const bar = (width: string, height: number): CSSProperties => ({ width, height });

/**
 * How a waiting list fades: each row a step fainter than the one above, so the shape says
 * "a list is coming" without standing as a block of grey.
 */
const FADE = [1, 0.75, 0.55, 0.38, 0.24, 0.12] as const;

/** The widths of a few rows' names and figures, so the rows never read as one block. */
const ROWS = [
  ["62%", "28%"],
  ["78%", "22%"],
  ["54%", "32%"],
  ["70%", "24%"],
  ["58%", "30%"],
  ["66%", "20%"],
] as const;

/**
 * A list of places while it first loads, shaped like the sidebar's rows (a mark and a name, its
 * figure under the name) and fading away down the list. It shows only once the wait is real.
 */
function PlaceRowsSkeleton() {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late pt-2">
      {FADE.map((opacity, index) => {
        const [name, figure] = ROWS[index]!;
        // The breath runs down the list, a row at a time.
        const animationDelay = `${index * 160}ms`;
        return (
          <div
            key={index}
            aria-hidden
            style={{ opacity }}
            className="grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 px-2.5 py-2.5"
          >
            <Skeleton className="size-4" style={{ animationDelay }} />
            <span className="flex h-6 items-center md:h-5">
              <Skeleton style={{ ...bar(name, 10), animationDelay }} />
            </span>
            <span className="col-start-2 flex h-5 items-center md:h-4">
              <Skeleton style={{ ...bar(figure, 8), animationDelay }} />
            </span>
          </div>
        );
      })}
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
