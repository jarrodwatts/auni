// Parts adapted from T3 Code (https://github.com/pingdotgg/t3code,
// apps/web/src/components/ui/badge.tsx, commit 50a1a636). MIT License, Copyright (c) 2026 T3 Tools
// Inc. See THIRD_PARTY_NOTICES.md. The look is Auni's own (Halo, app/tokens.css).
import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A short word or a count about a thing's state, as a small pill. Halo has no tinted chips, so
 * a tone is only how loud it is:
 *
 *   neutral    most things (Off, View only, 3 notes): ink-2 on the wash
 *   ink        a thing worth reading (This browser, Always on): ink on the wash
 *   waiting    it waits on the owner (Needs a key): ink on a deeper wash, readable on a stage
 *   loss       something failed (Not working): red on the wash
 *
 * Never an ink fill: an ink pill is an action, and a badge is not one. Never a dot in front of
 * the word: the word says it. `sm` is the dense one, for a row's metadata.
 */
const TONES = {
  neutral: "bg-wash text-ink-2",
  ink: "bg-wash text-ink",
  waiting: "bg-ink/8 text-ink",
  loss: "bg-wash text-danger",
} as const;

const SIZES = {
  sm: "h-4.5 px-1.5",
  md: "h-6 px-2.5",
} as const;

type BadgeTone = keyof typeof TONES;

const badgeClass = (tone: BadgeTone = "neutral", size: keyof typeof SIZES = "md") =>
  cn(
    "relative inline-flex min-w-5 flex-none items-center justify-center gap-1 rounded-full text-caption font-medium whitespace-nowrap tabular-nums [&_svg]:size-3",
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
