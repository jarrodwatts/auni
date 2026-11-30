// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/chat/
// ComposerControl.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See
// THIRD_PARTY_NOTICES.md.
"use client";

import { Slot } from "radix-ui";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * A chip in or under the reply box, as T3's ComposerControl: no edge or fill until pointed at or
 * open. `sm` sits in the row under the words (the AI, what a chat may spend), `xs` in the row
 * under a new take's box (where Auni runs, its cash). A step bigger on a phone, with a 44px hit
 * area on touch.
 */
export function composerControlClass(size: "sm" | "xs" = "sm"): string {
  return cn(
    "auni-touch-target relative inline-flex min-w-0 shrink-0 cursor-pointer items-center justify-center rounded-control border border-transparent whitespace-nowrap outline-none transition-[scale] duration-150 ease-standard focus-ring-control hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground disabled:pointer-events-none disabled:opacity-64 [&:active:not([aria-haspopup])]:scale-[0.97] motion-reduce:[&:active:not([aria-haspopup])]:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    size === "xs"
      ? "h-7 gap-1.5 px-[7px] text-ui font-normal text-muted-foreground sm:h-6 sm:text-caption [&_svg:not([class*='size-'])]:size-3"
      : "auni-composer-chip h-7 gap-1.5 px-2 text-touch font-medium text-foreground/80 sm:text-ui [&_svg:not([class*='size-'])]:size-4.5 sm:[&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground",
  );
}

export function ComposerControl({
  size = "sm",
  asChild = false,
  className,
  ...props
}: ComponentProps<"button"> & { readonly size?: "sm" | "xs"; readonly asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="composer-control"
      {...(asChild ? {} : { type: "button" as const })}
      className={cn(composerControlClass(size), className)}
      {...props}
    />
  );
}
