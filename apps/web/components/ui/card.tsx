import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A card: T3 Code's settings group, the nearest thing it has to one. A faint hairline edge, a
 * card's corner, barely raised, on a fill a touch lighter than the page. What sits in the page,
 * never floating (only a menu, a sheet, a dialog or the composer floats). Never a card inside a
 * card: parts of one are `CardSection`s, split by a softer hairline.
 */
const cardClass =
  "min-w-0 overflow-hidden rounded-card border border-hairline bg-card/40 text-ink shadow-control";

function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="card" className={cn(cardClass, className)} {...props} />;
}

/** A part of a card, under a hairline from the part before it. */
function CardSection({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-section"
      className={cn(
        "px-3 py-3 not-first:border-t not-first:border-hairline-soft sm:px-4",
        className,
      )}
      {...props}
    />
  );
}

export { Card, CardSection, cardClass };
