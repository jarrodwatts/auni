import { cn } from "@/lib/utils";

/**
 * A placeholder for what's loading: T3 Code's skeleton, a grey at 15% of the quiet words', at an
 * item's corner, breathing slowly (`animate-skeleton`, tokens.css). A line keeps the item's
 * corner; a card's or a pill's is set by the caller (`rounded-control`, `rounded-full`).
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-item bg-muted-foreground/15 motion-safe:animate-skeleton", className)}
      {...props}
    />
  );
}

export { Skeleton };
