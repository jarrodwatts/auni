"use client";

import { Slot } from "radix-ui";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * A chip in or under the reply box: words or a mark in quiet ink, filled only while pointed at,
 * 32px tall and 14/20 500 at every width (a phone's 16px made them shout over the words), with a
 * 44px hit area on touch. One that holds only an icon is a 32px disc. `on` is a flat white
 * segment in the wash, as a chosen segment is: a setting that isn't the default (Auto). Open, any
 * chip is that same white pill, so the sheet it opened reads as its own, wherever the sheet hangs
 * (2026-12-02 council: an Ask first only darkened to ink didn't tie it to its sheet).
 *
 *   [hand Ask first]                 [* Opus] (^)    the box's foot
 */
function composerControlClass({ on = false }: { readonly on?: boolean } = {}): string {
  return cn(
    "auni-touch-target relative inline-flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-ui font-medium whitespace-nowrap outline-none transition-[background-color,color,scale] duration-150 ease-standard focus-ring has-[>svg:only-child]:px-0 disabled:pointer-events-none disabled:opacity-40 [&:active:not([aria-haspopup])]:scale-[0.97] motion-reduce:[&:active:not([aria-haspopup])]:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    on
      ? "bg-raised text-ink"
      : // Open is `aria-expanded`: a tooltip on the same chip writes its own `data-state`.
        "text-ink-2 hover:text-ink hover:not-aria-expanded:bg-hover aria-expanded:bg-raised aria-expanded:text-ink",
  );
}

export function ComposerControl({
  asChild = false,
  on = false,
  className,
  ...props
}: ComponentProps<"button"> & { readonly asChild?: boolean; readonly on?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      {...(asChild ? {} : { type: "button" as const })}
      {...props}
      // After what a wrapping trigger hands down: a tooltip's own slot name must not replace it
      // (the box finds its open chip by it, composer.css).
      data-slot="composer-control"
      className={cn(composerControlClass({ on }), className)}
    />
  );
}
