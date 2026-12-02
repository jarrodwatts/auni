"use client";

import { useState } from "react";

import { Auni } from "@/components/brand/auni";
import { needsYouMood } from "@/components/brand/direction";

/**
 * Needs you's own face, the same at every width (the sidebar's row, a phone's tab): Auni waiting
 * on the owner while anything waits, asleep while nothing does (the director's `needsYouMood`),
 * perking up each time another card comes (a new card is noticed, not announced; fewer is no
 * news).
 */
export function NeedsYouAuni({
  count,
  size,
}: {
  readonly count: number;
  readonly size: 16 | 24;
}) {
  // How many times another card came: each is Auni's beat, a perk.
  const [seen, setSeen] = useState({ count, came: 0 });
  if (seen.count !== count) setSeen({ count, came: seen.came + (count > seen.count ? 1 : 0) });
  return <Auni mood={needsYouMood(count)} beat={seen.came} size={size} />;
}
