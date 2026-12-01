// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/
// skeleton.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import type { CSSProperties } from "react";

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

const bar = (width: string, height: number): CSSProperties => ({ width, height });

/** The widths of a few rows' words, so a list of them never reads as one block. */
const ROWS = [
  ["44%", "62%", "48%"],
  ["30%", "84%", "40%"],
  ["36%", "70%", "58%"],
  ["26%", "80%", "36%"],
  ["40%", "66%", "52%"],
] as const;

/**
 * A list of places while it first loads, shaped like the sidebar's rows: a mark, a title and its
 * time, then two lines; a section's label above them. It shows only once the wait is real.
 */
function PlaceRowsSkeleton({ rows = 5 }: { readonly rows?: number }) {
  return (
    <div role="status" aria-label="Loading your chats" className="auni-appear-late">
      <div className="flex h-8 items-center px-2.5">
        <Skeleton style={bar("72px", 10)} />
      </div>
      {Array.from({ length: rows }, (_, index) => {
        const [title, first, second] = ROWS[index % ROWS.length]!;
        return (
          <div key={index} className="flex min-h-[78px] flex-col gap-[9px] px-2.5 pt-[11px] pb-3">
            <div className="flex items-center gap-1.5">
              <Skeleton style={bar("16px", 16)} />
              <Skeleton style={bar(title, 10)} />
              <Skeleton className="ms-auto" style={bar("22px", 10)} />
            </div>
            <Skeleton style={bar(first, 12)} />
            <Skeleton style={bar(second, 10)} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * A chat while its messages first load, shaped like one: the day, the owner's bubble, Auni's
 * answer and a card under it. It shows only once the wait is real.
 */
function TimelineSkeleton({ className }: { readonly className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading this chat"
      className={cn("auni-appear-late flex flex-col gap-2.5 pt-2", className)}
    >
      <Skeleton className="self-center" style={bar("72px", 10)} />
      <Skeleton shape="card" className="mb-3.5 h-12 w-[min(46%,22rem)] self-end rounded-stage" />
      <Skeleton style={bar("104px", 12)} />
      <span className="h-1.5" />
      <Skeleton style={bar("100%", 12)} />
      <Skeleton style={bar("91%", 12)} />
      <Skeleton style={bar("54%", 12)} />
      <Skeleton shape="card" className="mt-1.5 h-14 w-full" />
    </div>
  );
}

export { PlaceRowsSkeleton, Skeleton, TimelineSkeleton };
