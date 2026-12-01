import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A card: Halo's stage, a wash surface at a stage's corner, with no edge and no shadow. What sits
 * in the page, never floating (only a menu, a sheet, a dialog or a toast floats, on
 * `shadow-float`). Never a card inside a card: parts of one are `CardSection`s, split by a
 * hairline.
 */
const cardClass = "min-w-0 overflow-hidden rounded-stage wash-surface text-ink";

function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="card" className={cn(cardClass, className)} {...props} />;
}

/** A part of a card, under a hairline from the part before it. */
function CardSection({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-section"
      className={cn("px-4 py-3.5 not-first:border-t not-first:border-hairline", className)}
      {...props}
    />
  );
}

export { Card, CardSection, cardClass };
