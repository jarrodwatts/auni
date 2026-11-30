// Adapted from T3 Code (https://github.com/pingdotgg/t3code, apps/web/src/components/ui/badge.tsx,
// commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools Inc. See THIRD_PARTY_NOTICES.md.
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A short word or a count about a thing's state: T3 Code's badge, square-cornered, never a pill.
 * Colour only where it means something, and each tone is a pair tokens.test.ts holds to AA:
 *
 *   neutral    most things, healthy ones included (Off, Connected, 16 ok, 3 notes): outlined
 *   waiting    it waits on the owner (to fix, to allow), and nothing else is amber
 *   gain       money gained, or money the owner was waiting on that arrived
 *   loss       money lost, or something that failed
 *   ink        a count that wants a look (new activity): a quiet fill
 *
 * Green is money's, so a thing that merely works is neutral; a broken thing the owner must fix
 * waits on them. Never a dot in front of the word: the word says it. `sm` is the dense one (16px,
 * 10px words) for a row's metadata.
 */
const TONES = {
  neutral: "border-input bg-field text-foreground",
  waiting: "bg-waiting-surface text-waiting",
  gain: "border-input bg-field text-positive",
  loss: "border-input bg-field text-negative",
  ink: "border-border bg-secondary text-secondary-foreground",
} as const;

const SIZES = {
  sm: "h-4 text-micro",
  md: "h-4.5 text-caption",
} as const;

type BadgeTone = keyof typeof TONES;

const badgeClass = (tone: BadgeTone = "neutral", size: keyof typeof SIZES = "md") =>
  cn(
    "relative inline-flex min-w-4.5 flex-none items-center justify-center gap-1 rounded-item border border-transparent px-[3px] font-medium whitespace-nowrap tabular-nums [&_svg]:size-3 [&_svg]:opacity-80",
    SIZES[size],
    TONES[tone],
  );

function Badge({
  tone = "neutral",
  size = "md",
  className,
  ...props
}: React.ComponentProps<"span"> & {
  readonly tone?: BadgeTone;
  readonly size?: keyof typeof SIZES;
}) {
  return <span data-slot="badge" className={cn(badgeClass(tone, size), className)} {...props} />;
}

export { Badge, badgeClass, type BadgeTone };
