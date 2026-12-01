import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A group on a page or in a sheet: Halo's label over it (12px, medium, ink-2), and an action at
 * its end (See all, Add). What it holds sits right under it, with no box around unless the
 * content is a card of its own. `description` is for a line that changes what the owner does
 * next, eight words at most; anything that only explains goes behind a `Tip`.
 */
function Section({
  heading,
  description,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  readonly heading: React.ReactNode;
  readonly description?: React.ReactNode;
  readonly action?: React.ReactNode;
}) {
  return (
    <section data-slot="section" className={cn("min-w-0", className)} {...props}>
      <header className="mb-2 flex min-h-7 items-center justify-between gap-4 px-1">
        <div className="min-w-0">
          <h2 className="text-caption font-medium text-ink-2">{heading}</h2>
          {description ? <p className="mt-0.5 text-caption text-ink-2">{description}</p> : null}
        </div>
        {action ? <div className="flex flex-none items-center gap-2">{action}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** A small label over a group of rows: "Pinned", "Holdings". */
function Eyebrow({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      data-slot="eyebrow"
      className={cn("text-caption font-medium text-ink-2", className)}
      {...props}
    />
  );
}

export { Eyebrow, Section };
